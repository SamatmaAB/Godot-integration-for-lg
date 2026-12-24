# Phase 2 implementation and verification

[Deployment and integration](full-godot-web.md) · [Game](../godot/pass/game.gd) · [Addon](../godot/addons/liquid_galaxy/lg_manager.gd) · [Relay](../server/lg/relay.js) · [Web bridge](../public/lg/transport.js)

## What changed

The original game placed the RPG simulation in Node. Stone Pass runs one Godot scene in a browser, including CharacterBody3D movement, collision, stamina, damage, NPC navigation, timed combat, checkpoint recovery, spawning, world progression, camera and animation. A local editor run follows the same authority path. Displays build visual nodes from an explicit registry and sample the shared state stream. The operator view is separate from the tiled projection.

The browser host loads the Wasm export, fits the canvas, handles user gestures, transports JSON, synchronizes clocks, buffers snapshots and handles disconnects. The controller maps keys and touch to intent. The server manages hosting, sessions, rate limits and transport. The existing demos are isolated in [legacy.js](../server/legacy.js). With `LG_ONLY=1` the server skips those simulations entirely.

## Reproduction

Build first as described in the [guide](full-godot-web.md). Use the same shell for environment variables. Tests use transient local server processes and isolated Chrome profiles. The browser harness defaults to software rendering unless hardware is requested. Keep port 43874 free or set GODOT_TEST_PORT.

~~~powershell
npm.cmd test
npm.cmd run check-types
npm.cmd run test:engine
$env:CHROME_BIN='C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:GODOT_TEST_GPU='hardware'
$env:GODOT_TEST_SCALE='0.25'
npm.cmd run bench:lg -- '1@85,3@85,3@50,3@150,5@85'
$env:LG_ONLY='1'
npm.cmd run bench:lg -- 7
$env:LG_ONLY='0'
node scripts/test-godot-browser.mjs 3
$env:GODOT_TEST_SCALE='0.5'
node scripts/test-godot-browser.mjs crossing 1
~~~

Each benchmark argument is screen count followed by optional @delay in ms. Generated JSON, screenshots and browser profiles stay in the ignored `.local-godot/browser` directory. Use `?debug` or `&debug` to inspect `window.lg.metrics` and `window.lg.stats` for a live page. The harness intentionally disables Chrome's background throttling for repeatability. Visibility recovery is exercised separately by dispatching changes to the document's hidden flag.

## Test coverage

Godot 4.7.2 exported a single-threaded release successfully (39,514,754 byte Wasm and 1,575,860 byte PCK). All 37 Vitest cases passed, including [browser transport tests](../tests/lg-transport.test.js) for cue deduplication, reset, late input and time origins. Type checking and targeted ESLint on the changed modules passed. The engine runner passed both integration suites, the 16 projection tiles and the Orbit startup check.

The original Aquarium ran across three Chrome windows, including control updates, resizing and reconnect. Its p95 requestAnimationFrame interval was 33.4 ms. The original Crossing completed a one-window Web run at scale 0.5 including the shrine checkpoint, pause/resume and victory in 64.6 s.

### Visible windows

An additional non-headless Chrome run with LG_ONLY=1 verified five distinct browser window IDs for three panels, one master and one touch controller. Each panel had its own Wasm instance. The display FPS readings were 59, 55 and 55. Mean software spread was 14.4 ms with a 72.6 ms peak. The input check took 183 ms and the reconnect check took 194 ms. The harness closed its temporary windows on completion.

~~~powershell
$env:GODOT_TEST_VISIBLE='1'
$env:GODOT_TEST_SCALE='0.25'
$env:GODOT_TEST_GPU='hardware'
$env:LG_ONLY='1'
$env:GODOT_TEST_OUTPUT='.local-godot/visible'
npm.cmd run bench:lg -- 3
~~~

### What each suite covers

- [Headless gameplay](../godot/tests/test_pass.gd) uses fixed 60 Hz steps. It starts, sprints, pauses, breaks a crate, verifies an actual path around a barricade, restarts, fights through the route and reaches victory at 500 points. It then injects fatal damage and checks checkpoint retry, blocking, dodge immunity and shield reactions.
- [Headless replication](../godot/tests/test_replication.gd) round-trips JSON, reconciles seven entities, checks the camera midpoint, shortest rotation, animation cursor, rigid velocity metadata, lack of display collision bodies, removal, stale packets and scene changes. The minimal Orbit scene gets a headless smoke test.
- [Projection](../godot/tests/test_projection.gd) checks all 16 tiles for 1, 3, 5 and 7 screens, including actual Camera3D matrices. The browser benchmark separately checks that the projected player coordinate changes by one tile across paused adjoining views within 0.002 normalized tile units.
- [Protocol](../tests/lg.test.js) and [live socket tests](../tests/lg-relay.test.js) cover validation, timing, rate limits, wrong and duplicate credentials, attempted display publication, the controller seat, late join, suspension, release and session changes. The live test caught a first-frame drop when a status notification occupied the transport. The first full frame is now reliable.
- [Chrome tests](../scripts/test-lg.mjs) cover standalone keyboard start, a real Wasm master, emulated touch start on the controller, keyboard movement, a heavy attack reaching a display, independent delay and loss, controller disconnect pause, display reconnection, visibility suspension and recovery, master disconnect and session replacement. Full victory is tested headlessly. The distributed Web runs exercise a shorter sequence.

## Active gameplay measurements

One Windows laptop with Intel Iris Xe graphics, Chrome 159 in headless hardware mode (ANGLE D3D11), Node 24.22.1 and Godot 4.7.2 stable. Each display rendered 270 × 480 pixels, a quarter of the configured dimensions per axis. The operator and controller ran on the same computer. The master policy is 60 physics steps/s and one snapshot every two ticks. The 4.5 s windows sample the opening area after movement with three actors and four rigid crates. The harness drops every thirteenth incoming snapshot on each display and adds 0–46 ms of variable delivery delay. It checks that the authority is still playing at the end of the interval.

