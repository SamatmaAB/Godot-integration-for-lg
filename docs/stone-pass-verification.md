# Operations, verification and troubleshooting

Use this runbook with the [player handbook](stone-pass-playbook.md), [framework reference](lg-framework.md) and [measured results](phase-3-results.md). The examples use PowerShell in the repository root. Run disruptive network tests in a dedicated test session. A display reload is usually recoverable, but a master page reload discards the current run.

## What has actually been verified

| Evidence | Coverage | Limit |
| --- | --- | --- |
| [Gameplay comparison](phase-3-results.md) | Phase 2 and Phase 3 screenshots, active simulation and counters | One laptop, short windows, changing CPU and GPU load |
| [Final five-display sample](phase-3/final.json) | Five 270 × 480 display windows, master and controller, first person, panel reload, victory and reconnection | Artificial jitter during the benchmark portion. Display 4 lagged |
| [Larger five-display sample](phase-3/rig-540.json) | 540 × 960 per panel, first-person rejoin and full campaign | Full page rejoin took about 16.66 s. This is not a test of five native 1080 × 1920 screens |
| [Standalone HD capture](phase-3/hd-courtyard.png) | High preset in one 1920 × 1080 window after checking supersampling | No five-screen throughput claim follows from a standalone reading |
| Manual three-window rehearsal | Three numbered Chrome app windows with a separate background master. Advancing play frames were observed and the player reported the game worked well | Qualitative local check, separate from the automated five-window controller test |
| Example validation | The sample frame, event and input passed the v1 functions. The Harbor example ran in a temporary Godot scene with the documented child nodes, a moving registered beacon and a status label | Standalone check of the teaching snippet. Orbit is the checked-in network example |

Outstanding checks include physical cluster calibration, long-run memory use, native-resolution multi-machine play, audio device alignment, browser variance beyond the recorded Chrome runs and sustained worst-panel frame pacing. No GPU synchronization or persistent save service is provided.

## Settings reference

| Setting | Default or accepted value | Where it applies |
| --- | --- | --- |
| GODOT_BIN | `godot` or executable path | Build and engine test scripts |
| CHROME_BIN | Executable path | Launcher has a Windows Chrome fallback. The browser harness defaults to chromium, so explicitly set this on Windows |
| PORT | 3000 for the launcher | The launcher passes a port argument. For direct hosting use `npm.cmd start -- 3100` to choose another port |
| PANEL_WIDTH | 320 in controller mode, floor of 1280 divided by count in keyboard mode | Requested Chrome window layout, not virtual world geometry |
| SCREENS | 3 on the direct host | Positive safe integer. Launcher argument overrides it and accepts 1–12. Browser test harness accepts 1, 3, 5 or 7 |
| SCREEN_WIDTH / SCREEN_HEIGHT | 1080 / 1920 | Positive safe integers describing a single equal-size panel |
| LG_ONLY | Set to 1 for relay-only hosting | Skips legacy simulations. Keyboard and standard local launcher set it automatically |
| LG_DELAY | 85 ms, range 0–500 | Common target presentation delay transmitted via identity. Can also be set per benchmark run with a count@delay argument |
| LG_MASTER_KEY / LG_CONTROLLER_KEY | Distinct generated UUIDs when omitted | Direct host prints private URLs for omitted keys. The launcher generates its own pair |
| GODOT_TEST_PORT | 43874 | Local automation server. Use an available port away from the active game |
| GODOT_TEST_OUTPUT | .local-godot/browser | Isolated test profile, captures and raw results. Use a fresh directory to avoid stale files |
| GODOT_TEST_GPU | hardware opts into hardware acceleration | Otherwise the test requests SwiftShader. Check the renderer printed by the harness |
| GODOT_TEST_VISIBLE | 1 to request visible test windows | Otherwise the test starts headless Chrome. Separate targets still have distinct window IDs |
| GODOT_TEST_VERBOSE | Nonempty to collect additional console entries | Browser diagnostics. Scrub private URLs before sharing output |
| GODOT_TEST_SCALE | 0.25 by default, also 0.5 or 1 | Display canvas and emulated display dimensions for LG tests |
| GODOT_QUALITY | low, balanced, high | Added to the LG test URLs. Normal play uses the browser setting or quality query |
| GODOT_CAMPAIGN | 1 to enable the additional campaign driver | Requires multiple displays because the test reloads an outer panel while keeping a centre observer |

