# From a clean clone to five displays

## 1. Install on the development computer

Use Git, Node.js 22.15+ or 24 with npm, the standard Godot 4.7.2 stable editor and matching export templates. Install the templates in the editor under Editor → Manage Export Templates. The export uses the Compatibility renderer, WebGL 2 and single-threaded WebAssembly. Look for web_nothreads_release.zip in the installed 4.7.2.stable template directory. Use Chrome or Chromium with WebGL 2. Other machines displaying a hosted export only need browsers.

PowerShell example, with paths to replace. Use the actual editor executable, including the file name. Do not point to a directory or ZIP.

~~~powershell
$env:GODOT_BIN = 'C:\Tools\Godot\Godot_v4.7.2-stable_win64.exe'
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $env:GODOT_BIN --headless --version
node --version
npm.cmd --version
~~~

On Linux, for example, set `export GODOT_BIN=/usr/local/bin/godot` and `export CHROME_BIN=/usr/bin/chromium`. On macOS set these variables to the executable inside each application bundle. In the examples replace npm.cmd with npm. The desktop launcher uses Chromium window flags. Window managers may ignore requested placement.

## 2. Build and inspect one window

~~~sh
git clone https://github.com/SamatmaAB/Godot-integration-for-lg.git
cd Godot-integration-for-lg
npm ci
npm run build:godot
npm start -- 3100
~~~

In a generated project start at npm ci inside the project. The build checks the editor version, imports the project and exports game.js, game.wasm and game.pck to public/godot/build. Open [the shell](http://localhost:3100/lg/) over HTTP. Expect a rotating green prism to travel through the view. The prism sometimes travels off screen. Press Enter to change its direction. Escape toggles pause. Stop the server with Ctrl+C. Opening exported HTML from disk bypasses the launcher and relay.

## 3. Exercise tiled rendering

~~~sh
npm run launch:lg -- 3 --keyboard
~~~

On Windows, keyboard mode uses the primary work area and a separate Chrome profile. It measures the app windows and crops out their frames. With a 1920 × 1008 work area, five tiles are 384 × 1008 each. Use Alt+F4 to close a focused panel. To retain conventional title bars, append --windowed after --keyboard. Windows then aligns the visible frames once, ignoring the invisible resize handles. You can drag and resize each view independently. Standard borders remain visible. Substantial changes to one window’s shape will add padding to preserve its camera slice. Other platforms use standard windows.

For three or more managed Windows views, the launcher requests 75% render resolution. Five or more also use Low. This reduces the pixel count by about 44% without shrinking the windows. Focus a view and use V to cycle its resolution or G for graphics quality. This preset leaves direct browser URLs and smaller sessions unchanged.

Managed Windows keyboard launches use 55 ms of buffering over localhost. Set LG_DELAY to override it, for example to 85 if frames arrive late. The server default for other launches remains 85 ms.

The launcher starts a server, a separate headless Chrome master and three visible views. Keep all views at equal aspect ratios. Click one and press Enter. Click another and pause with Escape. Reload one view. Its motion should remain paused until you resume. A blank far panel can be correct when the prism is outside its slice. Stop the run, close the test windows, then try five.

~~~sh
npm run launch:lg -- 5 --keyboard
~~~

For touch controls omit --keyboard. Keep the visible master running and use the controller buttons. For the launcher use PORT to select a free port and PANEL_WIDTH to cap the tile width in pixels. Stop with Ctrl+C. Do not replace a host someone is using.

## 4. Configure an explicit host

~~~powershell
$env:SCREENS = '5'
$env:SCREEN_WIDTH = '1080'
$env:SCREEN_HEIGHT = '1920'
$env:LG_DELAY = '85'
npm.cmd start -- 3100
~~~

1. The terminal prints two **private** URLs when keys are auto-generated. Open the master URL once and keep the tab visible. The fragment carries its key. A new tab without that fragment has no authority.
2. Open the controller URL on the device that owns input. Use a reachable host name instead of localhost on remote devices. Keep controller and master keys distinct and out of logs, screenshots and issue reports.
3. Open one display URL per panel, numbered left to right starting at 1. For example, use `http://localhost:3100/lg/?role=display&screen=1&debug` through screen=5. Preserve the same host and port. Display URLs require no master key.
4. The server computes world width from count times width. All panels share a height. Use equal-sized panels and one horizontal row. Use scale=0.25 or 0.5 to lower GPU load without changing projection. Do not mix window shapes.
5. On a trusted network, verify WebSocket connectivity and static assets. The demo host serves HTTP and has open display access. Keep it off the public internet. Treat development logs as private.

## 5. Make a game

Use [the starter command](distribution.md) in the SDK clone. Replace the Orbit scene with your own persistent camera, manager, object factories and local art. Follow [the Harbor walkthrough](lg-integration.md). Rebuild after changing Godot files. For a browser-only edit reload the page. Restart the server for Node code or environment changes.
