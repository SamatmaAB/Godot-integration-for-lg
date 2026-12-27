# LG bridge and Socket.IO protocol v1

This reference follows [the relay](../server/lg/relay.js), [validators](../server/lg/protocol.js), [browser transport](../public/lg/transport.js), [clock and buffer](../public/common/snapshot-timeline.js), [Godot manager](../godot/addons/liquid_galaxy/lg_manager.gd) and [replication codec](../godot/addons/liquid_galaxy/replication.gd). See [framework architecture](lg-framework.md) for the lifecycle. Example records use a fictitious session and a common clock. The small frames illustrate the transport. A real Stone Pass HUD expects the complete set of [game fields](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/docs/stone-pass-development.md).

## Boundaries

There are two interfaces to maintain when extending the system.

1. **Godot ↔ browser.** JavaScriptBridge finds `window.lg`. Complex data crosses as JSON text. The host shell creates this object before Godot starts. The controller is an HTML client and does not run Godot.
2. **Browser ↔ relay.** Socket.IO sends ordinary objects over the `/lg` namespace. Transport adds session identity and publication time. The relay validates the envelope and enforces who can send it. The relay does not choose enemy targets, execute game code, interpret animation names or load files.

### Browser object used by Godot

| Member | Caller | Contract |
| --- | --- | --- |
| `config()` | Manager initialization | JSON text for role, rig, fit and debug. The rig is populated for displays |
| `controls()` | Master physics callback | JSON text containing frozen, pause, axis, held and press. Reading drains queued presses |
| `publish(encoded)` | Master after simulation | Takes JSON text with frame and events, checks connectivity and clock, stamps and emits frame, then ordered events |
| `pull()` | Display process callback | Empty string while unavailable. Otherwise JSON text with left, right, alpha and events |
| `report(encoded)` | Instrumented Godot application | Stores debug metrics when debug is enabled |
| `stats` | Browser-side diagnostics | Live transport counters. This is separate from game metrics |
| `background`, `quality`, `sound` | Stone Pass | Presentation flags. Background rendering policy belongs to this game |
| `send(axis, held, press)` | Controller or authorized keyboard panel | Emits input intent while the session and clock are available |

A standalone editor run may have no bridge at all. A standalone Web page has presentation settings but no network link. Calling controls or pull without a network role is a programming error.

### Socket messages

| Name | Sender → receiver | Payload and effect |
| --- | --- | --- |
| connection auth | Client → namespace middleware | role with optional key. The server chooses the authorized socket type |
| clock | Each socket → relay → acknowledgement | Callback receives the server's monotonic time in ms |
| identity | Relay → peers | Session ID when assigned, live boolean, configured delay in ms. Initial or suspended connections can lack a live state |
| frame | Master → relay → display room | Complete state at one published tick. A late joiner receives the latest accepted state when live |
| event | Master → relay → display room | One ordered transient cue referring to the latest accepted frame |
| input | Controller or keyboard panel → relay → master | Validated intent. Relay adds seat 1 only on the forwarded message |
| release | Relay → master | Active controller or relevant keyboard ownership lost. Clears input and requests a safety pause |
| suspend | Master → relay, or relay → master | Stop treating the session as live. Peers are notified via identity |

### Identity and access

- The server accepts a display as an observer. A display URL alone has no gameplay authority. The observer room is named `displays`.
- A master requires the master key and an unoccupied master seat. Each accepted master connection gets a new random session ID. A reconnect can preserve an in-memory Godot world if the page remains alive, but the relay session still changes.
- A dedicated controller requires the controller key, no existing controller and no keyboard panels. Keyboard clients require the controller key and no dedicated controller. Multiple authorized keyboard panels can coexist because they represent one player moving focus.
- The browser extracts the fragment after `#key=`, saves the value for that tab under `lg-<seat>`, then removes the fragment from the address bar. A copied, cleaned URL in a completely new session may lack its secret. The public session ID is not the master or controller key.
- In the display URL, `play` requests an authenticated keyboard connection. `keyboard` hides display navigation after startup. These flags do different jobs. A panel with only the second flag is still an observer.
- Use separate credentials per role. Keep the private launch output, fragments and browser profiles out of reports, source control and screenshots. The current host permits observer access to anyone who can reach it. No persistent user accounts or campaign authorization system is implemented.

## Example records

### Frame

