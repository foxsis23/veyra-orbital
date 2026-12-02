import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import type { ReservationCreatedDTO, ReservationInput } from "@veyra/shared";
import { buildApp } from "../src/app.js";
import { createReservation } from "../src/reservations/reservations.repo.js";
import { withTestDb } from "./helpers.js";

const db = withTestDb();
let app: FastifyInstance;

const OPEN_MISSION = "VO-035"; // departs 2031-08-02, capacity 50 per cabin
const SOLD_OUT_MISSION = "VO-034";

async function missionId(code: string): Promise<string> {
  const { rows } = await db.pool.query<{ id: string }>("SELECT id FROM missions WHERE code = $1", [
    code,
  ]);
  return rows[0]!.id;
}

async function validBody(code = OPEN_MISSION): Promise<ReservationInput> {
  return {
    missionId: await missionId(code),
    cabin: "orbit",
    guests: [{ fullName: "Ada Lovelace", dateOfBirth: "1990-05-10" }],
    contact: {
      email: "ada@example.com",
      phone: "+44 20 7946-0958",
      country: "GB",
      notes: "Window seat, please.",
      consent: true,
    },
  };
}

/** `key: null` sends no Idempotency-Key header. */
function post(payload: unknown, key: string | null = randomUUID()) {
  return app.inject({
    method: "POST",
    url: "/api/reservations",
    headers: key === null ? {} : { "idempotency-key": key },
    payload: payload as Record<string, unknown>,
  });
}

async function reservationCount(): Promise<number> {
  const { rows } = await db.pool.query<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM reservations",
  );
  return rows[0]!.n;
}

async function setOrbitCapacity(id: string, capacity: number): Promise<void> {
  await db.pool.query(
    `UPDATE mission_cabins SET capacity = $2
     WHERE mission_id = $1 AND cabin_type_id = (SELECT id FROM cabin_types WHERE slug = 'orbit')`,
    [id, capacity],
  );
}

/** Polls until `n` backends wait on a row lock, or ~2s pass (then the assertions decide). */
async function waitForLockWaiters(n: number): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const { rows } = await db.pool.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (rows[0]!.n >= n) return;
    await new Promise((r) => setTimeout(r, 50));
  }
}

/**
 * Sets orbit capacity to 1 on each mission and holds those inventory row locks from a separate
 * transaction while the requests start, so they are guaranteed to be in flight together and
 * queue on the locks. Releases once all wait (or after the poll timeout), then restores capacity.
 */
async function raceForLastOrbitCabin<T>(ids: string[], fire: () => Promise<T>[]): Promise<T[]> {
  for (const id of ids) await setOrbitCapacity(id, 1);
  const blocker = await db.pool.connect();
  try {
    await blocker.query("BEGIN");
    await blocker.query(
      `SELECT 1 FROM mission_cabins WHERE mission_id = ANY($1::uuid[])
         AND cabin_type_id = (SELECT id FROM cabin_types WHERE slug = 'orbit') FOR UPDATE`,
      [ids],
    );
    const requests = fire();
    const pending = Promise.all(requests);
    await waitForLockWaiters(requests.length);
    await blocker.query("COMMIT");
    return await pending;
  } finally {
    await blocker.query("ROLLBACK").catch(() => undefined); // no-op after COMMIT
    blocker.release();
    for (const id of ids) await setOrbitCapacity(id, 50);
  }
}

beforeEach(async () => {
  await db.reset();
  app = buildApp({
    pool: db.pool,
    corsOrigins: ["http://allowed.test"],
    reservationRateLimit: 1000,
  });
});

afterEach(async () => {
  await app.close();
  await db.reset();
});

