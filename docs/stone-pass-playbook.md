# The Last Crossing · Player and operator handbook

This guide covers the Phase 3 Stone Pass game at `/lg/`. Start with [the controls](#controls) if the game is already open. For implementation details see the [developer handoff](stone-pass-development.md). For test commands and incident diagnosis see the [operator checklist](stone-pass-verification.md).

![Three-dimensional courtyard from the browser build](phase-3/hd-courtyard.png)

## First minute

1. Look for **The Last Crossing** title across the windows. Only the middle display draws the title and HUD. A three-panel run shows a left view, a centre view and a right view into one world. The hidden master is an additional process.
2. In a keyboard launch, click any panel, then press **Enter** once. If the health bar is already visible and there is no menu, the game is running. **Esc** pauses. Press **Enter** to resume.
3. Press **F** during play. Look for the sword, shield and small central reticle. Walk forward with **W**. Turn slowly using **Z** or **X**. **Q** turns exactly halfway around. Press **F** again to restore the side-on follow camera. There is no mouse-look requirement.
4. Approach the first crate and strike with **K**. Move around the taller obstruction in the middle lane. Strike the fast guard with **J**. Save enough stamina for a dodge.
5. Press **M** in one browser window to enable sound. Press it in the same window again to mute it. Multiple active sound sources can produce an echo.
6. If control seems stuck, release all keys, click the intended panel and press the movement key again. Switching focus clears held movement. If the pause card appeared, resume first.

![The first-person shield and sword facing the armoured guard across five panels](phase-3/guard.png)

## Controls

| Key | What happens | Scope |
| --- | --- | --- |
| Enter or numpad Enter in the browser controller | Begin, resume, retry after death, or replay after victory | Shared run |
| Esc | Pause during play. Can also begin or resume from menu or pause | Shared run |
| R | Start over at the lookout, discarding the current shrine retry point | Shared run |
| F | Toggle first person and follow camera during play | Entire wall |
| WASD or arrows | Follow camera uses D to head east and W/S for depth. In first person W/S move forward/backward and A/D strafe | Shared run |
| Z / X | Hold to rotate left/right in first person | Entire wall |
| Q | Reverse facing in first person | Entire wall |
| L | Hold while moving to sprint | Shared run |
| J | Light attack. Hold to chain, or press again within the combination window | Shared run |
| K | Heavy chop. Useful against crates and frontal shields | Shared run |
| Shift | Hold to guard. Start guarding just before contact to parry | Shared run |
| Space | Dodge along the input direction or facing direction | Shared run |
| E | Use the flask when hurt. Restores up to 45 HP | Shared run |
| 1 / 2 | Select Fury or Grace after both guards fall | Shared run |
| G | Cycle Low, Balanced and High | Current browser window |
| V | Cycle the rendering resolution | Current browser window |
| M | Toggle music, wind and effects | Current browser window |

The last three keys are browser controls. In the Godot editor use the game controls. In the touch-controller arrangement the equivalents of combat, view, turn, movement and blessing controls are on the controller. Graphics and sound are managed at the display. A spectator URL without the keyboard seat cannot start the run by pressing Enter.

## Reading the HUD

- The diamond shows rank I in the courtyard and rank II beyond it. The long red bar and adjacent number show health out of 100. The shorter green bar shows stamina. E and the count show available flasks.
- The objective below the bars changes as the gates unlock. The chain label shows linked strikes. The **Riposte** prompt is short-lived. Strike when it appears.
- A red ring growing under an enemy shows the attack winding up. In first person the centre warning arc and Parry prompt also indicate an incoming windup. The cue does not guarantee the attacker is in front of you or in range.
- A damaged or engaged enemy may show an overhead health strip. The captain has an additional named boss bar. **Wrath** signals the second phase.
- The text and HUD are intentionally centred on one tile. The sword, shield, world and overlays attached to enemies can cross a seam. An outer display can legitimately show only scenery.

## Route, enemies and progression

| Milestone | What to do | Result |
| --- | --- | --- |
| Lookout | Begin and move east. The sword starts facing toward the first crate | The courtyard encounter starts |
| Courtyard | Break or push the small crates. Pass on either side of the large central obstacle. Defeat the scout and shield guard | 100 renown per guard. The first gate opens and the blessing becomes available |
| Blessing | Use 1 for Fury or 2 for Grace. The first accepted choice stays in effect for this run | Fury multiplies attack damage by 1.3. Grace shortens stamina recovery time and reduces dodge cost |
| Shrine | Cross the shrine after clearing the courtyard. You need no interaction key | Health and stamina refill, one flask is available, and a retry point is saved in memory |
| Bridge | Keep moving east. There is less space to sidestep here | The captain appears and the objective changes |
| Captain | Move out of the sweep or time a guard. At half health wait out the brief roar, then watch for a spin followed by a faster lunge | The captain awards 300 renown and the east gate opens |
| East gate | Keep walking through the opening after the boss falls | Victory at 500 renown. Press Enter to play again |

**Why a strike may fail.** The simulation checks the active attack window, direction, range and intervening geometry. A shield guard can turn aside frontal light hits. Try the third chained strike, a heavy attack or a flank. The captain resists interruption during committed swings. During a dodge and the captain's transition roar the target is immune.

**Managing stamina.** A normal dodge costs 18, Grace reduces it to 10. A light strike costs 10, a heavy costs 23. Guarding drains stamina and an absorbed impact spends another 9. Stop attacking and sprinting to recover. If holding Shift is no longer protecting you, check both facing and stamina.

**Parry timing.** Face the attacker and press Shift shortly before impact. The first 180 ms of a qualifying guard can stagger the attacker. You have 1.15 seconds to answer with J or K. Holding guard indefinitely does not restart that opening window. Network and display delay affect how early a telegraph appears to the player.

**Death, restart and persistence.** Enter after death retries at the shrine if it has been reached. Otherwise it returns to the lookout. R always starts a fresh run. A display reload can rejoin the ongoing run. Reloading the master creates a fresh game. Closing the host loses its session. The game has no disk-backed campaign save or cross-machine account.

## Starting from a fresh checkout

The commands below run in PowerShell from the directory containing [package.json](../package.json). On macOS and Linux use `npm` and set the equivalent environment variables in the host shell. Use a recent Node 22 installation meeting the repository's 22.15+ baseline, Chrome or Chromium with WebGL 2, and Godot 4.7.2 stable with the matching Web release export template on the build machine.

~~~powershell
node --version
npm.cmd --version
$env:GODOT_BIN = 'C:\path\to\Godot_v4.7.2-stable_win64.exe'
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm.cmd ci
npm.cmd run build:godot
npm.cmd run test:engine
~~~

Replace the example paths with actual files. If Godot is on PATH the build can use `godot`. The standalone HTML, JavaScript, WebAssembly and game data appear under `public/godot/build/`. The historical export stem is `aquarium`. These files are generated locally and excluded from Git. Only the development/build machine needs Godot. A source checkout alone cannot serve a playable Godot game until the export exists.

The `Web` preset uses the Compatibility renderer, single-threaded WebAssembly and no native extensions. Install the matching export templates through the editor in the same user profile that runs the build. A version conflict or missing `web_nothreads_release.zip` must be fixed in that profile. A previous developer's ignored tooling directory is optional.

## Choose a launch mode

Run one example at a time on a given port. Stop the previous host before switching launch modes. An existing host can continue serving clients while a different port is used for a separate test.

### Three or five windows with a hidden master

~~~powershell
npm.cmd run launch:lg -- 3 --keyboard
~~~

For five windows use the following command instead.

~~~powershell
npm.cmd run launch:lg -- 5 --keyboard
~~~

The launcher starts Express, a headless Chrome master using its own temporary profile, and the requested number of Chrome app windows. It sets the screen count and relay-only mode itself. No separate controller window is expected. The master simulates the campaign but skips 3D drawing and skeleton posing. Keep the launcher alive. Its process owns the game server and the background master.

1. Wait until every panel has the game title and its own number. During startup a generic Godot title can appear.
2. Arrange 1 at the left edge, 2 to its right and so on. Chrome can reuse positions and stack windows. Use each title's number. Do not assume window creation order matches their order in the taskbar.
3. Give all panels equal content dimensions, browser zoom and OS scaling. Avoid maximising just one. The keyboard launcher fits the window content, so one panel at a different shape changes its projection.
4. If the requested spacing is unsuitable, set `$env:PANEL_WIDTH` before the next launch. The default keyboard layout divides 1280 logical pixels by the count and accounts for window borders. A usable width of 1280 gives approximately 426 per panel for three, or 256 for five. The requested outer height is 668 logical pixels. Window managers may override these hints.
5. Use Ctrl+C in the launching terminal to stop a foreground launcher. Close its leftover display windows. If a desktop tool started a hidden launcher, stop that particular session through the tool that launched it. Closing only the display windows can leave its server active. Broadly killing Chrome or Node would also end unrelated work.

### Single-window practice

~~~powershell
npm.cmd start -- 3000
~~~

Open [standalone Stone Pass](http://localhost:3000/lg/). This runs its own local campaign without a controller or a network master. Opening several standalone pages creates several independent runs. That is the first thing to check if each window shows a full duplicate HUD. For editor play, open [project.godot](../godot/project.godot) and press F5.

### Separate touch controller and visible master

~~~powershell
npm.cmd run launch:lg -- 3
~~~

This opens a visible master, a controller and three read-only displays. The master view is outside the panorama. Keep that browser active and visible. To transfer the controller to a phone, close the local controller, use the private controller link with the machine's reachable hostname instead of localhost, and keep the key fragment intact. A keyboard-panel session occupies the same control seat as a phone controller. Choose one arrangement for a given run.

### A physical row of displays

On the server, set the actual per-panel dimensions and count. These are example portrait settings.

~~~powershell
$env:LG_ONLY = '1'
$env:SCREENS = '5'
$env:SCREEN_WIDTH = '1080'
$env:SCREEN_HEIGHT = '1920'
$env:LG_DELAY = '85'
npm.cmd start -- 3000
~~~

Use the two private links printed by the host for the master and controller. Use a reachable host on every device. The display paths below are relative to the same origin.

| Position | Three screens | Five screens |
| --- | --- | --- |
| Far left | — | `/lg/?role=display&screen=1` |
| Left | `/lg/?role=display&screen=1` | `/lg/?role=display&screen=2` |
| Centre | `/lg/?role=display&screen=2` | `/lg/?role=display&screen=3` |
| Right | `/lg/?role=display&screen=3` | `/lg/?role=display&screen=4` |
| Far right | — | `/lg/?role=display&screen=5` |

Use identical fullscreen settings and one audio source. These camera tiles assume equal, flat, coplanar displays without bezel correction. A curved wall or differently oriented projectors require additional calibration. The measured tests were separate Chrome windows on one machine. Verify an installation on its actual hardware.

## Graphics and resolution

| Choice | What changes | What stays fixed |
| --- | --- | --- |
| Low | Hides secondary detail, local lights and airborne embers. Increases mesh LOD threshold | The route, baked floor lighting, enemies and rules |
| Balanced | Enables detail and local lighting with intermediate mesh LOD | The simulation and panel assignment |
| High | Enables directional shadows and retains more mesh detail | Combat timing and campaign rules |
| Resolution | Changes the number of backing pixels for the current canvas | Panel index, world state and display count |

For fixed 1080 × 1920 panels, 25% is 270 × 480, 50% is 540 × 960 and 100% is 1080 × 1920. Doubling a linear resolution means four times as many pixels. Fitted windows instead use the content dimensions and support 50%, 100%, 150% and 200% via V. Without an explicit scale they start at device pixel ratio capped at 2. The `scale` URL accepts only 0.25, 0.5 and 1. The supersampling values are available via the fitted-window control.

A quality selection persists in browser local storage for that origin. An explicit `quality=low`, `quality=balanced` or `quality=high` query selects startup quality. Existing windows do not all switch when one is changed. Set each panel consistently. Browser audio and the current resolution selection start from their startup values after a full reload.

For a single laptop, start at Low and keep all panels small enough to fit. Check the slowest window through a complete encounter before raising resolution. See [actual performance and reload measurements](phase-3-results.md) for what was tested and the observed stalls.
