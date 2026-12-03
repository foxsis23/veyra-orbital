# AI notes: how Claude was used on VEYRA ORBITAL

## TL;DR

- Spec-driven workflow in Claude Code: brainstorm, written spec, plan, then one fresh subagent per task with an independent reviewer after each.
- I set direction, picked between options, approved the spec and plan, set the commit rules, and handle accounts and deploy. Claude wrote all application code, tests, copy and docs through reviewed subagents.
- Every task has a review round and most had fix rounds. The mistakes Claude made, including its own orchestration mistakes, are logged per task in [`docs/ai-log.md`](docs/ai-log.md) and summarised below.

Artifacts: [spec](docs/superpowers/specs/2026-12-02-veyra-orbital-design.md), [plan](docs/superpowers/plans/2026-12-02-veyra-orbital.md), [CLAUDE.md](CLAUDE.md), [ai-log](docs/ai-log.md), [deploy guide](docs/DEPLOY.md). The history is a run of small conventional commits (see `git log`).

## 1. How Claude was used

Tooling: Claude Code with the superpowers skills (brainstorming, writing-plans, subagent-driven-development). The main session acted as a controller: it wrote the spec and plan, dispatched subagents, kept a ledger of findings and deferred items, made rulings, and looked at screenshots. It made no code edits itself.

Pipeline:

1. **Brainstorm.** Claude asked clarifying questions with options and trade-offs: the centrepiece (A: rotatable 3D Earth, B, C) and the architecture (1: Vite SPA plus separate Fastify API monorepo, 2, 3). I picked A and 1.
2. **Spec.** Written to [`docs/superpowers/specs/`](docs/superpowers/specs/2026-12-02-veyra-orbital-design.md) and approved by me. It is the binding reference (CLAUDE.md says so).
3. **Builder-check.** A fresh subagent read the spec cold, as an implementer would, and listed six ambiguities: tier vs cabin naming, seats vs cabins, Journey in 2D or 3D, cut order if time runs out, who writes what, and what happens when the demo seed runs out. All six were resolved in the spec before planning.
4. **Plan.** [17 tasks](docs/superpowers/plans/2026-12-02-veyra-orbital.md), each with TDD steps, a Global Constraints block and a Review Focus list of named risks.
5. **Implement.** Per task, a fresh implementer subagent with the task brief and the controller's rulings. Tests first, then code, then a commit.
6. **Independent review.** A separate fresh reviewer per task, checking spec compliance and code quality against the Review Focus list. The reviewer never saw the implementer's reasoning, only the diff.
7. **Fix rounds.** The implementer fixes CRITICAL/HIGH findings, then a scoped re-review checks only those fixes.
8. **Final review.** A last pass over the whole product (spec coverage, accessibility, performance, security, deploy guide).

Model routing:

| Model | Used for | Why |
| --- | --- | --- |
| Haiku | Small, scoped re-reviews after a fix | Cheap, enough for "did this finding get fixed" |
| Sonnet | Most implementation and review: scaffold, shared schemas, API, forms, content sections, docs | Strong coding quality for well-specified work |
| Opus | Hero and Earth scene, Journey, Orbit Explorer, reservation concurrency | Visual judgement and subtle concurrency or WebGL lifecycle bugs |

Parts written by Claude: all of them (monorepo, shared Zod schemas, Fastify API and migrations, reservation transaction logic, the React app, the R3F Earth, GSAP/Lenis journey, copy, tests, CI config, deploy guide, this file). Visual feedback came from screenshots the controller and implementers captured at 375, 768, 1440 and reduced-motion, and from Lighthouse runs.

## 2. Key prompts

My own chat messages were short one-line instructions, so they are described here rather than quoted. The substantive prompts, the ones that actually drove the build, were the brief, the standing context in CLAUDE.md, and the dispatch and review prompts the controller session wrote for subagents.

### (a) Kickoff

I pasted the NexaPay brief (a launch site plus a reservation flow, a deployed demo, and this file) and asked Claude to run it spec-driven: brainstorm, then a written spec, then a plan, then subagent execution, with me approving each gate. Claude turned the brief into the brainstorming questions and then the spec.

### (b) Direction decisions

Paraphrased; each was a one-line answer to a question Claude asked.

- Centrepiece: option A, a rotatable 3D Earth.
- Architecture: option 1, a Vite SPA plus a separate Fastify API in one pnpm monorepo.
- Split of work: Claude writes everything; I approve the gates and own accounts and deploy (see section 4).
- Commits: no AI co-author or attribution. Claude Code adds a `Co-Authored-By` trailer by default, so the rule was written into [CLAUDE.md](CLAUDE.md), which every subagent loads, and into Claude's persistent memory. Check: `git log --format=%B | grep -ci "co-authored\|claude"` returns 0 across the whole history.
- Execution: run the plan with subagents, one fresh implementer and one fresh reviewer per task.
- Late design call: the display face changed from Bodoni Moda to Geist (see section 4).

### (c) CLAUDE.md (excerpt)

This is the standing context every subagent loads. The full file is [CLAUDE.md](CLAUDE.md).