| Displays | Delay ms | FPS per display | Master ticks/s | Received snapshots/s per display | JSON kB/s per display | Input ms | Mean / peak spread ms | Rejoin ms | Chrome CPU cores |
|---|---:|---|---:|---|---|---:|---|---:|---:|
| 1 | 85 | 60 | 60.0 | 27.7 | 71.8 | 130 | — | 174 | 1.7 |
| 3 | 85 | 60 / 60 / 60 | 60.3 | 27.7–28.0 | 72.0–72.5 | 133 | 3.0 / 17.8 | 169 | 2.8 |
| 3 | 50 | 60 / 60 / 59 | 59.9 | 27.5–27.7 | 71.2–71.8 | 123 | 11.8 / 75.0 | 164 | 2.8 |
| 3 | 150 | 38 / 43 / 44 | 59.9 | 26.7–26.9 | 69.6–70.1 | 251 | 5.4 / 49.7 | 221 | 2.8 |
| 5 | 85 | 44 / 43 / 41 / 43 / 45 | 61.1 | 26.5–27.1 | 69.6–71.2 | 370 | 36.4 / 104.5 | 223 | 2.9 |
| 7 | 85 | 17 / 18 / 18 / 16 / 17 / 17 / 16 | 60.4 | 25.4–26.0 | 66.2–68.0 | 340 | 116.2 / 608.6 | 1162 | 3.2 |

The seven-display row is a separate run with LG_ONLY=1. It included the same injected loss and jitter and passed the recovery checks. Reciprocal display frame times were 55.6–62.5 ms. The master reported 13 FPS at the end of the interval even while its fixed-step simulation caught up. A previous seven-display attempt reached the attack, paused during a stall and timed out while waiting for the authority to resume. The harness now allows up to four explicit controller resume attempts after an observed pause. It still requires active simulation during the timed sample.

**Interpretation.** FPS is the engine reading at the end of each interval. Reciprocal frame times are about 16.7 ms at 60 FPS and 22.2–24.4 ms at 41–45 FPS. Tick rates use tick differences over a short host-side sampling interval. Sampling at different instants can yield a value slightly above 60. JSON rates are serialized frame lengths before protocol overhead. CPU is the sum of Chrome process CPU time divided by wall time. It excludes Node.

Input is one host stopwatch measurement from issuing a controller key through Chrome automation until a display animation-frame callback sees the player's reported X change by more than 0.02. This includes automation and polling overhead. It does not measure touch hardware or physical scanout. Rejoin is time to observe the presentation tick advancing again after explicit reconnection, sampled with a 150 ms polling interval. Spread is the difference between displayed software timestamps queried concurrently about every 100 ms. Query scheduling and rendering load affect it. The tests cannot establish physical synchronization.

At three displays, the 50 ms setting left no right-hand interpolation sample on 143–164 pulls per display, compared with 19–36 at 85 ms and 9–12 at 150 ms. The extra holds at 50 ms outweighed the small observed input improvement. The default remains configurable at 85 ms. The 150 ms run also had lower FPS. Single sequential samples are insufficient to attribute FPS changes to the delay itself. The sub-100 ms input target was missed. The worst spread at three displays slightly exceeded one 60 Hz frame even at the default delay.

At three displays and 85 ms the master reported 93 draws, 10,326 primitives, 7.3 MB texture memory, 6.3 ms physics processing, 0.9 ms actor stepping (including navigation and animation) and 0.9 ms snapshot construction and encoding. The three displays reported 50, 93 and 73 draws, 1.5–2.1 ms for decoding and applying state, and 12.5–13.8 MB of browser-reported JS heap. Those are individual readings. The JS heap excludes much of the Wasm and GPU footprint. Godot's static memory monitor returned zero in this Web export. Total resident memory and isolated navigation costs remain unmeasured.

## Limitations and next measurements

The benchmark initially sampled after a heavy attack and first-time effects. Long stalls tripped the master safety pause. Those paused measurements were discarded. The active interval now precedes the attack, and the harness explicitly checks the phase and resumes after an observed stall before testing disconnects. A later five-display trial observed a 1.21 s master polling gap during the post-sample interaction. The operator must keep the master visible and may need to resume after a stall. Profile first-use shader cost, per-view Wasm processing and GPU contention before tuning the watchdog.

The seven-display rerun recorded a 2.84 s master polling gap after the sample, followed by a successful controller resume. Do not use the single-laptop seven-window configuration for a live show without further tuning.

This is a single trusted master with one remote seat and one in-memory run. There is no ongoing synchronization across different content versions or automatic failover. The browser bridge and project-specific presentation factories are required. The physical Liquid Galaxy installation, full-resolution sustained throughput, real phone gestures, physical audio, WebGL loss on hardware, OS sleep, bezel geometry and angled panels remain unverified. Next run the harness on independent display machines, capture process memory and GPU timing, test longer combat sessions and measure input and seam timing with a high-speed camera.

## Change history

The feature branch is `feat/full-godot-web`, based on `56c43b5`. The changes remain separate from main.

| Commit | Scope |
|---|---|
| `e8a0956` | Playable Godot campaign and headless walkthrough |
| `814054b` | Relay, protocol, controller and browser transport |
| `3d355be` | Addon, visual replicas, recovery, example and shared projection |
| `1f222cf` | Legacy isolation, launcher, browser harness and additional tests |

The documentation commit adds this report, the integration guide and README entry points. No generated Web export, dependency tree, browser profile or access key is tracked.
