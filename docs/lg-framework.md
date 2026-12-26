# Liquid Galaxy Godot Web framework

**SDK v1.0.0** · Godot 4.7.2 stable · Liquid Galaxy editor plugin 1.0 · wire format v1.

Read this page to understand who owns state, when code runs and how a frame becomes a panorama. Use the [wire reference](lg-protocol.md) for packet examples, [integration tutorial](lg-integration.md) for a new scene, [game reference](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/docs/stone-pass-development.md) for the RPG and [verification guide](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/docs/stone-pass-verification.md) for operations.

## What the framework provides

A single Godot game runs once on an authoritative browser. A Node host receives its snapshots and sends them to separate browsers. Each display runs the same Godot Web export but constructs a visual representation of the authoritative world. A display draws an off-centre portion of one camera view. An authenticated input client can control the game without owning its simulation.

The framework supplies the seat model, clock mapping, frame buffer, entity registry, transform and animation sampling, event delivery and projection. The application supplies gameplay, art, resource selection, local factory methods, action meanings, camera motion, the contents of HUD properties and decisions about pausing or recovering.

This repository hosts its own Godot addon, JavaScript bridge and relay. The plugin alone does not start a server, install Chrome on a display, manage a physical cluster or turn an arbitrary Godot scene into a networked game. The browser export targets a horizontal row of equal, flat screens. There is no machine discovery, bezel measurement, frame lock at the GPU, persistent game server, client-side prediction, automatic master election or multiple simultaneous player seats.

## Runtime map

~~~mermaid
flowchart LR
    P[Controller page] -->|axis, held, press| R
    K[Focused keyboard display] -->|same input seat| R
    R[Node Socket.IO relay /lg] -->|seat 1| J[Master browser bridge]
    J -->|controls| M[Godot master]
    M -->|snapshot and transient cues| J
    J -->|frame then events| R
    R -->|full snapshots| D1[Display 1]
    R -->|full snapshots| DC[Centre display]
    R -->|full snapshots| DN[Display N]
    D1 --> V1[Left camera tile]
    DC --> VC[Middle tile and HUD]
    DN --> VN[Right camera tile]
~~~

Controller and focused keyboard modes are alternatives for one control seat. Each browser also exchanges clock probes with the relay. All display processes load their own WebAssembly instance, GPU buffers, local level geometry, texture resources and animation data. Only small gameplay records and events traverse the live socket. The architecture shares a game state, not a video stream.

### Which component answers which question?

| Question | Primary source | Responsibility |
| --- | --- | --- |
| What is the server serving? | [server/index.js](../server/index.js) | Static root, dynamic geometry, port, keys, relay initialization and static hosting |
| Who may publish or control? | [server/lg/relay.js](../server/lg/relay.js) | Socket.IO namespace, room membership, identity, last complete frame, watchdog and seat routing |
| Which messages pass validation? | [server/lg/protocol.js](../server/lg/protocol.js) | v1 schema, identifiers, finite values, sequence checks, limits and rate limiter |
| How do windows start? | [scripts/launch-lg.mjs](../scripts/launch-lg.mjs) | Starts the host, generates keys, launches role URLs and manages the headless process |
| What goes into the Web build? | [build script](../scripts/build-godot.mjs), [preset](../godot/export_presets.cfg) | Version pin, Web export, exclusions and generated file location |
| Where does a browser choose a role? | [public/lg/app.js](../public/lg/app.js) | Role parsing, engine loader, view geometry, window.lg, local presentation controls |
| How is the physical row calculated? | [rig-config.js](../public/godot/rig-config.js), [web-shell.js](../public/godot/web-shell.js) | Valid screen index, panel aspect, canvas backing dimensions and resize observers |
| How are messages carried? | [transport.js](../public/lg/transport.js) | Socket.IO connection, session storage, input queue, clock probes, frame and event queues, safety state |
| Which two frames are sampled? | [snapshot-timeline.js](../public/common/snapshot-timeline.js) | Monotonic server clock estimate, ordered history, interpolation fraction and holds |
| Which keys control the game? | [application.js](../public/lg/application.js), [keys.js](../public/lg/keys.js), [controller.js](../public/lg/controller.js) | Focused keyboard and touch controller, releases and repeated intent |
| How is the Godot scene chosen? | [project.godot](../godot/project.godot) | The project starts Orbit directly |
| What connects Godot to JavaScript? | [lg_manager.gd](../godot/addons/liquid_galaxy/lg_manager.gd) | Bridge discovery, publish cadence, registry, session changes, lifecycle and signals |
| How is a scene object serialized? | [replication.gd](../godot/addons/liquid_galaxy/replication.gd) | Transform packing, velocity metadata, field allowlist, interpolation and animation hooks |
| How is a panorama reconstructed? | [projection.gd](../godot/addons/liquid_galaxy/projection.gd) | Off-axis frustum for each numbered viewport |
| How does the editor expose the addon? | [plugin.cfg](../godot/addons/liquid_galaxy/plugin.cfg), [plugin.gd](../godot/addons/liquid_galaxy/plugin.gd) | Registers LGManager as a custom Node type while enabled |
| What is the smallest working application? | [orbit.tscn](../godot/example/orbit.tscn), [orbit.gd](../godot/example/orbit.gd) | A moving prism, a camera, one registered visual factory and a shared transform |
| What is the complete application? | [game.tscn](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/godot/pass/game.tscn), [game.gd](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/godot/pass/game.gd) | Authority world, visual-only branch, game state, effects, player input and HUD |

