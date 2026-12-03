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

## Task 9

- Ran Prettier over `packages/shared/src`, which reformatted five untouched files to the root style (that package keeps its own no-semicolon style). Reverted those files and kept the edit inside the package's existing style.
- Debounced draft autosave lost the last ~400 ms of typing on refresh. Tests passed; the Playwright refresh check caught it (consent was unticked after reload). Fixed it by flushing on `pagehide` and writing that draft to sessionStorage synchronously.
- The first double-submit test clicked twice with `fireEvent`. React re-renders between the clicks, so the button is already disabled, and the test still passed with the ref lock removed. Now both clicks run inside a single `act`, and the test fails without the lock.
- The guest-count switch used `max-w-xs`, which the trimmed theme doesn't define, so the segmented control collapsed. Separately, the reference code wrapped at the hyphen at 375px. Both were caught in screenshots: the switch now uses `w-fit`, and the reference has viewport-capped type with `nowrap`.

## Task 10

- The ocean mask came out as horizontal stripes. sharp's `blur()` had turned the one-channel raw buffer back into three channels. My first fix stepped through the source buffer instead, which was the wrong stage; previewing the mask showed the stripes were still there. Fixed by taking a single channel again after the blur.
- I wrote the "first frame rendered" hook as a `useFrame` with priority 1. In R3F, any positive priority turns off the automatic render, so the canvas would have stayed blank. I caught this in self-review before running it and moved the hook to the default priority.
- The atmosphere used `AdditiveBlending`, which also writes alpha into the transparent canvas, so a dark ring showed around the glow over the page background. Replaced it with custom blending that adds colour and leaves destination alpha alone. I only saw this in a screenshot.
- The "chunk fails to load" test passed for the wrong reason: `React.lazy` cached the fake scene that an earlier test had resolved. Each test now imports `LazyEarth` fresh. I also mutation-checked both gates (reduced motion and `canRender3D`): removing either one fails exactly one test.
- Hotspot rings were cut in half because a flat billboard intersects the curved globe under the depth test. Markers now skip the depth test and hide themselves past the limb. I also tuned the sun glint down: with the Pacific facing the camera it was a blown-out white disc, which the Atlantic view had hidden.

## Task 11

- The first hero screenshots showed the tails of "y" and "g" cut off flat. RevealText's line mask only padded 0.12em, which is less than Bodoni Moda's descender. Raised it to 0.24em (the negative margin cancels it, so layout is unchanged).
- The CSS veil that is supposed to open on deep space used an ease-out curve, so it had mostly lifted within about 300 ms and the "space first, then the limb" beat was lost. Only the 0.3 s frame of the 3-frame sequence showed this. Switched to an in-out ease over 1.6 s and delayed the glow.
- At 375 px the copy ran into the limb, and the secondary CTA sat on top of the atmosphere. Fixed by making the Earth layer 116% tall below `md` (the limb drops; poster and canvas share the layer, so there is no shift) and capping the headline at 11.4vw so "Sixteen sunrises" stays on one line.
- I enabled Lenis' `anchors: true` and treated in-page links as handled. Review pointed out three gaps: it also hijacks Cmd/middle-clicks and clicks another handler has already prevented, it never moves focus (bad for keyboard and screen-reader users), and it doesn't cancel the native jump. Replaced it with a small delegated handler: plain primary clicks only, it pushes the hash and focuses the target, and it falls back to native scrolling without Lenis. Tests cover modified clicks and focus.
- In the first 0.3 s frame I read the small marks along each mask edge as lines still in motion. They were actually the tops of glyphs peeking out of the masks: the hidden offset (110%) was smaller than the 0.24em-padded mask plus Bodoni's ascender overhang. The hidden offset is now 140%, and a 50 ms frame confirms nothing shows.
- The hero added its own `api.ping()` on top of the Layout's, so the landing page fired two pings. Removed the hero's ping and tightened the routes test to exactly one health call.

## Task 12