~~~json
{
  "v": 1,
  "session": "sample-session",
  "epoch": 2,
  "scene": "courtyard",
  "tick": 120,
  "time": 10000,
  "camera": [0, 2, 5, 0, 0, 0, 1, 1, 1, 1],
  "props": {"phase": "play", "time": 2.0, "pov": false},
  "entities": [
    {
      "id": "player",
      "prefab": "player",
      "pose": [0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
      "props": {"health": 100, "maximum": 100, "motion": 2.0, "blend": 0.7, "impact": 0.31, "duration": 0.61, "enraged": false, "flash": 0},
      "linear": [2, 0, 0],
      "clip": "heavy",
      "cursor": 0.23
    }
  ]
}
~~~

Frame time is a **server-clock timestamp in milliseconds**. Stone Pass's nested props.time is **elapsed gameplay in seconds**. Pausing or hitstop can advance envelope time and tick while keeping elapsed gameplay and animation cursors fixed. Subtracting these two clocks is invalid.

The 10 pose numbers are position x/y/z, quaternion x/y/z/w and positive scale x/y/z. The example uses identity rotation and scale. The camera uses the same record. The lens is not included in a transform. Publish a lens mode separately, as Stone Pass does with pov.

| Field | Rules at the relay |
| --- | --- |
| v, session | v must equal 1. The session must match the accepted authority |
| epoch, tick | Nonnegative safe integers. Epoch cannot go backwards. Within an epoch, scene must stay the same and tick must increase |
| time | Finite and strictly increasing against the last accepted frame, including across epoch changes. Receipt must be within 600 ms |
| scene, prefab, id, clip | IDs have 1–48 characters from ASCII letters, digits, underscore and hyphen. Object prototype names are excluded |
| camera and pose | Ten finite numbers. Quaternion length must be within 0.005 of 1. Every scale component is positive |
| props | A record of at most 32 named scalar values. Booleans, finite numbers and strings up to 128 characters are supported. Nested objects, arrays and null values are outside the field schema |
| entities | Array of at most 256 entries with unique IDs. Absence from the current full state eventually removes a replica |
| linear, angular | Optional arrays of three finite numbers. The receiver stores them as metadata. It does not integrate a new physics simulation |
| clip and cursor | Optional pair. A clip requires a finite nonnegative cursor in seconds. Cursor alone is rejected |

Unknown top-level frame, entity, event or input keys fail validation. The schema permits application-defined keys inside props. Matching gameplay meanings and required application fields remain the responsibility of the producer and consumer.

### Event

~~~json
{
  "v": 1,
  "session": "sample-session",
  "epoch": 2,
  "tick": 120,
  "seq": 7,
  "kind": "hit",
  "props": {"x": 0.3, "y": 0.0, "z": -0.4, "time": 2.0}
}
~~~

An event must match the latest accepted frame's session, epoch and tick, and carry an increasing nonnegative sequence. The relay resets its sequence check on a new epoch. The manager stamps queued events with the next publication tick. Sending the event before its frame can cause rejection.

The display queue holds at most 128 cues. Future cues wait for their epoch and tick. A cue at least 24 simulation ticks behind is discarded, approximately 400 ms at 60 physics ticks per second. A new display does not replay historical cues. Design the game so a missed spark cannot change a health bar or close a gate.

### Input

~~~json
{
  "session": "sample-session",
  "seq": 19,
  "time": 10008,
  "axis": [1, 0],
  "held": ["sprint"],
  "press": ["view"]
}
~~~

The sender is moving right, holding sprint and requesting a view change once. The two axis components are bounded individually to −1 through 1. The game limits movement vector length. Held and press each accept at most 12 action identifiers. A connection's sequence must strictly increase. The relay requires a timestamp difference under 350 ms. Master transport also checks its own mapped clock against a 400 ms tolerance. Only the relay adds the seat field.

A held action is the current intention. A press is an edge that should be consumed only once. The browser retains up to 16 pending presses. The controller sends repeated intent every 40 ms while visible. The focused-panel handler refreshes nonempty held key state and releases it on blur, page hide or loss of visibility. If no fresh intent arrives for more than 300 ms the master clears remote movement and pending actions. This protects against a lost key-up.

### Rate and queue limits

| Per-socket limiter | Refill rate per second | Consequence when depleted |
| --- | ---: | --- |
| Clock | 8 | No acknowledgement for that sample |
| Published frame | 65 | Frame ignored |
| Published event | 80 | Cue ignored |
| Input | 45 | Input ignored |

Each token bucket starts full with capacity equal to its per-second limit. Increasing physics frequency without reviewing the publication interval and these limits can silently discard messages. The relay also checks the current socket identity. Network delivery success and game-level acceptance are distinct.

## Clock mapping and reconstruction

### Worked example

A display sends a clock request at local 1000 ms and receives the reply at 1040 ms. The server reports 5020 ms. Estimated offset is `5020 − (1000 + 1040) / 2 = 4000 ms`. A later local reading of 1150 ms maps to 5150 ms. With an 85 ms presentation delay the target is 5065 ms.

For snapshots at 5050 and 5080 ms the interpolation weight is `(5065 − 5050) / (5080 − 5050) = 0.5`. An entity moving from x = 2 to x = 4 appears at x = 3. If health changed from 100 to 85 at the second tick, health stays at 100 until the second frame becomes current. This avoids displaying damage before the corresponding hit.

### Implementation details

1. A probe is sent on connect and every 750 ms. A response can time out after 1500 ms. A connection generation guards against callbacks from an earlier connection.
2. The clock retains twelve observations and chooses the offset from the lowest round-trip-time sample. Offset correction is bounded to ten percent of elapsed local time per read.
3. The timeline stores up to 48 ordered frames, drops duplicate ticks and rejects older epochs. A new relay session requires a new buffer. A new epoch clears the prior frame list.
4. The presentation target is the maximum of the prior target and estimated server time minus delay. It never seeks backward simply because a clock correction arrived.
5. Frames older than the chosen left sample are removed. Before the first due sample the transport returns empty text. With no right frame, or a gap exceeding 350 ms, the display holds the left pose. There is no speculative motion.
6. The default helper constant of 220 ms in the shared timeline is used by other code. The LG relay explicitly supplies its own delay, via identity. The server defaults to **85 ms**. Managed Windows keyboard sessions use **55 ms** for local play unless LG_DELAY is set. To tune this game change the host setting and restart the session.
7. Display transport hands the sample pair and eligible events to the manager. The manager interpolates transforms, including short-path rotation, and only the declared numeric continuous properties. Global properties come from the left frame.

### Animation rules

- A source with `animation_sample()` supplies the clip identifier and elapsed cursor. This takes precedence over an ordinary registered AnimationPlayer. Otherwise the player's assigned animation and current position are used.
- The receiving schema needs a nonempty animation path to enter the animation handling branch. With a custom `seek_motion(clip, time)` method the hook handles the pose and returns immediately. Do any associated visual refresh inside that hook.
- Ordinary playback finds the AnimationPlayer at the registered path, switches it to manual processing, plays a known clip if changed and seeks with an immediate update. A separate `refresh()` method is called on the normal path if present.
- The cursor interpolates only if both clip IDs match and the next cursor is greater than or equal to the current one. A reset, wrap or different clip holds the earlier time until the next sample.
- Replicate the compact parameters needed to reconstruct a pose. This codec does not transfer bones, animation resources, shader code, object graphs or a serialized AnimationTree.

## Failure and recovery matrix

| Event | State retained | Result and operator response |
| --- | --- | --- |
| One display drops a routine frame | Its buffer and the relay's latest full state | Interpolate or hold. No request for a delta chain |
| No recent frame on a live display | Last drawn state | Transport checks every 750 ms and warns after more than 800 ms without a frame. A new frame clears the warning |
| Display reconnects | Master world and latest state | Clock and stream resume. Verify a fresh tick, correct camera, correct clip and current HP |
| Full display reload | World on the master. A same-tab credential may remain in session storage | Browser reloads the export and registered assets, reacquires state and poses the current scene. Sound and local settings may need attention |
| Inactive keyboard panel closes | Other panels and active owner's input | Other authorized panels can continue. No release is sent if another owner or remaining panel satisfies the relay's non-owner condition |
| Current input owner or dedicated controller disconnects | Master world | A release can cause a pause. Focus a remaining authorized panel or reconnect the controller and press Enter |
| Master page becomes hidden or the clock/socket is unavailable | Current Godot scene if its page survives | The transport can report frozen. Stone Pass pauses and skips stepping while frozen |
| Master poll gap exceeds 650 ms | Current world | The game requests a pause even if the socket is connected. Diagnose stalls before resuming |
| Relay sees no publication for more than 1200 ms | Latest state in memory while the master remains connected | A 250 ms watchdog suspends the session and notifies peers. The next valid publication restores live status |
| Master socket disconnects | Possibly the game page, no authoritative state on the relay | Relay clears the latest frame. A new connection gets a new session and displays rebuild |
| Master page reloads or host process is replaced | No persistent campaign save | Start a new session. Do not promise checkpoint recovery across a destroyed master page |
| WebGL context restored | Depends on role | The shell reloads that page. A display rejoins. Reloading the master loses the in-memory run |

## Evolving the contract

For an additive scalar field, document the default for an older sender, update the source property and receiver allowlist, and add tests for the first snapshot, interpolation and a reload. For a new envelope shape evaluate versioning in both the browser and server. A v1 validator rejects unknown envelope keys. Keep local asset lookup in explicit registries. An identifier supplied by a packet should never become a filesystem path, a script or an arbitrary callable.

Use [protocol tests](../tests/lg.test.js), [relay tests](../tests/lg-relay.test.js), [transport tests](../tests/lg-transport.test.js) and [Godot replication checks](../godot/tests/test_replication.gd) together. A passing validator example alone does not demonstrate correct projection, combat authority or camera recovery.
