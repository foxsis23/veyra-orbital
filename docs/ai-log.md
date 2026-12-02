# AI log

Running log of prompts, Claude mistakes, and fixes, appended after each task.

## Task 1: Scaffold

## Task 4

- Initially assumed `migrate` path would break in the tsup bundle; verified the server never calls migrate (only `db:migrate` via tsx), so no path change was needed.
- Pinned tsup/fastify via `pnpm add` without checking that pnpm ignores esbuild build scripts; verified build works anyway.