### Running applications

The SDK serves Orbit at /lg/. The root redirects there. The controller is at /lg/controller.html. The Last Crossing serves its own /lg/ route from a separate project. Only one host can bind a given address and port. Both exports use game.* in their own public/godot/build directories. The Socket.IO namespace /lg is distinct from the HTTP route /lg/ and the transport endpoint /socket.io/.

## Boot sequence

1. Express validates the per-screen dimensions, count and delay. It calculates the world dimensions, attaches Socket.IO, initializes the relay, and serves the public directory. The generated `/common/config.js` route takes precedence over static files.
2. The browser reads its URL. Supported Godot roles are standalone, master and display. The phone controller is a different HTML entry point. A keyboard panel is still a display inside Godot.
3. The loader fetches the exported engine glue and checks required browser features with threads disabled. Non-standalone roles load the server's Socket.IO client. A display obtains its numbered geometry before connecting.
4. The transport removes any supplied key fragment from the URL after storing it in that tab's session storage. It establishes the socket, probes the server clock and listens for identity, input, frame and event messages appropriate to the role.
5. The shell sets up the canvas and window.lg before starting Godot. The project main scene selects the application. Changing it requires a new export.
6. An LGManager child reads its bridge configuration in `_ready()`. For a manager created by script, add it to the live scene tree before inspecting its role. A manager declared as a child in a .tscn enters readiness before its parent.
7. The application declares allowed scene IDs, registers a camera, replica parent and prefab factories. Displays stop application physics and local gameplay input. They leave LGManager processing enabled so it can call `pull()`.
8. The authority creates physics bodies, registers sources and starts a named epoch. The relay announces that the master is live only after accepting a frame. The first complete state is delivered reliably and subsequent ordinary frame deliveries can be skipped under congestion.

### Process counts and ownership

| Launch | Game views | Master | Additional controller page | Total game-related browser pages |
| --- | ---: | ---: | ---: | ---: |
| Standalone | 1 | Same page | 0 | 1 |
| Three keyboard panels | 3 | 1 headless | 0 | 4 |
| Five keyboard panels | 5 | 1 headless | 0 | 6 |
| Three with phone/controller | 3 | 1 visible | 1 | 5 |
| Five with phone/controller | 5 | 1 visible | 1 | 7 |

Chrome may create extra renderer, GPU and utility processes. The table counts pages. A headless master is a dedicated Chrome session kept active with background-throttling flags. Merely hiding an ordinary master tab invokes visibility suspension. The `background` query enables Stone Pass's simulation-only optimization when the role is master. The launcher also passes `scale=0.5` to keep the unused backing surface small.

## Trace one action from a keyboard to every panel

In Orbit, Enter maps to confirm. The focused panel sends the press to the relay. The master consumes it once in controls(), changes direction and publishes the new direction with the current pose. Displays read the new state through presented. They never have to replay the key press. The API is the same in the more complex example below.

In the [separate game](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/public/lg/application.js), consider pressing **F** in panel 2 of a three-display keyboard run.

