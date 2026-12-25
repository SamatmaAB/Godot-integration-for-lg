# Stone Pass and the Liquid Galaxy addon

For a complete reference see [the framework and manager API](lg-framework.md), [protocol v1](lg-protocol.md), [new game tutorial](lg-integration.md), [the Phase 3 game implementation](stone-pass-development.md) and [operations runbook](stone-pass-verification.md).

## Authority boundary

The [original Aquarium](../godot/aquarium.gd) and [original Crossing](last-crossing.md) consume snapshots from Node simulations. The new route lets developers keep movement, collision, AI and game rules in their Godot project. This removes the need to translate these systems into JavaScript or maintain a second combat implementation.

~~~mermaid
flowchart LR
  K[Keyboard] --> G
  C[Phone or browser controller] -->|intent| R[Express and Socket.IO /lg]
  R -->|seat 1| G[Godot Web master]
  G -->|full state and separate cues| R
  R --> D1[Godot Web tile 1]
  R --> D2[Godot Web tile 2]
  R --> DN[Godot Web tile N]
  R <-->|monotonic probes| D2
~~~

The [relay](../server/lg/relay.js) has one in-memory session per server. Only the authenticated master socket has publication listeners. One authenticated controller can hold the input seat, or authorized keyboard panels can share it. Multiple read-only displays can join at any time. Node also serves the static files, dynamic rig geometry and the legacy namespaces. The legacy simulations remain isolated from Stone Pass. A display cannot promote itself by adding a field to a packet.

| Mode | Entry | Runs |
|---|---|---|
| Standalone | F5, `/lg/` or the generated `aquarium.html` | Local game with keyboard, no Socket.IO dependency |
| Master | `/lg/?role=master#key=…` | Authoritative game, local keyboard, remote intent and operator camera |
| Display | `/lg/?role=display&screen=2` | Static environment, camera tile, visual replicas, HUD and timed effects |
| Controller | `/lg/controller.html#key=…` | Touch joystick, action buttons and keyboard |
| Keyboard panel | `/lg/?role=display&screen=1&keyboard&play#key=…` | Visual replica with the controller credential and focused keyboard input |

For local keyboard play, `npm run launch:lg -- 5 --keyboard` starts a separate headless Chrome master. Stone Pass skips 3D drawing and skeletal posing on this background instance. Five visible panels share one authorized input seat. Only the focused window sends keyboard heartbeats. Losing focus releases keys, and a late release from the previous window cannot cancel new movement. Regular displays remain read-only. The separate phone controller is unavailable while the keyboard panels hold its seat. The visible operator instructions below apply to the standard launch mode.

[Boot](../godot/boot.gd) selects the Web page's requested scene from a local list. The original `/godot/` and `/crossing/` pages still request their own scenes. All routes share one pinned export. The file name `aquarium` is retained for existing launch scripts.

## Build and deploy

1. Install Node 22.15+ and the project-pinned Godot 4.7.2 stable editor with its matching export templates on a development machine. The supplied preset needs `web_nothreads_release.zip`. Set `GODOT_BIN` to the editor path, or put `godot` on PATH. Use the actual editor executable on Windows.
2. Run `npm ci`, `npm run build:godot`, then `npm run test:engine`. The build checks the editor version and fails on script errors. Build again after Godot changes. The export uses Compatibility, single-threaded Wasm and no native extensions. Generated files remain ignored.
3. For backend-free play serve the files under `public/godot/build` via HTTP with WebAssembly MIME type `application/wasm`. Open `aquarium.html`. The custom shell at `/lg/` can also run from a static copy of `public`. Direct file URLs do not provide a suitable Web origin.
4. For a rig, copy the built public directory, server and npm manifests to the host. Install runtime dependencies with `npm ci --omit=dev`. Set the variables below and run `npm start -- 3000`. Keep static assets and Socket.IO (including WebSocket upgrades) on the same HTTPS origin for LAN clients. Use a trusted network or an access-controlled reverse proxy. The legacy routes and display stream are open to clients that can reach the server.
5. Keep a separate master browser visible and awake on a reliable machine. Open one display URL per panel in ascending order. Click Fullscreen on each. Use identical zoom and orientation. Use only one audio-enabled view to avoid echoes. The first click on Sound off enables future cues. The master is an operator monitor with immediate feedback. Do not use its canvas as a panel.
6. Open the private controller URL on a phone, substituting the host address. Start or resume with Enter or the Start button. The [README](../README.md) lists gameplay controls. Keep the master visible even while playing from a phone. Acquire a fresh link if random keys change after restarting the host.

