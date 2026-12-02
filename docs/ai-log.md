# AI log

Running log of prompts, Claude mistakes, and fixes, appended after each task.

## Task 1: Scaffold

## Task 4

- Initially assumed `migrate` path would break in the tsup bundle; verified the server never calls migrate (only `db:migrate` via tsx), so no path change was needed.
- Pinned tsup/fastify via `pnpm add` without checking that pnpm ignores esbuild build scripts; verified build works anyway.

## Task 5

- First concurrency test (two `inject()` calls via `Promise.all`) passed even with `FOR UPDATE` removed: the requests never overlapped in the critical section. Caught by a mutation check; rewrote the test to hold the cabin row lock from a separate transaction until both requests are waiting on it, so dropping the lock now fails with `[201, 201]`.
- Test helper `post(payload, key = randomUUID())` meant `post(body, undefined)` still sent a key (default params fire on `undefined`), so the missing-header test got 201. Switched the sentinel to `null`.
- Controller (Claude) ruled `trustProxy: true`; review caught that the left-most X-Forwarded-For entry is client-controlled, so the per-IP rate limit was bypassable by spoofing. Fixed with a hop count (`TRUST_PROXY_HOPS`, default 1) and a test that rotates spoofed XFF values and still gets 429.
- Same-key retries for the last cabin could get 409 instead of a replay: both requests passed the idempotency check before either committed, then the second saw the cabin full after the lock. My original same-key concurrency test didn't force overlap, so it missed this; now the key is re-checked after acquiring the lock, with a lock-holding test.

## Task 6

- First build shipped a 200 KB gzip initial chunk: I imported GSAP, ScrollTrigger, Lenis and the full `motion` component eagerly. Moved Lenis/GSAP to dynamic imports inside `useLenis` and switched to `LazyMotion` + `m` with lazily loaded features; initial JS now ~116 KB gzip.
- Called `gsap.registerPlugin(ScrollTrigger)` at module top level; ScrollTrigger touches `matchMedia` on register, so merely importing `motion.ts` crashed in jsdom. Registration now happens inside the effect.
- `pnpm add -D typescript` resolved TypeScript 7 while the workspace is on 5.9; pinned `^5.9.3`.
- Picked `--color-ink-faint` by eye at 4.38:1 on the background (fails AA); computed contrast and raised it to 5.1:1.
- Screenshots caught two things tests didn't: the placeholder horizon arc cut through the headline at 375px, and Tailwind's `focus:not-sr-only` reset the skip link's padding.

## Task 7

- My earlier note (Task 1) said the server never calls `migrate`, so no path change was needed. That held only until production had to run migrations from the bundle: `MIGRATIONS_DIR` was `../../migrations` relative to `src/db/`, which from `dist/` resolves to `apps/migrations`. Made the resolver pick whichever of `../../migrations` / `../migrations` exists, and verified with a fresh database from `dist/migrate.js`.
- Initial migrate entry kept its `main()` behind an `import.meta.url === argv[1]` guard; tsup code-splitting would have moved that into a shared chunk and silently made the migrate script a no-op. Split the CLI into `migrate-cli.ts`.

## Task 8

- My mutation-check script restored files with `git checkout -- .`, which would also have reverted the uncommitted `ReservePage.tsx` rewrite; the permission classifier blocked it. Redid the checks with per-file backups in a scratch directory (each of four mutations failed exactly one test).