1. The focused page receives `KeyF`. [keys.js](../public/lg/keys.js) checks document focus, modifier keys and repeats. It adds the one-shot action `view` to an input packet. The packet also contains current movement and held actions.
2. The transport stamps a monotonically increasing per-connection sequence and a time expressed in the relay's clock. A one-shot press goes through the ordinary socket send. Routine updates without a press can use a volatile send.
3. The relay verifies the role, current session, age, sequence and packet structure. A nonempty packet establishes the keyboard owner. The relay forwards the packet to the master as seat 1. A delayed all-released message from another window cannot override that owner.
4. The master's JavaScript transport retains the most recent movement and held actions. It appends presses to a bounded queue. Godot drains the queue once through `controls()` at the start of a physics step.
5. Stone Pass accepts a view change during play, remembers it through hitstop, resets the heading when switching and computes the new camera transform. The authority sends the resulting transform and the `pov` property. It does not ask five browsers to toggle their own booleans.
6. The relay accepts the complete frame, retains it as the latest state and distributes it. Each display chooses its presentation time, samples the same camera and applies the game properties from the earlier frame.
7. The presentation code hides the third-person knight, shows first-person equipment, changes the shared near-plane distance and draws a reticle on the centre HUD. A reconnecting display receives the already-selected view in a fresh snapshot. It does not need to know that F was pressed.

In the RPG, G, V and M are handled by the browser shell. They change the active window's quality, pixel density or sound without changing the world or generating gameplay input. A display can be read-only for gameplay and still use these local settings.

## LGManager API

### Configuration and observable state

| Name | Meaning |
| --- | --- |
| `scenes` | Exported list of accepted scene strings. Declare it on both peers before publishing or receiving samples |
| `ticks_per_snapshot` | Inspector range 1–6, default 2. At 60 physics steps per second this targets 30 packets per second. Actual cadence depends on scheduling |
| `role` | Defaults to standalone if there is no JavaScript bridge. Network values are master and display |
| `rig` | Display geometry with screenId, screens, screenWidth, screenHeight, worldWidth and worldHeight |
| `camera` | Registered Camera3D. Master pose is published. Display pose and projection are applied locally |
| `tick`, `epoch`, `scene` | Local publication counter or applied sample identity. A tick alone does not identify a run |
| `replicas` | Live presentation nodes indexed by entity ID on displays. Entries are invalidated at transitions |
| `clip_near` | Current near-plane distance. The game must arrange matching lens choices on every display |
| `debug`, `codec_usec` | Debug switch and most recent measured encode/apply duration in microseconds |

### Calls, timing and side effects

| Method | Where and when | Effect |
| --- | --- | --- |
| `register_camera(view, replica_root)` | All roles during setup | Records transform source and attachment parent. Configures display projection and recomputes near-plane height if the backing buffer changes |
| `register_prefab(id, factory, fields, continuous, animation_path)` | All roles before registration or sampling | Maps a local ID to a no-argument visual factory and field schema. The last three arguments are optional |
| `register_entity(id, prefab, node, body, animator)` | Authority once per live ID | Captures a node's global pose and fields. Optional body supplies velocity. Optional animator supplies ordinary clip state. Registers removal on tree exit |
| `begin_scene(id)` | Authority at a discontinuity | Verifies the allowed ID, increments epoch, resets tick and event numbering, and clears pending cues. Does not instantiate a scene or clear live source registrations |
| `controls()` | Network master before stepping | Returns pause, frozen, axis, held and press. The call consumes queued presses. Standalone input belongs to the game |
| `snapshot(properties)` | Authority or isolated tests | Returns an unstamped v1 dictionary containing the camera and every eligible source. JavaScript adds session and publication time |
| `publish(properties)` | Once per completed authority physics tick | Increments tick even when no packet is due. On a due master tick, stamps queued events with the tick, serializes JSON, sends through the bridge and clears the queue |
| `send_event(kind, props)` | Master when a transient effect occurs | Enqueues a sequenced cue for the next publication. Local sound and VFX require a separate local call |
| `apply_frame(packet)` | Normally invoked by LGManager's display process | Validates sample identity, reconciles replicas, applies camera and entities, emits ready events, then presents global properties |
| `set_clip_near(distance)` | Whenever the game's lens mode changes | Recomputes the tiled frustum for displays or sets the ordinary camera near plane for other roles |
| `report(data)` | Optional instrumentation | In debug mode adds timing and rendering counters and forwards JSON to JavaScript. Callers choose the game-specific fields |

### Display lifecycle

The manager calls `pull()` once per display process callback. Empty text means no sample is available. The browser otherwise hands over `left`, `right`, `alpha` and ready events. The following ordering matters when connecting scripts to signals.

