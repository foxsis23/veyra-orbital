import pg from "pg";
import type { Pool, PoolClient } from "pg";
import type { CabinSlug, ReservationCreatedDTO, ReservationInput } from "@veyra/shared";
import { AppError } from "../http/errors.js";
import { generateReference } from "./reference.js";

const MAX_REFERENCE_ATTEMPTS = 3;
const UNIQUE_VIOLATION = "23505";
const REFERENCE_CONSTRAINT = "reservations_reference_key";
const IDEMPOTENCY_CONSTRAINT = "reservations_idempotency_key_key";

export interface CreateReservationResult {
  created: boolean;
  reservation: ReservationCreatedDTO;
}

export interface CreateReservationOptions {
  /** Random source for reference generation (tests); defaults to crypto. */
  rand?: () => number;
}

type Queryable = Pool | PoolClient;

interface CreatedRow {
  reference: string;
  code: string;
  slug: CabinSlug;
  departure_date: string;
}

/** Thrown inside the transaction when a concurrent request committed the same key first. */
class DuplicateIdempotencyKey extends Error {}

function isUniqueViolation(err: unknown, constraint: string): boolean {
  return (
    err instanceof pg.DatabaseError &&
    err.code === UNIQUE_VIOLATION &&
    err.constraint === constraint
  );
}

async function findByIdempotencyKey(
  db: Queryable,
  key: string,
): Promise<ReservationCreatedDTO | null> {
  const { rows } = await db.query<CreatedRow>(
    `SELECT r.reference, m.code, ct.slug, m.departure_date
     FROM reservations r
     JOIN missions m ON m.id = r.mission_id
     JOIN cabin_types ct ON ct.id = r.cabin_type_id
     WHERE r.idempotency_key = $1`,
    [key],
  );
  const row = rows[0];
  return row
    ? {
        reference: row.reference,
        missionCode: row.code,
        cabin: row.slug,
        departureDate: row.departure_date,
      }
    : null;
}

interface LockedInventory {
  cabinTypeId: string;
  capacity: number;
}

/**
 * Locks the mission/cabin inventory row (`FOR UPDATE`) so concurrent bookings of the same
 * cabin type serialize until this transaction ends.
 */
async function lockInventory(
  client: PoolClient,
  missionId: string,
  cabin: CabinSlug,
): Promise<LockedInventory> {
  const { rows } = await client.query<{ cabin_type_id: string; capacity: number }>(
    `SELECT mc.cabin_type_id, mc.capacity
     FROM mission_cabins mc
     JOIN cabin_types ct ON ct.id = mc.cabin_type_id
     WHERE mc.mission_id = $1 AND ct.slug = $2
     FOR UPDATE OF mc`,
    [missionId, cabin],
  );
  const inventory = rows[0];
  if (!inventory) {
    throw new AppError(422, "INVALID", "Please check the highlighted fields.", {
      cabin: "This cabin is not available on the selected mission",
    });
  }
  return { cabinTypeId: inventory.cabin_type_id, capacity: inventory.capacity };
}

/** Fails with 409 when the locked inventory has no cabins left. */
async function assertCabinAvailable(
  client: PoolClient,
  missionId: string,
  inventory: LockedInventory,
): Promise<void> {
  const { rows } = await client.query<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM reservations WHERE mission_id = $1 AND cabin_type_id = $2",
    [missionId, inventory.cabinTypeId],
  );
  if ((rows[0]?.n ?? 0) >= inventory.capacity) {
    throw new AppError(409, "SOLD_OUT", "This cabin is sold out for the selected mission.");
  }
}

/** Inserts the reservation row, regenerating the reference on collision (savepoint per try). */
async function insertReservation(
  client: PoolClient,
  input: ReservationInput,
  cabinTypeId: string,
  idempotencyKey: string,
  rand: (() => number) | undefined,
): Promise<string> {
  const { contact } = input;
  for (let attempt = 1; attempt <= MAX_REFERENCE_ATTEMPTS; attempt++) {
    await client.query("SAVEPOINT insert_reservation");
    try {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO reservations
           (reference, mission_id, cabin_type_id, lead_email, lead_phone, lead_country,
            notes, consent, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          generateReference(rand),
          input.missionId,
          cabinTypeId,
          contact.email,
          contact.phone,
          contact.country,
          contact.notes ?? null,
          contact.consent,
          idempotencyKey,
        ],
      );
      await client.query("RELEASE SAVEPOINT insert_reservation");
      return rows[0]!.id;
    } catch (err) {
      if (isUniqueViolation(err, IDEMPOTENCY_CONSTRAINT)) throw new DuplicateIdempotencyKey();
      if (!isUniqueViolation(err, REFERENCE_CONSTRAINT)) throw err;
      await client.query("ROLLBACK TO SAVEPOINT insert_reservation");
    }
  }
  throw new Error(`Could not generate a unique reference after ${MAX_REFERENCE_ATTEMPTS} attempts`);
}

async function insertGuests(
  client: PoolClient,
  reservationId: string,
  guests: ReservationInput["guests"],
): Promise<void> {
  for (const [i, guest] of guests.entries()) {
    await client.query(
      `INSERT INTO reservation_guests (reservation_id, position, full_name, date_of_birth)
       VALUES ($1, $2, $3, $4)`,
      [reservationId, i + 1, guest.fullName, guest.dateOfBirth],
    );
  }
}

/**
 * Creates a reservation in one transaction, or returns the existing one for a replayed
 * Idempotency-Key. Capacity is enforced under a row lock on `mission_cabins`, so concurrent
 * requests for the last cabin serialize and exactly one succeeds.
 * `input` must already be validated (including the age-at-departure rule).
 */
export async function createReservation(
  pool: Pool,
  input: ReservationInput,
  idempotencyKey: string,
  options: CreateReservationOptions = {},
): Promise<CreateReservationResult> {
  const client = await pool.connect();
  let reservation: ReservationCreatedDTO | null;
  let brokenConnection: Error | undefined;
  try {
    await client.query("BEGIN");
    const replay = async (): Promise<CreateReservationResult | null> => {
      const existing = await findByIdempotencyKey(client, idempotencyKey);
      if (!existing) return null;
      await client.query("COMMIT");
      return { created: false, reservation: existing };
    };
    const early = await replay();
    if (early) return early;
    const inventory = await lockInventory(client, input.missionId, input.cabin);
    // Re-check after the lock: a same-key request we queued behind may have just committed,
    // and its reservation must be replayed rather than counted against us as "sold out".
    const afterLock = await replay();
    if (afterLock) return afterLock;
    await assertCabinAvailable(client, input.missionId, inventory);
    const reservationId = await insertReservation(
      client,
      input,
      inventory.cabinTypeId,
      idempotencyKey,
      options.rand,
    );
    await insertGuests(client, reservationId, input.guests);
    reservation = await findByIdempotencyKey(client, idempotencyKey);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch((rollbackErr: unknown) => {
      brokenConnection =
        rollbackErr instanceof Error ? rollbackErr : new Error(String(rollbackErr));
    });
    if (!(err instanceof DuplicateIdempotencyKey)) throw err;
    // A concurrent request with the same key committed first: return its reservation.
    reservation = await findByIdempotencyKey(pool, idempotencyKey);
    if (!reservation)
      throw new Error("Idempotency key conflict but no reservation found", { cause: err });
    return { created: false, reservation };
  } finally {
    // Passing an error destroys the connection instead of returning it to the pool.
    client.release(brokenConnection);
  }
  if (!reservation) throw new Error("Reservation vanished after insert");
  return { created: true, reservation };
}
