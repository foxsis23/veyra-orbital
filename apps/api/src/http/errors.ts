import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { fail } from "./envelope.js";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function installErrorHandling(app: FastifyInstance): void {
  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send(fail("NOT_FOUND", "Resource not found")),
  );

  app.setErrorHandler((err: FastifyError | AppError, req: FastifyRequest, reply: FastifyReply) => {
    if (err instanceof AppError) {
      return reply.status(err.status).send(fail(err.code, err.message, err.fields));
    }
    const fe = err as FastifyError;
    if (fe.validation) {
      return reply.status(422).send(fail("INVALID", "Invalid request"));
    }
    if (fe.statusCode === 429) {
      return reply.status(429).send(fail("RATE_LIMITED", "Too many requests"));
    }
    if (fe.statusCode && fe.statusCode >= 400 && fe.statusCode < 500) {
      return reply.status(fe.statusCode).send(fail("BAD_REQUEST", "Bad request"));
    }
    req.log.error({ err, reqId: req.id }, "unhandled error");
    return reply.status(500).send(fail("INTERNAL", "Something went wrong"));
  });
}