- I first put the launch tower and the horizon line on a different parallax layer from the sky they stand on, so the scrub would have slid the tower off the ground. Caught in self-review before the first run: everything anchored to the horizon now shares one layer, and only free-floating elements (stars, station, parachutes, orbit) get their own depth.
- The first desktop screenshots showed three layout problems. The rail's dots didn't line up, because each button shrank to fit its label and the dots followed the label width. The launch chapter's altitude scale collided with the rail. And the Orbit chapter used the 800 px explorer poster upscaled to about 1150 px, which looked soft. Fixes: buttons now span the full width and right-align, the scale is gone, and I rendered a dedicated 1200 px still with the existing capture harness (71 KB WebP).
- On 375 px the stacked chapters used 4:5 frames. Those crop the 16:10 art to its middle, which cut the station's solar wings off. The frames are now 4:3 on phones.
- A mid-transition frame showed the launch plume and the globe as a muddy double exposure. Both scenes were crossfading over the same span. Now the incoming scene starts a beat later and the outgoing one clears earlier, and the numeral roll is confined to the moment the copy is between chapters.
- Review found that I never refreshed ScrollTrigger after creating the pin asynchronously or after web fonts settled, so a late font swap could have left the pin start and end stale. The rail ticks were also clickable before the timeline existed, and did nothing when clicked. Fix: the timeline now refreshes when it is created and again on `document.fonts.ready`, and the ticks stay `aria-disabled` until the timeline is ready. New tests cover revert on unmount, on a late-resolving import, and on a desktop-to-mobile flip; I mutation-checked each one.
- My flat SVG station read as clip-art next to the photoreal Earth in the Orbit chapter, and I had rated it "consistent" in my own review. I replaced it with a still rendered from our R3F scene: a dev-only `?scene=station` harness puts our station model back-lit against a sunrise on the limb. The launch tower and the parachutes changed from line-art to back-lit silhouettes.

## Task 13

- My first views-from-orbit camera had the east vector's sign flipped, so every heading mirrored: the "sunrise" view faced west into the night and showed nothing. I also had the limb geometry inverted. The limb sits acos(1/r) below the horizontal, so to put it above the frame centre the tilt has to be larger than that angle, not smaller. Both errors only showed up in the first contact sheet. I fixed them and checked the projection numerically with three before re-rendering.
- The first aurora used 18 stacked additive shells, which showed visible slicing (moiré) where the view grazes them. It now uses 64 thinner shells at proportionally lower gain.
- On the first 768 px screenshot, the flagship Zenith card and the experiences grid were squeezed into 12-column splits ("How the days are spent" broke over three lines), and the four views were thumbnails. The side-by-side feature layout, the sticky experiences heading and the four-across strip now start at `lg`. Below that the views stay a snapping scroller.
- Expanded experience descriptions were indented 48 px while the titles start at 48 px plus the gap, so the copy sat visibly left of its heading. The indent now uses the same calc as the numeral column.
- Review caught that hover-to-open and click-to-toggle fought each other on experience rows. Resting the mouse opened a row, so the user's click then closed it. Collapsing a row also shifted the rows below under the cursor, which set off more hover-opens. My tests had checked hover and click separately, never in sequence. Hover now only hints (the title eases, the plus turns), and a regression test hovers past the old delay, then clicks, and expects the row open.
- The Ascent still kept a blown-out white sun-glint disc, and the Zenith cupola was rendered too close for the ~10 km/px texture, so it looked mushy. I had passed both in my own review. The glint core is now toned down in a capture-only shader patch, and the cupola view is rendered from about twice the altitude with the limb in frame.

## Test stabilisation

- My routes test awaited the lazy `/reserve` page inside Testing Library's 1 s `findBy` window. In a fresh test worker the first dynamic import transforms the whole reserve graph (motion, react-hook-form), which overran that window whenever other files were loading in parallel. The test now warms the module once in `beforeAll`. I also settle Motion animations instantly in the test setup, because the step exit transition depended on `requestAnimationFrame` frames that stall under load.

## Task 14

- My first explorer pass kept the station at its task 10 scale (0.022). In the first screenshots it was a few pixels of white over cloud, which you couldn't find, let alone tap, even though it was one of the four hotspots. The explorer station is now drawn at twice that size and ringed with the same pulsing marker as the surface hotspots. It also has a larger invisible hit sphere that ignores clicks while the station is behind the globe.
- I first placed the ground-track marker 35° along the track. That put it on the terminator, so selecting it flew the camera into the night side. I also gave the station an initial phase that put it on top of that marker on the poster. The marker now sits ~20° past the pad, the station starts over the Gulf, and a unit test asserts that both appear on the poster's visible face.
- I overlaid the selected card on the bottom-left of the canvas, where it covered a third of the globe at 1440. It now sits under the list in the side column, which reserves its height so the vertically centred column doesn't jump. A pick made on the globe scrolls the card into view on small screens.

## Task 15

