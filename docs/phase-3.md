# The Last Crossing · Stone Pass

[Documentation map](README.md) · [Player handbook](stone-pass-playbook.md) · [Game internals](stone-pass-development.md) · [Framework](lg-framework.md) · [Verification](stone-pass-verification.md)

The campaign runs at `/lg/`. The [Phase 2 deployment guide](full-godot-web.md) still describes the relay, session keys and physical panel geometry. The older Aquarium and Crossing routes remain separate.

## Playing locally

From the repository root, set `GODOT_BIN` to Godot 4.7.2 with Web templates installed. Install the project dependencies with `npm ci`. Then run the following commands.

~~~powershell
npm.cmd run build:godot
npm.cmd run launch:lg -- 5 --keyboard
~~~

The keyboard launcher runs the Godot Web simulation in a background Chrome instance and opens five independent displays. It accepts the keyboard from the focused authenticated display. Click a panel to take control. Use Ctrl+C in the launcher terminal to end the session. Omit `--keyboard` for a visible master and a separate controller.

| Input | Action |
| --- | --- |
| Enter, Esc, R | Start or retry, pause, restart from the lookout |
| WASD or arrows, L | Move along and across the path, hold L to sprint |
| F | Switch between the original camera and a first-person view across all panels |
| W/S, A/D in first person | Move forward or backward and strafe left or right |
| Z/X, Q in first person | Turn left or right, turn around |
| J | Chain a horizontal cut, diagonal cut and guard-breaking chop. Hold to repeat or time successive presses. |
| K | Committed heavy attack. Breaks crates and penetrates the shield guard. |
| Shift | Face the attacker and guard. Catch a strike in the opening 180 ms to stagger the attacker. Follow with J or K within 1.15 seconds to spend the riposte. |
| Space | Evade in the current direction |
| E | Drink one flask to recover up to 45 health |
| 1 or 2 | After clearing the courtyard, choose Fury for 30% more damage or Grace for faster stamina recovery and cheaper dodges |
| G, V | Cycle local graphics quality and rendering resolution |
| M | Toggle music and effects on the focused panel |

Use the side lanes around the central barricade. The shrine restores health, stamina and one flask and saves your blessing for a retry. On the bridge, the captain enters a second phase at half health. A growing red ring signals an incoming attack. Dodge clear of the spin or time a parry. Continue through the eastern gate after the captain falls.

Audio starts muted in browsers. Enable sound on one display for the music and effects. Low uses the baked light texture and reduced distant detail. Balanced adds local point lights, detail props and floating embers. High adds directional shadows and retains more mesh detail. Use `?quality=low`, `balanced` or `high` on a game URL to select a preset at startup. Physical tiles have 25%, 50% and 100% backing resolutions. Fitted windows start at the device pixel ratio capped at 2 and can cycle from 50% through 200%. Rendering density and game simulation are independent. Match quality and density across the wall for a consistent image.

## How it works

- [Art and licensing](phase-3-assets.md) covers the sources, the animation subset, mesh import, shared atlases and offline receiver lighting.
- [Actor](../godot/pass/actor.gd) drives CharacterBody3D, NavigationAgent3D, line of sight, attack windows, the chain, enemy spacing and counterattacks. The master freezes actors, props and the game clock for impact frames while continuing to publish state.
- [Knight](../godot/pass/knight.gd) builds a manual AnimationTree over each rig's imported AnimationPlayer. The graph blends idle and stride, then blends the active combat clip against movement. Clip time is mapped to the authoritative windup, contact and recovery. The same time controls the weapon sweep and warning circle.
- The [SDK codec](../godot/addons/liquid_galaxy/replication.gd) supports optional `animation_sample()` and `seek_motion(clip, cursor)` hooks alongside ordinary AnimationPlayer replication. Continuous motion, blend and impact flash values interpolate. Snapshots carry new clips, resets, boss phase and action timing. Each display chooses equipment locally from the actor prefab. Short sound and particle cues are sequenced separately. A joining screen builds the current scene and poses without replaying the encounter. The hidden master skips skeleton posing and 3D drawing.
- The [fortress](../godot/pass/art/fortress.gd) groups repeated imported meshes into MultiMesh sections. Batches are culled per panel. [Layout](../godot/pass/art/layout.gd) and [terrain](../godot/pass/terrain.gd) share the original route, barricade, gate positions and navigation boundaries.

## Reproducing the checks

~~~powershell
npm.cmd test
npm.cmd run check-types
npm.cmd run test:engine
$env:GODOT_TEST_GPU = 'hardware'
$env:GODOT_TEST_SCALE = '0.25'
$env:GODOT_QUALITY = 'low'
$env:GODOT_CAMPAIGN = '1'
node scripts/test-godot-browser.mjs lg 5
node scripts/test-godot-browser.mjs pass-hd
~~~

The five-panel harness uses isolated Chrome windows. It injects timing jitter and drops every thirteenth display frame during the benchmark. Interrupted samples are reported separately. The optional campaign driver reads spectator snapshots and presses keys on the browser controller. It reloads an outer display during an enemy windup. The HD check runs a standalone browser view, changes the backing resolution, then captures gameplay at 1920 × 1080.