### Query parameters

| Parameter | Meaning |
| --- | --- |
| role | standalone by default, master or display. The controller has a separate HTML entry |
| screen | Integer starting at 1. Omitting it selects the first tile. Each display needs a distinct position |
| screens | Optional client-side total count override. Keep consistent across the row |
| fit=window | Fit the window instead of preserving the physical panel aspect. Used by keyboard launcher |
| scale | Explicit startup pixel multiplier, one of 0.25, 0.5 or 1 |
| quality | low, balanced or high. Master defaults to low |
| debug | Enables reports. Check stats after actual frames arrive |
| example | Use Orbit. Include the same selector on all Godot network pages |
| background | Master-only simulation optimization in Stone Pass |
| keyboard | Hides display navigation. On a master it selects the optional keyboard desk |
| play | On a display, requests keyboard-seat authentication with the controller credential |
| #key | Private fragment after all query parameters. The transport stores and removes it. Never commit a live value |

## Reproducible checks

### Build and fast tests

~~~powershell
npm.cmd ci
npm.cmd run build:godot
npm.cmd test
npm.cmd run check-types
npm.cmd run test:engine
~~~

Set GODOT_BIN and install the matching template first. After a docs-only change that does not affect runtime, check links and code examples without rebuilding over an active user's export.

| Suite | Main assertions |
| --- | --- |
| [LG unit tests](../tests/lg.test.js) | Packet validity, time mapping, loss handling and limits |
| [Relay](../tests/lg-relay.test.js) | Ownership, publication, late join, recovery and master timeout |
| [Transport](../tests/lg-transport.test.js) | JavaScript transport behavior and reconnection paths |
| [Projection](../godot/tests/test_projection.gd) | Tile edges and camera math, including a 0.065 near distance |
| [Replication](../godot/tests/test_replication.gd) | Replica creation and deletion, camera interpolation, skeletal contact pose and replay, stale samples and transitions |
| [Campaign](../godot/tests/test_pass.gd) | Movement, pause, crate, obstacle routing, full route, shrine retry, block, parry, riposte, dodge, combo and view toggling |
| [Engine runner](../scripts/test-engine.mjs) | Runs the engine suites at fixed physics cadence, rejects script errors and opens the Orbit example |
| [Browser test](../scripts/test-lg.mjs) | Actual windows, controller touch and keyboard events, timing, seam, pause and recovery |
| [Campaign driver](../scripts/test-pass-flow.mjs) | Real controller actions, both camera modes, reload while guarding, Fury, captain rage and 500-renown victory |

The Phase 3 implementation passed 37 JavaScript tests in eight files, the TypeScript check, targeted lint and the engine suite. Counts are historical evidence, not requirements that prevent adding tests.

### Browser checks

Use a new directory for each run. Chrome hardware acceleration, the chosen preset and the target display count should match the comparison you intend to make.

~~~powershell
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:GODOT_TEST_GPU = 'hardware'
$env:GODOT_TEST_SCALE = '0.25'
$env:GODOT_QUALITY = 'low'
$env:GODOT_CAMPAIGN = '0'
$env:GODOT_TEST_OUTPUT = '.local-godot/smoke-three'
node scripts/test-godot-browser.mjs lg 3

$env:GODOT_CAMPAIGN = '1'
$env:GODOT_TEST_OUTPUT = '.local-godot/campaign-five'
node scripts/test-godot-browser.mjs lg 5

$env:GODOT_TEST_SCALE = '0.5'
$env:GODOT_TEST_OUTPUT = '.local-godot/campaign-five-large'
node scripts/test-godot-browser.mjs lg 5

$env:GODOT_TEST_OUTPUT = '.local-godot/standalone-hd'
node scripts/test-godot-browser.mjs pass-hd
~~~

