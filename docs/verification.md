# Verification and troubleshooting

## Desktop readiness

The managed launcher asks Windows to align the panel frames before Godot begins rendering. It allows 120 seconds for titles and dimensions to appear. A window title alone does not prove that the first game frame has arrived. The browser tests wait for metrics from each display, with up to 90 seconds for a single script evaluation on a cold GPU and a 120-second startup check per display. Errors name the affected view and pending operation. These waits do not alter the server’s master timeout, input expiry or delivery of snapshots.

## Test from an isolated checkout

Run commands from the package root. Use [the installation steps](quickstart.md). Keep interactive hosts and automation on different ports. The browser harness starts and stops its own relay and Chrome profile. No running game is required. The default test port is 43874. Set GODOT_TEST_PORT to change it.

~~~powershell
npm.cmd ci
npm.cmd run build:godot
npm.cmd test
npm.cmd run check-types
npm.cmd run lint
npm.cmd run test:engine
$env:GODOT_TEST_GPU = 'hardware'
$env:GODOT_TEST_SCALE = '0.25'
npm.cmd run test:browser -- 5
~~~

Run browser suites sequentially. Each five-display test starts at least six WebAssembly instances. Software rendering is the default when GODOT_TEST_GPU is unset. Check the renderer the harness prints. Use CHROME_BIN to select an installed browser. Start with one display if resources are limited.

| Layer | What to look for | What it leaves untested |
| --- | --- | --- |
| npm test | Clock mapping, buffers, transport, protocol validation, relay and geometry checks | Rendering and asset import |
| test:engine | Sixteen projected tiles across 1, 3, 5 and 7 screens, two near planes, midpoint sampling, entity removal, epoch changes, new sessions and Orbit startup | Chrome throttling and focus |
| test:browser | A moving prism, outer-panel reversal, focus transfer, shared pause, outer reload into the same session and resume from the reloaded window | Long sessions, audio and sustained high resolution |
| Manual run | Correct border alignment on adjacent panels and absence of stuck inputs | Numerical latency guarantees |

A successful run writes orbit-N.png under .local-godot/browser unless GODOT_TEST_OUTPUT overrides it. Do not commit profiles or raw URLs. The browser test uses Chrome's debugging protocol on a temporary profile and a private local test host.

## Window geometry regression

The Orbit browser test gives the displays different widths (390, 398, 450, 368 and 306 CSS pixels) and a different fourth height. It checks that the canvas still fits one common panel shape, tests focus transfer and reloads a paused view. The engine suite checks each left and right edge against the original world bounds in both camera modes, including unequal backing buffers. A stationary prop may straddle a join. It must never repeat on both sides of it.

For a manual Windows check, start five keyboard windows, verify their top edges and bottoms line up and switch focus between the outermost panels. The Windows helper targets only the launcher’s private browser process. A missing helper or unsupported window manager may leave frames visible. Use --windowed to opt out and align the framed windows manually. A manually resized window may show bars, but it must not gain any of the neighbouring field of view.

## Rehearse a consumer update

Generate a new project into an absent folder, run npm run sdk:check there, then run the installer from the same SDK revision against the new directory. The lock should be unchanged. Change a game-owned file such as application.js and confirm the installer keeps it. In a throwaway copy edit a locked file and verify both commands reject it. Keep intended application customization out of the shared runtime.

## What to inspect in a display

Append &debug before any URL fragment. In the display console inspect window.lg.stats and window.lg.metrics. The first shows the sampled session, epoch, tick, frame count and buffer statistics. Orbit reports the actual replica x, direction and pause state. A paused simulation still sends snapshots. A reloaded tab starts its own counters, while the master's tick continues.

| Symptom | Check | Remedy |
| --- | --- | --- |
| Editor version rejected | GODOT_BIN --headless --version | Select 4.7.2 stable and use the same profile for the template |
| Import works but export fails | Web release template and write permissions | Install matching templates, then rebuild from the package root |
| Loading notice never clears | Browser Network panel for game.js, game.pck and game.wasm | Serve over HTTP, check MIME type application/wasm and reload after rebuilding all files |
| Display waits for state | Live master, host, correct port, fragment and tab visibility | Open the printed master link, keep it visible or use the launcher |
| No keyboard input | Focus, role and seat | Use a keyboard launch, click a panel, release keys and try Enter. A plain display is read-only |
| Wrong screen or seam | Numbering, sizes, lens and projection | Start at 1, use identical aspect ratios, call set_clip_near for close cameras |
| Choppy motion | Renderer, number of processes, frame gaps | Lower scale, try hardware rendering, test one suite at a time |
| Editor reports missing classes | Project path and import cache | Open godot/project.godot, run npm run import:godot and check add-on files |
| SDK lock mismatch | git diff and SDK revision | Resolve local changes on a branch before updating. Never simply regenerate a checksum to hide a mismatch |

For the original campaign timing data see [the game measurements](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/docs/phase-3-results.md). The Orbit verification is a functional test. It does not establish performance for another game.