```md
- Spec: `docs/superpowers/specs/2026-12-02-veyra-orbital-design.md` (binding)
- TypeScript `strict`; no `any` in committed code.
- Shared schemas are the single source of validation (web forms and API both use them).
- API envelope: `{ success: true, data }` or `{ success: false, error: { code, message, fields? } }`.
  Validation 422 with `fields`; sold out 409 `SOLD_OUT`; rate limited 429.
- `prefers-reduced-motion: reduce`: no Lenis, no pinned scrub, no WebGL (poster image), fades only.
- Perf: Lighthouse mobile Perf >= 85, A11y >= 95; DPR cap 1.5 on mobile.
- Conventional commits, small and frequent. No AI co-author or attribution in commits.
- Append notable Claude mistakes and fixes to `docs/ai-log.md` per task.
```

### (d) Implementer dispatch prompt (abridged), Task 5: reservation endpoint

Reconstructed from the Task 5 brief in [the plan](docs/superpowers/plans/2026-12-02-veyra-orbital.md) plus the controller's rulings. Real dispatches were longer.

```md
You are implementing Task 5: Create reservation endpoint (apps/api). Work in TDD order.
Read first: CLAUDE.md, spec section on reservations, Global Constraints.

Interfaces
- Consumes: makeReservationSchema, reservationInputSchema, ReservationCreatedDTO, AppError.
- Produces: generateReference(); createReservation(pool, input, idempotencyKey);
  POST /api/reservations, header Idempotency-Key (uuid) else 400 MISSING_IDEMPOTENCY_KEY, 5/min/IP.
- Flow: parse body -> load mission (unknown -> 422 field missionId) -> parse with
  makeReservationSchema(departureDate) -> tx: existing key -> 200 replay;
  SELECT ... FROM mission_cabins FOR UPDATE -> count -> 409 SOLD_OUT -> insert -> 201.
  Honeypot filled -> generic 422 INVALID, logged server-side.

Rulings from the controller
- Rate limit is keyed on request.ip; trust proxy per the deploy plan.
- Concurrency must be proven by a test, not assumed.

Rules
- Tests first; run them and see them FAIL before implementing.
- No Co-Authored-By or AI attribution in commits.
- Append anything you got wrong to docs/ai-log.md.
- Report: what you did, test output, deviations, concerns. Do not mark done on green tests alone.
```

Two of the dispatch rulings turned out to be wrong in review (the proxy trust one, and the concurrency test that "proved" the lock). See section 3.

### (e) Review prompt pattern: named risks (abridged)

Reviewers were not asked "is this good". Each got the diff range, the spec section, and the plan's Review Focus list for that task, phrased as things to try to break:

```md
Review commits <base>..<head> for Task 5 against the spec. You have not seen the implementer's
reasoning. Check, and try to break:
1. Two concurrent requests for the last cabin: does the test actually fail if FOR UPDATE is removed?
2. Same Idempotency-Key retried concurrently: replay or 409?
3. Rate limit keyed on a client-controlled value (X-Forwarded-For)?
4. Malformed input (DOB "abc", empty strings, huge notes): 422 or an unhandled 500?
5. Error responses leaking internals; honeypot behaviour.
Report CRITICAL / HIGH / MEDIUM with file:line and a failing case for each. No praise, no style nits.
```

Asking for a failing case per finding is what made reviews catch real bugs, not taste.

### (f) Deploy verification loop

Two checks against the live deployment found bugs that no local test could. The prompts below are reconstructed patterns (abridged, not verbatim); what mattered is that each named the evidence to collect before any fix:

```md
LOG_CLIENT_IP is on for this deploy. Make one reservation attempt from my browser, then read the
Render log line for it: request.ip and the raw X-Forwarded-For chain. Is request.ip my public IP?
If not, count the proxies in the chain and set TRUST_PROXY_HOPS to match. Do not guess the depth.
```

```md
Run the Playwright e2e suite against the production URL (web on Vercel, API on Render), not the
local preview. For any failure, find the root cause before changing code; a test stub that behaves
differently from the browser counts as a possible cause.
```

The first showed `request.ip` was an internal Render proxy, so the hop count went from 1 to 3. The second failed only in production and traced back to a layout shift (both in section 3).

## 3. Where Claude got it wrong

Condensed from [`docs/ai-log.md`](docs/ai-log.md), which has the full per-task entries.