| Variable | Default | Meaning |
|---|---|---|
| SCREENS | 3 | Equal horizontal panels, numbered from one |
| SCREEN_WIDTH, SCREEN_HEIGHT | 1080, 1920 | Per-panel dimensions |
| LG_DELAY | 85 | Common presentation delay in ms, range 0–500 |
| LG_ONLY | 0 | Set to 1 to skip both legacy simulations and redirect the root to Stone Pass |
| LG_MASTER_KEY, LG_CONTROLLER_KEY | Two independent random UUIDs | Use distinct long, private, URL-safe values for provisioned installations |
| CHROME_BIN | Platform dependent | Chrome path for launcher and tests |

When credentials are omitted the host prints temporary private links. Protect that output. With configured keys, construct the URLs above yourself. The browser removes the key fragment from the address bar after storing it in per-tab session storage. A refresh can reclaim a free seat. An occupied or invalid seat retries every 2.5 seconds. A new master connection creates a new session.

For laptop rehearsals `npm run launch:lg -- 3` starts its own server on PORT (default 3000), opens separate Chrome app windows for the master, controller and panels and prints a controller link. Close the local controller to free its seat before using a phone. Move windows as needed. The launcher requests 320-pixel-wide display windows by default, adjustable via PANEL_WIDTH. For manual launches use the same `scale=0.25`, `scale=0.5` or `scale=1` on every display. This changes pixel cost without changing the world. The default fits the configured panel. Use `fit=window` on every tile only when all windows have matching aspect ratios.

## Simulation and presentation

~~~mermaid
sequenceDiagram
  participant P as Controller
  participant R as Relay
  participant M as Master
  participant D as Display
  P->>R: timestamped intent and sequence
  R->>M: authorized input
  M->>M: step Godot physics, AI and game
  M->>R: full snapshot every two ticks
  M->>R: ordered cues for that snapshot
  R->>D: latest state, then live packets
  D->>D: bracket target, reconcile, seek, draw
~~~

[Game](../godot/pass/game.gd) owns the lookout, courtyard, bridge and ending phases, checkpoint, score and gate collisions. The run uses one continuous fortress. A fresh world subtree is created on restart. The shrine saves a retry point in memory. Death after the shrine restores health and skips the courtyard. R always starts over.

[Actors](../godot/pass/actor.gd) use CharacterBody3D and move_and_slide, acceleration, direction, sprint, cooldowns, stamina, guard, dodge immunity, attack windup and reactions. The torso hurt areas and forward hit areas overlap on separate layers. Ray casts test for intervening level geometry. The scout closes quickly, the shield blocks frontal light attacks and the captain resists interruption and shortens windup at low health. The [state timer](../godot/pass/state.gd) supports idle, patrol, pursuit, block, strike, retreat, hurt and death. A small explicit state machine was sufficient. Beehave's compatibility with this exact engine and export has not been verified, so there is no third-party behavior dependency.

[Terrain](../godot/pass/terrain.gd) creates static walls and gates, a NavigationRegion3D with explicit convex polygons around the central obstacle and clearance for the capsules, and collision shapes. Agents refresh their target every 180 ms. Movable crates use rigid-body collisions and impulses. A heavy strike destroys them. Dynamic crates are outside the static navigation mesh calculation and can temporarily obstruct actors.