1. Reject invalid scene pairs, mismatched sessions or epochs, and samples that regress the active timeline.
2. On a new session or epoch, free old replica nodes, clear their dictionary and emit `transition(scene)`. This is the point to clear temporary effects or swap static scenery.
3. Apply the interpolated global camera pose. Build a lookup table of right-hand entities by ID.
4. Walk the left-hand entities. Skip unknown prefabs. Instantiate missing local visuals, attach them to the replica parent, and apply the matching sample. A missing or incompatible future entity uses its own left sample.
5. Free replicas absent from the left frame. New entities that exist only on the right wait until they become current. Inventory changes are discrete.
6. Emit `event_received(kind, properties)` for each ready cue, then `presented(properties)` with the left frame's global properties. HUD, gate presentation and equipment can now inspect the reconciled nodes.

Use the same ID for the lifetime of a particular object. Never silently reuse a live ID for a different prefab. The manager only invokes a factory for a missing ID. Keep long-lived presentation code outside the replica subtree and reacquire references after a transition.

## Camera geometry

All views receive the same global transform. Each receives a different off-centre projection. Translating each camera sideways would introduce parallax and incorrect seams, especially at close range.

Let N be the panel count, i the one-based screen number, W and H the per-screen dimensions and n the requested near distance. For a 75° vertical field of view the near-plane height is `h = 2 n tan(37.5°)`. One panel occupies width `w = h W / H`. The tile centre is `(i - (N+1)/2) w`. Its x interval is that centre plus or minus half of w. Its y interval runs from `-h/2` to `+h/2`.

For 1080 × 1920 portrait tiles and n = 1, h is approximately 1.53465 and w approximately 0.86324. Three centres are approximately −0.86324, 0 and +0.86324. Five centres add −1.72649 and +1.72649. The right edge of tile 2 is the left edge of tile 3. The camera uses KEEP_HEIGHT and a far distance of 10000.

The default projection helper computes bounds at distance 1, then scales both height and offset by the ratio of the requested near plane to 1. Stone Pass uses 0.065 for close equipment and 1 for its follow view. Changing only the near distance would alter the ray directions. The [projection test](../godot/tests/test_projection.gd) checks edges at both distances on 1, 3, 5 and 7 displays.

### Canvas versus projection

- Fixed panels preserve the configured aspect ratio and letterbox if necessary. Pixel cost is controlled by the backing-buffer scale.
- Every display uses the host tile bounds, including URLs with the old fit=window option. A resize changes the CSS presentation. The add-on derives frustum height from the shared tile width and actual buffer aspect, preserving both horizontal edges even if a fractional render scale rounds to odd pixels. Each near-plane distance scales both size and offset.
- The `screens` query override adjusts the world width used by the local rig reader. To retile a running game, specify the same total count on every display and give each a unique, valid index. This does not create missing clients or update server configuration.
- Stone Pass places the HUD on `ceil(N / 2)`. An odd count provides a physical centre screen. For an even count the lower-numbered middle screen owns the HUD.
- World-space objects can straddle displays. Window-local controls and HTML notices cannot. For a curved installation, a shared plane and equal tile widths are inadequate without measured geometry.

## Decisions for downstream projects

| Requirement | Recommended integration point |
| --- | --- |
| Late join must restore a value | Store it in global or entity snapshot properties |
| Only current viewers should hear a sound | Queue an event with a small scalar payload and play locally on the authority if appropriate |
| New level has different scenery | Preload a local mapping and respond to transition. Keep the manager and replica parent alive |
| A camera mode changes the lens | Publish a mode or lens parameter and apply it in presentation on every tile |
| A skinned model has a custom blend graph | Use the sample and seek hooks with deterministic local graph evaluation |
| One wall, multiple independent players | Extend seat assignment, protocol validation, focus ownership and gameplay. Current relay sends seat 1 |
| Persistent saves or failover | Add explicit game serialization and restoration. A display frame omits private simulation data |
| Several independent campaigns | Run independent host processes or design per-session rooms and state. The existing relay has a single authority per host |
| Install on a physical cluster | Supply the deployment, browser start, orientation, host accessibility and calibration layer for that installation |

## Godot buttons in keyboard panels

A display launched with play credentials exposes `lg.bridge.keyboardPanel`. When true, a Godot button can call `lg.bridge.pressAction("confirm")` with a mapped action name. The focused panel forwards one press through the normal input channel, preserving its held keys and movement. Keep the decision on the master and wait for the authoritative state before dismissing the menu. The method is null on spectator displays, controllers using their own page, standalone and master views.