describe("POST /api/reservations", () => {
  it("creates reservation → 201 with reference", async () => {
    const res = await post(await validBody());
    expect(res.statusCode).toBe(201);
    const body = res.json() as { success: true; data: ReservationCreatedDTO };
    expect(body.success).toBe(true);
    expect(body.data).toEqual({
      reference: expect.stringMatching(/^VO-31-[A-HJKMNP-Z2-9]{6}$/),
      missionCode: OPEN_MISSION,
      cabin: "orbit",
      departureDate: "2031-08-02",
    });

    const { rows } = await db.pool.query<{
      lead_phone: string;
      full_name: string;
      position: number;
    }>(
      `SELECT r.lead_phone, g.full_name, g.position FROM reservations r
       JOIN reservation_guests g ON g.reservation_id = r.id`,
    );
    expect(rows).toEqual([{ lead_phone: "+442079460958", full_name: "Ada Lovelace", position: 1 }]);
  });

  it("stores both guests in order", async () => {
    const body = await validBody();
    body.guests.push({ fullName: "Charles Babbage", dateOfBirth: "1985-12-26" });
    const res = await post(body);
    expect(res.statusCode).toBe(201);
    const { rows } = await db.pool.query<{ full_name: string }>(
      "SELECT full_name FROM reservation_guests ORDER BY position",
    );
    expect(rows.map((r) => r.full_name)).toEqual(["Ada Lovelace", "Charles Babbage"]);
  });

  it("invalid email → 422 with fields.contact.email", async () => {
    const body = await validBody();
    body.contact.email = "not-an-email";
    const res = await post(body);
    expect(res.statusCode).toBe(422);
    const json = res.json();
    expect(json.error.code).toBe("INVALID");
    expect(json.error.message).toBe("Please check the highlighted fields.");
    expect(json.error.fields["contact.email"]).toEqual(expect.any(String));
    expect(await reservationCount()).toBe(0);
  });

  it('guest under 18 at departure → 422 fields["guests.0.dateOfBirth"]', async () => {
    const body = await validBody();
    body.guests[0]!.dateOfBirth = "2015-01-01";
    const res = await post(body);
    expect(res.statusCode).toBe(422);
    expect(res.json().error.fields["guests.0.dateOfBirth"]).toMatch(/18-80/);
  });

  it("unknown mission returns 422", async () => {
    const body = await validBody();
    body.missionId = randomUUID();
    const res = await post(body);
    expect(res.statusCode).toBe(422);
    expect(res.json().error.fields.missionId).toEqual(expect.any(String));
  });

  it("filled honeypot → generic 422 without revealing the field, logged server-side", async () => {
    const warn = vi.fn();
    app.addHook("onRequest", async (req) => {
      req.log.warn = warn as typeof req.log.warn;
    });
    const res = await post({ ...(await validBody()), website: "http://spam.test" });
    expect(res.statusCode).toBe(422);
    const json = res.json();
    expect(json.error.code).toBe("INVALID");
    expect(json.error.fields).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    expect(await reservationCount()).toBe(0);
  });

  it("non-object body → 422 INVALID", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/reservations",
      headers: { "idempotency-key": randomUUID(), "content-type": "application/json" },
      payload: "null",
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe("INVALID");
  });

  it("sold-out mission → 409 SOLD_OUT", async () => {
    const res = await post(await validBody(SOLD_OUT_MISSION));
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      success: false,
      error: { code: "SOLD_OUT", message: expect.any(String) },
    });
    expect(await reservationCount()).toBe(0);
  });

  it("returns original reservation for repeated Idempotency-Key", async () => {
    const key = randomUUID();
    const body = await validBody();
    const first = await post(body, key);
    const second = await post(body, key);
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(200);
    expect(second.json().data).toEqual(first.json().data);
    expect(await reservationCount()).toBe(1);
  });

  it("concurrent requests for last cabin: one succeeds, one 409", async () => {
    const body = await validBody();
    const results = await raceForLastOrbitCabin([body.missionId], () => [post(body), post(body)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await reservationCount()).toBe(1);
  });

  it("concurrent same-key requests for last cabin: original + replay, never 409", async () => {
    // Both requests pass the pre-lock idempotency check, then queue on the row lock; the
    // second must find the first's reservation after acquiring the lock, not see "sold out".
    const key = randomUUID();
    const body = await validBody();
    const results = await raceForLastOrbitCabin([body.missionId], () => [
      post(body, key),
      post(body, key),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 201]);
    expect(results[0]!.json().data.reference).toBe(results[1]!.json().data.reference);
    expect(await reservationCount()).toBe(1);
  });

  it("concurrent same-key requests for different missions: one created, one replayed", async () => {
    // Different inventory rows, so no shared lock: the duplicate is caught by the unique
    // index on idempotency_key and the loser returns the winner's reservation.
    const key = randomUUID();
    const a = await validBody();
    const b = await validBody("VO-036");
    const results = await raceForLastOrbitCabin([a.missionId, b.missionId], () => [
      post(a, key),
      post(b, key),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 201]);
    expect(results[0]!.json().data).toEqual(results[1]!.json().data);
    expect(await reservationCount()).toBe(1);
  });

  it("missing Idempotency-Key → 400", async () => {
    const res = await post(await validBody(), null);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("MISSING_IDEMPOTENCY_KEY");
  });

  it("non-uuid Idempotency-Key → 400", async () => {
    const res = await post(await validBody(), "not-a-uuid");
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("MISSING_IDEMPOTENCY_KEY");
  });

  it("6th request in a minute → 429", async () => {
    await app.close();
    app = buildApp({ pool: db.pool, corsOrigins: [] });
    const body = await validBody();
    for (let i = 0; i < 5; i++) {
      expect((await post(body)).statusCode).toBe(201);
    }
    const sixth = await post(body);
    expect(sixth.statusCode).toBe(429);
    expect(sixth.json().error.code).toBe("RATE_LIMITED");
  });
});

