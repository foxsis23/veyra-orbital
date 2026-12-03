import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { makeReservationSchema, reservationInputSchema } from "@veyra/shared";
import { ok } from "../http/envelope.js";
import { AppError } from "../http/errors.js";
import { findMissionById } from "../missions/missions.repo.js";
import { createReservation } from "./reservations.repo.js";

export const DEFAULT_RESERVATION_RATE_LIMIT = 5;
const VALIDATION_MESSAGE = "Please check the highlighted fields.";
const HONEYPOT_FIELD = "website";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Issue {
  path: readonly PropertyKey[];
  message: string;
}

/** Maps Zod issues to `{ "contact.email": "first message" }`. */
export function issuesToFields(issues: readonly Issue[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !(key in fields)) fields[key] = issue.message;
  }
  return fields;
}

function validationError(req: FastifyRequest, issues: readonly Issue[]): AppError {
  if (issues.some((i) => i.path[0] === HONEYPOT_FIELD)) {
    req.log.warn({ reqId: req.id, ip: req.ip }, "reservation rejected: honeypot field filled");
    return new AppError(422, "INVALID", VALIDATION_MESSAGE);
  }
  const fields = issuesToFields(issues);
  return new AppError(
    422,
    "INVALID",
    VALIDATION_MESSAGE,
    Object.keys(fields).length > 0 ? fields : undefined,
  );
}

function readIdempotencyKey(req: FastifyRequest): string {
  const key = req.headers["idempotency-key"];
  if (typeof key !== "string" || !UUID_RE.test(key)) {
    throw new AppError(
      400,
      "MISSING_IDEMPOTENCY_KEY",
      "An Idempotency-Key header (UUID) is required.",
    );
  }
  return key.toLowerCase();
}

export interface ReservationRouteOptions {
  pool: Pool;
  rateLimit: number;
  /** Log req.ip and raw X-Forwarded-For (LOG_CLIENT_IP=1), to verify TRUST_PROXY_HOPS. */
  logClientIp?: boolean;
}

/** Must be registered as a plugin (after @fastify/rate-limit) so route-level limits apply. */
export async function reservationRoutes(
  app: FastifyInstance,
  { pool, rateLimit, logClientIp = false }: ReservationRouteOptions,
): Promise<void> {
  app.post(
    "/api/reservations",
    { config: { rateLimit: { max: rateLimit, timeWindow: "1 minute" } } },
    async (req, reply) => {
      if (logClientIp) {
        req.log.info({ ip: req.ip, xForwardedFor: req.headers["x-forwarded-for"] }, "client ip");
      }
      const idempotencyKey = readIdempotencyKey(req);

      const base = reservationInputSchema.safeParse(req.body);
      if (!base.success) throw validationError(req, base.error.issues);

      const mission = await findMissionById(pool, base.data.missionId);
      if (!mission) {
        throw new AppError(422, "INVALID", VALIDATION_MESSAGE, {
          missionId: "This mission does not exist",
        });
      }

      const full = makeReservationSchema(mission.departureDate).safeParse(req.body);
      if (!full.success) throw validationError(req, full.error.issues);

      const { created, reservation } = await createReservation(pool, full.data, idempotencyKey);
      return reply.status(created ? 201 : 200).send(ok(reservation));
    },
  );
}