- My first tier layout placed the "Everything in Ascent, plus" line and the inclusions list as separate grid items so they could share subgrid rows at `lg`. Between `md` and `lg` that left the "plus" line pinned to the height of the tier's name block, with a large gap above its own list (seen in the 768 screenshot). The two now share a wrapper that is a normal block at `md` and `display: contents` at `lg`, so the rows still align across the three columns.
- I gave the Ascent "Included" label both the `eyebrow` utility and `text-step--1`, so it rendered larger than every other eyebrow. The two styles are now separate branches.
- I first exported an ids helper from the new `Disclosure` component file, which broke the react-refresh lint rule (component files export only components). Callers now build the ids themselves, typed by an exported `DisclosureIds` interface.

## Task 16

- I chained lint, format and commit as `eslint && prettier --check || prettier --write; git commit`, so an eslint error (an unused destructured prop in a new test) fell into the `||` branch and the commit went through anyway. I caught it in the output, fixed the test and amended the commit before going on.
- My first unit test for the explorer's `touch-action` rule imported `index.css?raw`. The web test config sets `css: false`, which blanks CSS imports, raw ones included, so the assertion saw an empty string. The test now reads the file from disk.
- My first e2e check of that rule read the canvas wrapper's inline style right after it mounted, before OrbitControls had connected and written `touch-action: none`, so it saw `""`. The test now polls until the inline `none` appears, then asserts that the computed value is still `pan-y`.
- The first Lighthouse pass on `/` scored 47 to 73 for Performance. The hero imported and compiled the WebGL scene as soon as it mounted, Lenis and ScrollTrigger loaded on touch devices that never use them, and the hero copy waited for Motion's lazily loaded features before it painted. Deferring the scene and Lenis until after load and on idle, keeping the hero poster on phones, and moving the hero reveal into CSS brought it to a steady 93.

## Final review

- The whole-branch review caught what per-task reviews missed: a direct visit to `/reserve` against a cold Render free-tier API (30 to 60 s wake) hit the 15 s client timeout and showed the error card, so departures now retry with backoff for about 75 s behind a calm "Connecting to mission control" line; the confirmation screen promised a "twelve-week" training schedule while the landing page says six weeks; and AI_NOTES linked to a git-ignored task brief, a dead link on GitHub, so it now points at the plan.

## Deploy verification

- `TRUST_PROXY_HOPS=1` (Claude's default for "one proxy in front") was wrong on Render: the live `client ip` log showed `ip` = an internal `10.x` Render proxy and `X-Forwarded-For: <client>, 172.68.x.x (Cloudflare), 10.x.x.x`. Every visitor would have shared one 5/min reservation bucket. Fixed to `3` in `render.yaml` after checking the real chain; the `LOG_CLIENT_IP` verification aid added in the final review is what caught it.
- The explorer e2e failed on the live site only. Claude's hypothesis (idle gate opening after the element was already intersecting) was wrong: a real `IntersectionObserver` reports the initial state on `observe()`, only the test stub did not. Real cause: the pinned Journey's GSAP pin spacer (+300% viewport height) is injected after the lazy GSAP import, shifting `#explorer` ~2160px down after an early scroll to it, so the globe was no longer near the viewport. Fix: the pinned section reserves its stage plus the 300vh scroll length up front (`min-h`), so nothing below moves; also removes that layout shift for real visitors using the anchor early.
- Reserve step changes left the page scrolled past the new form (desktop Chrome, trackpad). Single-wheel headless runs did not reproduce it; 30 small wheel deltas then an immediate Continue did. Cause: Lenis kept easing toward its old target (~y 1200) after the step swapped and the document height changed, overriding `focus()`'s own scroll. Fix: focus with `preventScroll`, then `lenis.scrollTo(y, { immediate, force })` to put the step under the header (also cancels momentum when no scroll is needed).

## Display font: Bodoni Moda to Geist

- The owner judged the Didone wrong for the brand after seeing it live; Claude produced a six-font comparison and the owner picked Geist (light at large display sizes, regular for prices, stats and card titles). Values tuned for Bodoni were re-checked rather than kept: display leading 0.96 to 1.02 and tracking -0.022em to -0.028em, and the footer wordmark's container-unit size went from 12.7cqw to 14.4cqw because Geist's capitals are narrower and the old size left the wordmark at 87% of the column. The RevealText mask padding (0.24em) and hidden offset (140%) still clear Geist's shorter descenders and ascenders, so they were kept.