[Knight](../godot/pass/knight.gd) instantiates imported skinned models, equips bone sockets and blends imported AnimationPlayer clips through a manually sampled AnimationTree. The display samples the published action, cursor, movement parameters and reaction state. First-person equipment uses the same action clock. Death poses remain visible before despawning. The replica never instantiates the authority's AI, navigation, hit areas or rigid bodies. Sparks use a pooled MultiMesh and authoritative game time.

## Integrating another game

Start with [Orbit](../godot/example/orbit.gd) and [its scene](../godot/example/orbit.tscn). Run the scene in Godot, or append `&example` before the fragment in **both** master and display URLs. Use `/lg/?example` for local Web play. The example rotates a prism using the same bridge without the RPG.

1. Copy `godot/addons/liquid_galaxy` into the new project and enable Liquid Galaxy in Project Settings → Plugins. Add LGManager to a persistent root. Its Inspector exposes scene IDs and ticks per snapshot. The runtime works with the script attached directly too.
2. Keep static art separate from authority nodes. Instantiate gameplay only when role is standalone or master. Start the manager before testing its role. Register a Camera3D and a persistent parent for presentation nodes. Use the same world coordinates and fixed vertical field of view on all tiles.
3. Register local factories and a scalar property allowlist on every peer. Register stable, unique instance IDs on the authority. The factory returns an unattached, presentation-only Node3D. Avoid gameplay scripts, independently advancing animation clocks and collision nodes on replicas.
4. Call publish after each authoritative physics tick. Connect transition, presented and event_received on displays. The transition signal precedes creation of new replicas. Use it to swap locally preloaded scenery under a persistent root. Never load a resource path supplied by a packet.
5. Use the included Express host and `public/lg` shell or adapt them for the new export file name. The addon needs the browser's `window.lg` API for network roles. Retain [transport.js](../public/lg/transport.js), the [timeline](../public/common/snapshot-timeline.js), the rig reader and Web shell. Change the controller's action mapping to match the game. Build a single-threaded Compatibility Web export. Launch all participants with matching content and validate the intended rig.

~~~gdscript
func _ready() -> void:
    $LG.scenes.assign(["harbor"])
    $LG.register_camera($Camera, self)
    $LG.register_prefab("boat", make_boat_view, ["sail", "trim"], ["trim"], "Animation")
    if $LG.role == "display":
        set_physics_process(false)
        return
    $LG.begin_scene("harbor")
    var boat = spawn_simulated_boat()
    $LG.register_entity("boat_1", "boat", boat.view, boat, boat.view.player)

func _physics_process(dt: float) -> void:
    if $LG.role == "master":
        var intent = $LG.controls()
        if intent.pause:
            pause_my_game()
        if intent.frozen:
            return
        consume_intent(intent)
    step_my_game(dt)
    $LG.publish({"day": day})
~~~

The example above assumes game-defined boat factories, a local field schema and animation library. The manager handles transform packing, velocity capture, removal on tree exit and reconciliation. Use `send_event("splash", {"x": x})` for a transient cue. Use a snapshot property for anything a late joiner must see. The manager never serializes arbitrary nodes, resources, arbitrary object graphs or the physics solver. Custom blend graphs, particles, camera lens changes, input rules, save data and level loading still require an integration decision.

## Wire format and timing

[Protocol checks](../server/lg/protocol.js) validate version 1 JSON on the `/lg` namespace. Frame and event are separate Socket.IO messages. A sample full frame follows.

~~~json
{
  "v": 1, "session": "example", "epoch": 2, "scene": "orbit",
  "tick": 32, "time": 4061.5, "props": {},
  "camera": [0,0,6,0,0,0,1,1,1,1],
  "entities": [
    {"id":"moon","prefab":"gem","pose":[1,0,0,0,0,0,1,1,1,1],"props":{}}
  ]
}
~~~

