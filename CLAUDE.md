# VEYRA ORBITAL

Launch website for a commercial orbital flight: Vite + React web (`@veyra/web`), Fastify API (`@veyra/api`), shared Zod schemas (`@veyra/shared`). pnpm monorepo.

## Layout
- `apps/web` - Vite React SPA (R3F/three lazy-loaded, never in the initial chunk)
- `apps/api` - Fastify + Postgres (tsx in dev, tsup bundle for prod)
- `packages/shared` - Zod schemas and types, exports TS source
- Spec: `docs/superpowers/specs/2026-12-02-veyra-orbital-design.md` (binding)

## Commands
- `docker compose up -d` - Postgres: `db` on 5432 (veyra), `db_test` on 5433 (veyra_test), user/pass veyra/veyra
- `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (run across workspaces)
- `pnpm --filter @veyra/api ...` / `pnpm --filter @veyra/web ...`

## Conventions
- TypeScript `strict`; no `any` in committed code.
- Shared schemas are the single source of validation (web forms and API both use them).
- API envelope: `{ success: true, data }` or `{ success: false, error: { code, message, fields? } }`. Validation 422 with `fields`; sold out 409 `SOLD_OUT`; rate limited 429.
- Reference code: `VO-31-` + 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Cabin slugs: `ascent | orbit | zenith`; `?tier=<slug>` pre-selects cabin.
- Guests 1-2; name 2-80 chars; age 18-80 at departure; lead guest has email, phone, country, consent.
- Responsive 375-1920px, no horizontal scroll at 375px.
- `prefers-reduced-motion: reduce`: no Lenis, no pinned scrub, no WebGL (poster image), fades only.
- Perf: Lighthouse mobile Perf >= 85, A11y >= 95; DPR cap 1.5 on mobile.
- Env: API `DATABASE_URL`, `CORS_ORIGIN`, `PORT`, `TRUST_PROXY_HOPS`, `LOG_CLIENT_IP` (temporary, logs client IPs); web `VITE_API_URL`, `VITE_SITE_URL`. Only `.env.example` is committed; never handle real secrets.
- Palette tokens: `--color-space`, `--color-ink`, `--color-sunrise` (sparingly); Earth blue only from imagery.
- Conventional commits, small and frequent. No AI co-author or attribution in commits.
- Append notable Claude mistakes and fixes to `docs/ai-log.md` per task.