describe("rate limit behind a proxy", () => {
  it("spoofed X-Forwarded-For values from one client still hit 429 on the 6th", async () => {
    await app.close();
    app = buildApp({ pool: db.pool, corsOrigins: [] }); // default limit 5, 1 trusted hop
    const body = await validBody();
    // The client controls everything left of the entry the trusted proxy appends.
    const send = (i: number) =>
      app.inject({
        method: "POST",
        url: "/api/reservations",
        headers: {
          "idempotency-key": randomUUID(),
          "x-forwarded-for": `10.0.0.${i}, 203.0.113.7`,
        },
        payload: body as unknown as Record<string, unknown>,
      });
    for (let i = 1; i <= 5; i++) expect((await send(i)).statusCode).toBe(201);
    const sixth = await send(6);
    expect(sixth.statusCode).toBe(429);
    expect(sixth.json().error.code).toBe("RATE_LIMITED");
  });
});

describe("CORS preflight for reservations", () => {
  it("allows the Idempotency-Key header from a listed origin", async () => {
    const res = await app.inject({
      method: "OPTIONS",
      url: "/api/reservations",
      headers: {
        origin: "http://allowed.test",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,idempotency-key",
      },
    });
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("http://allowed.test");
    expect(String(res.headers["access-control-allow-headers"]).toLowerCase()).toContain(
      "idempotency-key",
    );
    expect(res.headers["access-control-allow-methods"]).toBe("GET, POST, OPTIONS");
  });
});

describe("createReservation (repository)", () => {
  async function parsedInput(): Promise<ReservationInput> {
    const body = await validBody();
    return { ...body, contact: { ...body.contact, phone: "+442079460958" } };
  }

  async function insertWithReference(reference: string): Promise<void> {
    const input = await parsedInput();
    await createReservation(db.pool, input, randomUUID(), { rand: constantRand(reference) });
  }

  /** Random source that yields the given 6-char code. */
  function constantRand(code: string): () => number {
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const values = [...code].map((ch) => (alphabet.indexOf(ch) + 0.5) / alphabet.length);
    let i = 0;
    return () => values[i++ % values.length]!;
  }

  it("retries reference generation on collision", async () => {
    await insertWithReference("AAAAAA");
    const seq = [...Array(6).fill(0), ...Array(6).fill(0.999)];
    let i = 0;
    const result = await createReservation(db.pool, await parsedInput(), randomUUID(), {
      rand: () => seq[i++]!,
    });
    expect(result.created).toBe(true);
    expect(result.reservation.reference).toBe("VO-31-999999");
  });

  it("cabin not offered on the mission → 422 fields.cabin", async () => {
    const input = await parsedInput();
    const { rows } = await db.pool.query<{ cabin_type_id: string; capacity: number }>(
      `DELETE FROM mission_cabins WHERE mission_id = $1
         AND cabin_type_id = (SELECT id FROM cabin_types WHERE slug = 'orbit')
       RETURNING cabin_type_id, capacity`,
      [input.missionId],
    );
    try {
      await expect(createReservation(db.pool, input, randomUUID())).rejects.toMatchObject({
        status: 422,
        fields: { cabin: expect.any(String) },
      });
    } finally {
      await db.pool.query(
        "INSERT INTO mission_cabins (mission_id, cabin_type_id, capacity) VALUES ($1, $2, $3)",
        [input.missionId, rows[0]!.cabin_type_id, rows[0]!.capacity],
      );
    }
  });

  it("gives up after 3 reference collisions and rolls back", async () => {
    await insertWithReference("AAAAAA");
    await expect(
      createReservation(db.pool, await parsedInput(), randomUUID(), { rand: () => 0 }),
    ).rejects.toThrow(/reference/i);
    expect(await reservationCount()).toBe(1);
  });
});