For a short delay comparison use `node scripts/test-godot-browser.mjs lg "3@85,3@125"` with GODOT_CAMPAIGN set to 0. The per-delay final JSON names distinguish these runs. Screenshot filenames and sample.json may be reused. Use separate invocations with separate output directories if preserving every capture.

The browser harness opens separate Chrome targets, verifies the WebAssembly content type, and waits for the master and displays to reach the menu. The normal test uses a separate controller page and keyboard-hidden display navigation. It does not sign all displays into the focused keyboard seat. Exercise that layout manually as described below.

The benchmark begins after observing movement. It delays selected display frames and drops every thirteenth to exercise the buffer. It measures at least 4.5 seconds of wall time. If a pause interrupts a window, the driver records it and can resume and sample again, with at most four attempts. A completed sample does not erase earlier stalls. Inspect both the raw log and interrupted list. The driver can explicitly resume after other watchdog pauses as well.

The optional campaign driver reads a spectator's current frame, routes around the central barricade and sends keyboard events through the controller. It does not set player HP, teleport, force victory or bypass the simulation. It waits for an enemy attack, reloads a non-centre page, verifies a new page time origin, same session and epoch, newer tick, first-person camera, guard action and playing phase. It later verifies return to follow view, blessing, boss phase and victory. A controller-loss pause and network recovery tests follow.

### Read the evidence

| Output | Interpretation |
| --- | --- |
| lg-N-menu.png, lg-N-vista-I.png | Menu and per-panel views. I starts at 1. Compare identical content dimensions |
| lg-N-pov-I.png, lg-N-combat.png | First-person panels after recovery and the combat check after switching back |
| lg-N-captain.png, lg-N-victory.png | Centre view during the second boss phase and after completing the route |
| lg-N-game.png | Paused centre capture during the disconnection test |
| sample.json | Preliminary benchmark before campaign and recovery assertions finish |
| lg-N-DELAY.json | Completed run with recoveryPollMs and, when enabled, campaign data |
| hd-menu.png, hd-courtyard.png, hd-chain.png | Standalone HD browser captures. The test also checks actual backing resolution changes |

Check the process exit code and console errors as well as the files. A preliminary sample can exist even if later assertions failed. Keep real browser profiles, credentials and unsanitized output out of Git. The checked-in [comparison](phase-3-results.md) retains curated images and JSON without the ephemeral session identifier.

### Metrics dictionary

| Field | Unit and interpretation |
| --- | --- |
| samples | Master first, then the numbered displays. Do not treat the master as an extra panel |
| fps | Godot's current rate at the sampling endpoint. A single reading can capture a stall |
| animationFramesPerSecond | Browser requestAnimationFrame callbacks over the measured interval, available in the final instrumented sample. A callback is not proof of GPU presentation |
| hz | Change in simulation or presented tick divided by wall seconds. World ticks can advance more quickly than the display renders |
| snapshots, bytesPerSec | Frame receipts and JSON string length per second at the display. Excludes socket, HTTP and transport overhead |
| holds | Pulls without a right-hand sample during the window. Interpret with frame cadence, delay and network conditions |
| meanSkew, maxSkew | Spread between sampled display presentation timestamps in ms. Requests are asynchronous and this is not a hardware scan-out measurement |
| inputPollMs | Time from sending movement to the harness observing a changed position. Includes scheduling and polling |
| cpuCores | Aggregate Chrome CPU time divided by real time. Other work on the machine can affect it |
| actorsUs, codecUs, physicsMs | Actor update time and most recent codec sample in microseconds, physics time in milliseconds |
| draws, primitives, textures | Godot rendering counters. Textures is a byte count. Zero counters in a background master can be intentional |
| tick, epoch, session | Stream identity and progression. Check epoch before subtracting ticks |
| maxGap, interrupted | Longest observed master controls polling gap in ms and gaps associated with interrupted benchmark windows |
| campaign.recoveryMs | Full page reload to validated recovery during combat. Includes loading and startup |
| recoveryPollMs | Socket reconnect to observed newer tick on an already loaded page |

## Manual acceptance checklist

