# AI log

Running log of prompts, Claude mistakes, and fixes, appended after each task.

## Task 1: Scaffold

## Task 4

- Initially assumed `migrate` path would break in the tsup bundle; verified the server never calls migrate (only `db:migrate` via tsx), so no path change was needed.
- Pinned tsup/fastify via `pnpm add` without checking that pnpm ignores esbuild build scripts; verified build works anyway.

## Task 5

- First concurrency test (two `inject()` calls via `Promise.all`) passed even with `FOR UPDATE` removed: the requests never overlapped in the critical section. Caught by a mutation check; rewrote the test to hold the cabin row lock from a separate transaction until both requests are waiting on it, so dropping the lock now fails with `[201, 201]`.
- Test helper `post(payload, key = randomUUID())` meant `post(body, undefined)` still sent a key (default params fire on `undefined`), so the missing-header test got 201. Switched the sentinel to `null`.