- Poses use global XYZ, quaternion XYZW and positive scale XYZ. Optional linear and angular velocity triples are exposed as replica metadata. They never drive an independent simulation. Optional clip and cursor identify a locally known animation and elapsed seconds. Playback is manually sought. Numeric allowlisted continuous fields interpolate. Other fields and clip changes step at the left snapshot. Loop wraps hold until the next sample. Shear, negative scale and arbitrary AnimationTree serialization are unsupported.
- IDs and clip names use 1–48 letters, digits, underscores or hyphens excluding Object prototype keys. Frames have at most 256 distinct entities. Properties contain at most 32 explicit boolean, finite numeric or short string fields. Match the same schema on all peers. The authenticated master is trusted for game semantics. Use new IDs for new objects within an epoch. A missing ID despawns the replica, a new ID invokes its registered factory.
- A new session is assigned by the relay. begin_scene advances the epoch and resets the tick. A scene change within an epoch, an old tick, a duplicate ID or a non-increasing time is rejected. Displays clear replicas at epoch or session changes. A reliable initial state and subsequent complete snapshots make late join and loss recovery independent of earlier deltas. The relay retains one latest state. Routine updates use volatile fan-out.
- Events carry v, session, epoch, tick, seq, kind and scalar props. They reference the most recently published frame. The relay requires increasing sequence numbers. The display queues up to 128 cues, delivers each at its presentation tick and drops cues 24 or more ticks late. Historical events are not replayed on reconnect.
- Controller packets contain session, increasing seq, mapped time, two normalized axis components, held actions and one-shot press actions. A controller sends at 25 Hz and on changes. The relay permits 45 packets/s with a bounded burst, at most 12 actions per list, and a 350 ms timestamp tolerance. The master expires held inputs after 300 ms and pauses on controller disconnect. The slot is currently fixed at seat 1.
- Every browser probes server performance.now() every 750 ms. The lowest RTT among 12 samples estimates the server-minus-local midpoint offset. Corrections slew by up to 10 percent of elapsed time. The master stamps publication using this mapping. It does not assume a shared performance origin. The relay rejects timestamps more than 600 ms from receipt. Simulation ticks remain separate from the mapped publication time.
- Displays retain 48 sorted frames and target estimated server time minus LG_DELAY. The target cannot move backwards. [Replication](../godot/addons/liquid_galaxy/replication.gd) interpolates translation, rotation and scale for the camera and entities. Gaps over 350 ms and missing right samples hold the last pose. No speculative physics runs.
- Hidden master pages suspend publication. Disconnection, a master polling gap above 650 ms or a 1.2 s missing-frame watchdog trigger recovery. Displays hold state and show a warning. A returning master publishes its paused world, and the player resumes explicitly. Refreshing the master destroys that in-memory world. A disconnected display re-estimates the clock and receives full snapshots. Context restoration reloads the affected browser. No election or persistent checkpoint service is implemented.

## Projection, art and audio

[Projection](../godot/addons/liquid_galaxy/projection.gd) is the original off-axis camera math, shared through the legacy rig_camera entry point. For near distance 1 and vertical FOV 75°, half-height is tan(37.5°). The panel width at that distance is twice the half-height times panel aspect. Tile i starts at (i − 1 − N/2) times this width. Adjacent tiles share a boundary and Camera3D.set_frustum receives the tile height and center. The default model assumes coplanar equal-size panels with zero bezel and common orientation. Bezel offsets and rotations would require measured panel corners and a view transform per panel. Those corrections are unvalidated.

The [Phase 3 fortress](../godot/pass/art/fortress.gd) batches imported modular meshes and applies a baked receiver texture, local material shaders and preset-dependent lighting. High enables directional shadows. The [original art notes](last-crossing.md#art-and-audio) cover the existing gorge backdrop. The [asset ledger](phase-3-assets.md) records the imported character packs, modular scenery, typography and original Ogg audio. These resources ship in the Web package.

See [current measurements](phase-3-results.md) and [Phase 2 measurements](full-godot-results.md) for tested limits and remaining validation.
