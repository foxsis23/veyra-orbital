# Deploying VEYRA ORBITAL

Stack: Neon (Postgres) -> Render (API, free) -> Vercel (web). Do the steps in this order; the API URL is needed by Vercel, and the Vercel URL is needed by the API.

## 1. Neon (database)

1. Sign up at https://neon.tech and click **Create project**.
2. Name it `veyra-orbital`, pick a region close to Frankfurt (AWS Europe, Frankfurt), Postgres 16 or newer.
3. On the project dashboard click **Connect**. Turn **Connection pooling OFF** so you get the DIRECT connection string (the host must NOT contain `-pooler`). The migration step uses a session-level Postgres advisory lock, which is unreliable through Neon's PgBouncer pooler (transaction mode); the API keeps its own small `pg` pool, and traffic is tiny, so direct is fine.
4. Copy the connection string. It looks like `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`.
   - Keep `sslmode=require`. `pg` accepts it and enables TLS. (pg 8 logs a harmless warning that `require` is treated as `verify-full`; Neon has publicly trusted certificates, so this works. You may write `sslmode=verify-full` to silence it.)
   - Do not commit this string anywhere.

Migrations (and the seed missions) are applied automatically on every API start. No manual SQL needed.

## 2. Render (API)

1. Push this repo to GitHub.
2. Sign up at https://render.com (GitHub login is easiest).
3. **New +** -> **Blueprint** -> connect the GitHub repo -> branch to deploy -> **Connect**. Render reads `render.yaml` and proposes the `veyra-api` web service (free plan, Frankfurt).
4. When prompted for env vars, set:
   - `DATABASE_URL` = the Neon direct (non-pooler) string from step 1.
   - `CORS_ORIGIN` = `https://placeholder.invalid` for now (replaced in step 4).
   - `NODE_VERSION=24` and `TRUST_PROXY_HOPS=3` are already set by the blueprint (3 = Cloudflare + Render load balancer + internal proxy, verified on the live service; see below).
5. Click **Apply** / **Deploy**. Wait until the service shows **Live** (first build takes a few minutes).
6. Copy the service URL, e.g. `https://veyra-api.onrender.com` (no trailing slash). Check it:
   ```
   curl https://veyra-api.onrender.com/api/health
   ```
   Expect `{"success":true,"data":{"db":"ok"}}`.

## 3. Vercel (web)

1. Sign up at https://vercel.com (GitHub login) -> **Add New...** -> **Project** -> import the same repo.
2. Settings on the import screen:
   - **Framework Preset**: Vite
   - **Root Directory**: `apps/web` (click Edit, pick the folder). Leave "Include source files outside of the Root Directory" **enabled** (required for the pnpm workspace and `packages/shared`).
   - **Build Command**: `pnpm build` (default)
   - **Output Directory**: `dist` (default)
   - **Install Command** (override): `cd ../.. && pnpm install --frozen-lockfile`
   - **Node.js Version** (Settings -> General, after import): 24.x (the repo requires Node >= 24).
3. Environment Variables: `VITE_API_URL` = the Render URL from step 2 (no trailing slash), for Production (and Preview if you want). After the first deploy, also set `VITE_SITE_URL` = the Vercel production URL (no trailing slash) and redeploy, so link previews get an absolute `og:image`.
4. Click **Deploy**. Copy the production URL, e.g. `https://veyra-orbital.vercel.app`.
   `apps/web/vercel.json` already rewrites all paths to `index.html` for client-side routing.

## 4. Back to Render: CORS

1. Render dashboard -> `veyra-api` -> **Environment**.
2. Set `CORS_ORIGIN` to the Vercel production URL, exactly, with scheme and no trailing slash: `https://veyra-orbital.vercel.app`. Multiple origins can be comma-separated.
   Vercel preview URLs are not allowed by this setting (no wildcards); only the listed origins can call the API.
3. **Save changes**; Render redeploys automatically.

## 5. Verify

```
API=https://veyra-api.onrender.com
curl $API/api/health        # {"success":true,"data":{"db":"ok"}}
curl $API/api/missions      # {"success":true,"data":[ ...missions... ]}
```

Then open the Vercel URL: the missions should load and a reservation should go through. If the site shows an API error, check the browser console: a CORS error means `CORS_ORIGIN` does not exactly match the site origin; a failed/blocked request to the wrong host means `VITE_API_URL` was missing at build time (Vite inlines it; redeploy Vercel after changing it).

### Verify TRUST_PROXY_HOPS (once, after the first deploy)

The per-IP rate limit is only correct if `TRUST_PROXY_HOPS` matches the number of proxies in front of the API.

1. Render -> `veyra-api` -> **Environment**: add `LOG_CLIENT_IP=1` and save (Render redeploys).
2. Submit one reservation from the site.
3. In the Render logs find the `client ip` line. Compare `ip` with your real public IP (for example `curl ifconfig.me`). `xForwardedFor` shows the raw header.
4. If `ip` is not your IP, adjust `TRUST_PROXY_HOPS` (raise it if `ip` is a proxy address, lower it if it is spoofable) and repeat.
5. Remove `LOG_CLIENT_IP` again. It logs client IPs, so it must not stay on.

Verified result on Render (Dec 2026): with `TRUST_PROXY_HOPS=1` the log showed `ip: 10.28.190.31` (an internal Render proxy) and `xForwardedFor: "<client>, 172.68.x.x, 10.28.190.31"`, i.e. every visitor would share one rate-limit bucket. `3` resolves to the real client address.

## Notes

- **Cold start**: the Render free plan sleeps after ~15 minutes idle. The first request after that takes roughly 30-60 seconds. Open `/api/health` first before a demo.
- **Redeploy API**: push to the connected branch (auto-deploy), or Render -> `veyra-api` -> **Manual Deploy** -> **Deploy latest commit**. Migrations run on each start.
- **Redeploy web**: push to the branch, or Vercel -> project -> **Deployments** -> **...** -> **Redeploy**. Changing an env var requires a redeploy.
- **CI**: GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, tests (Postgres 16 service) and the web build on every push and pull request.

## Record these

- Vercel production URL
- Render API URL