- [ ] Count the visible game windows. The hidden master and any controller are outside that count.
- [ ] Begin from an authorized panel. Check that the other windows show the same scene with distinct views and exactly one HUD.
- [ ] Hold D in one window, switch focus, release and move from another panel. Movement should follow the new owner without stuck keys.
- [ ] Press F once. Confirm the same camera change on the complete wall. Try W/S, strafe, Z/X, Q, guard, an attack and a direction-changing dodge.
- [ ] Pause near a seam. Check floor edges, tower outlines and the equipment crossing boundaries. Resume. Inconsistent window sizes are a common source of alignment errors.
- [ ] Reload an inactive outer panel while guarding from a different authorized panel. Keep the master running. Confirm it returns to the current scene and perspective. If the owner disconnected and the session paused, resume from an authorized panel.
- [ ] Clear both guards, choose a blessing, cross the shrine and test a defeat/retry in a dedicated run. Confirm a clean restart clears progress.
- [ ] Defeat the enraged captain and exit. Record the score and the slowest panel, not just the centre.
- [ ] Toggle G, V and M independently. Check audio from only one source. Verify that a local graphics change does not change the game state.
- [ ] Test master disconnection or process restart only in a disposable session. Confirm the difference between reconnecting a surviving page and a fresh campaign.

## Troubleshooting by symptom

| Symptom | Check first | Action |
| --- | --- | --- |
| Godot executable cannot run | GODOT_BIN points to a file and reports a version beginning with 4.7.2.stable | Correct the executable path and match the installed Web template to the same editor profile |
| Missing Web build or black loading page | Network status for aquarium.js, aquarium.wasm and aquarium.pck | Rebuild all generated assets together. Serve over HTTP with application/wasm. Do not mix old and new engine files |
| Unknown screen or invalid scale | Count, screen index and exact query values | Use one-based screen numbers and accepted scales. Put all query parameters before the key fragment |
| Three full games or repeated HUD | Window URLs and role | Use display URLs for the wall. A bare /lg/ starts a new standalone game |
| Only one window visible | Numbered Chrome app windows may overlap | Move them by the title number. Align equal-size inner canvases. The launcher placement is a request to the desktop |
| An outer panel shows only walls | Whether the centre action is advancing | Move or turn toward that region. A valid tile does not necessarily contain a character |
| Waiting for the master | Correct origin, active master page, clock and first valid frame | Keep the master awake. Recover its connection before touching the other pages. Verify all roles use the same host and namespace |
| Invalid key or seat occupied | Which master/controller is connected and whether keyboard panels still hold the seat | Use the matching private link. Free the intended seat before switching between phone and keyboard modes |
| Input does nothing | Is this a read-only display? Is the panel focused? Is the game paused? | Use a keyboard launch or the controller. Click the intended panel, release keys and resume if necessary |
| A controller button fails after mapping a new action | Matching HTML ID, key map, held lists and Godot action | Update both browser input paths and the local Godot binding. Confirm a one-shot action is not being resent as held |
| One window has mismatched framing | Browser zoom, OS scaling, fit mode and total screen count | Make layout and aspect identical. Do not move an individual camera to compensate |
| A model appears in a rest pose | Imported hierarchy, registered clip, cursor, action duration and animation path | Confirm the local scene has the expected library and the seek hook evaluates on the first sample |
| Low FPS, lag or repeated safety pauses | Per-panel counters, CPU load, held samples, network jitter and maxGap | Lower quality and pixel density across the row. Compare a local standalone run, then three and five panels. Preserve watchdog behavior while diagnosing |
| Sound absent or doubled | Browser gesture, mute setting, current audible windows | Enable M from one focused game panel and mute the others |
| Server port already occupied | Which session owns the port | Reuse the correct server or choose a separate port. Do not disrupt an unrelated host |

## Handoff after a change

Record the tested Git revision, Godot version, browser and renderer, panel count, mode, physical size and backing size, preset, presentation delay, test commands, interrupted windows and worst display. Include a centre view, all-panel panorama and a verified reload. State which steps were manual, automated or still unverified. Keep a previous known-good export available for deployment rollback outside the source tree. Switching builds or restarting the authority can end an in-memory campaign.