| Problem | How it was caught | Fix |
| --- | --- | --- |
| The controller (main Claude session) ruled `trustProxy: true`. The left-most `X-Forwarded-For` value is client-controlled, so the 5/min rate limit could be bypassed by spoofing it. | Reviewer, with a failing case | Hop-count trust (`TRUST_PROXY_HOPS`) plus a test that rotates spoofed headers and still gets 429 |
| The plan's concurrency test (`Promise.all` of two requests) passed with `FOR UPDATE` removed, so it proved nothing. | Mutation check: delete the lock, test still green | Rewritten to hold the row lock from a separate transaction until both requests are waiting on it. Without the lock it now fails with `[201, 201]` |
| A same-key double-submit for the last cabin returned 409, not a replay. The idempotency check ran before the lock. | Review, then a deterministic test | Re-check the key after acquiring the lock |
| The shared Zod schema threw on a malformed date of birth ("abc") instead of returning a validation error. That would have been a 500. | Review with malformed-input cases | Fixed in the shared schema, with tests |
| The migration test dropped the `public` schema with no guard. | Review | Guard that requires a `*_test` database name |
| DEPLOY.md told me to use Neon's pooled (PgBouncer transaction-mode) URL, but migrations use a session-level advisory lock. | Review of the deploy guide | Switched to the direct URL |
| Reserve draft autosave was debounced, so a refresh lost the last ~400 ms of typing (consent unticked). Unit tests were green. | Playwright e2e | Flush on `pagehide`, write synchronously |
| The double-submit test clicked twice with `fireEvent`; React re-rendered between clicks, so it passed even without the ref lock. | Mutation check | Both clicks in one `act`; the test now fails without the lock |
| Hero city lights were blurry, two WebGL contexts were alive at once, and GPU materials were never disposed. | Screenshots, then review | 4k night texture, one-canvas policy, explicit disposal |
| First "views from orbit" cameras were mirrored (east sign flipped) and the limb geometry was inverted, so the sunrise view faced the night side. | First contact sheet of renders | Fixed, and checked the projection numerically with three before re-rendering |
| Station art was flat clip-art next to the photoreal Earth, and Claude had rated it "consistent" in its own review. | Controller screenshot review | Re-rendered from our own R3F scene |
| Lighthouse mobile Performance was 47 to 73 because the scene, Lenis and ScrollTrigger loaded eagerly. | Lighthouse | Deferred them to idle, moved the hero reveal to CSS, kept a poster hero on phones: a steady 93 |
| `TRUST_PROXY_HOPS=1` (Claude's default for "one proxy in front") was wrong on Render. Every visitor would have shared one 5/min rate-limit bucket. | Live `LOG_CLIENT_IP` log line after deploy: `request.ip` was an internal `10.x` proxy, the chain was client, Cloudflare, Render balancer | Set to `3` in `render.yaml` after reading the real chain |
| The explorer e2e failed only against production. Claude's first hypothesis (an idle gate opening late) was wrong. Real cause: the pinned Journey's GSAP pin spacer is injected after a lazy import and pushed `#explorer` ~2160px down after an early anchor jump. | Running the e2e suite against the live site | The pinned section reserves its full scroll length up front, so nothing below it moves |
| Smaller ones: the confirmation copy promised an email the system never sends; the honeypot field `website` could be autofilled by password managers; Lenis `anchors: true` ignored Cmd-click and never moved focus; a restored sessionStorage step could strand the user with Back disabled. | Review | Copy rewritten, field renamed, accessible anchor handler, step clamped and Back always allowed |

Patterns worth noting: tests written by the same model that wrote the code were often vacuous until a mutation check (remove the guarded line, expect a failure) was required. Visual bugs were invisible to tests and were found only in screenshots.

## 4. What I did

Being plain about it: I did not write application code. I asked for it that way (Claude writes everything; I approve and own deploy), and the repository reflects that.

- Chose the spec-driven process and the subagent execution model.
- Chose the centrepiece (3D Earth) and the architecture (Vite SPA plus Fastify monorepo) from Claude's options.
- Set the rule that Claude must not appear as a co-author in commits.
- Approved the spec and the plan.
- Stopped an agent mid-task once and told it to continue.
- Own accounts and infrastructure: Neon, Render, Vercel, environment variables, and the screen recording.
- Own the final decision on every trade-off Claude flagged for me, for example the poster-only hero on phones.
- Made the late typography call: after seeing the site live I judged the editorial Didone (Bodoni Moda) wrong for the brand. Claude produced a six-font comparison and I picked Geist. Claude then retuned weights, tracking, leading and the footer wordmark for it.

The controller session wrote the spec and plan, rulings and screenshot reviews. Implementers wrote all code and tests.

## 5. What I would do next, and known limits

- The ground-track marker in the Orbit Explorer is fixed to the globe; it does not drift with Earth's rotation.
- Phones get a poster image for the hero rather than the live globe. This is a deliberate performance trade-off, easy to revert (`posterOnPhones` in `Hero.tsx`).
- The Journey orbit still (`journey-orbit.webp`) is older than the current explorer view; recapture needs the GPU capture harness.
- The Playwright e2e suite is not in CI (it needs Postgres and a browser). CI runs lint, typecheck, unit and integration tests, and the web build.
- Lower-severity review findings were deferred on purpose and are listed per task, for example a confirmation screen that is lost on refresh, an idempotent replay that ignores a changed body, and a name-only test-database guard. `TRUST_PROXY_HOPS` was checked against Render's real proxy chain after deploy (3 hops); `LOG_CLIENT_IP` should be switched off once no longer needed.
- The Lighthouse numbers are local `vite preview` runs, not the deployed site. They should be re-measured after deploy.
