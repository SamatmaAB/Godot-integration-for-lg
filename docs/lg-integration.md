# Connecting a second Godot game to Liquid Galaxy

This is a practical companion to [the architecture](lg-framework.md) and [protocol v1](lg-protocol.md). The included Orbit example is the fastest way to separate framework problems from a game's own scene tree. Work in a separate development session if someone is already playing. Replacing a live master's scene or host ends that run.

## 1. Run the built-in example

Use the normal [build instructions](quickstart.md). The following example uses port 3100 for a separate host. Check that the port is free first.

~~~powershell
$env:SCREENS = '3'
npm.cmd start -- 3100
~~~

1. Open [standalone Orbit](http://localhost:3100/lg/). A lit prism should move and rotate. Close this practice page to avoid mistaking it for a shared display.
2. From the host output take the private master URL. Insert `&debug` immediately **before** the fragment. Its form is `http://localhost:3100/lg/?role=master&debug#key=<private-master-key>`. Keep that page visible.
3. Open [left](http://localhost:3100/lg/?role=display&screen=1&debug), [centre](http://localhost:3100/lg/?role=display&screen=2&debug) and [right](http://localhost:3100/lg/?role=display&screen=3&debug) in separate windows of the same shape. Use the host's reachable address for other devices.
4. Look for one prism crossing tile boundaries. It may be wholly absent from an outer panel while travelling elsewhere. Reload that panel. It should join the current orbit instead of starting a second local clock.
5. With debug enabled, inspect the display's `window.lg.stats` for advancing tick, session and incoming frame count. The display’s window.lg.metrics also reports x, paused and direction.
6. Stop this dedicated test server when finished. Orbit is the default scene. The keyboard launcher starts a separate background master.

The example's [scene file](../godot/example/orbit.tscn) contains a Node3D root, Node named LG, Camera3D and DirectionalLight3D. The child LG uses the manager script and declares the scene ID `orbit`. The [script](../godot/example/orbit.gd) registers a prefab `gem` and a live object `moon`. The word gem identifies what to instantiate. The word moon identifies which particular instance the receiver is updating.

Enter sends confirm to reverse direction. Escape toggles pause. Orbit publishes paused and direction alongside the registered object. While paused the master keeps publishing the unchanged pose to support late joiners.

## 2. Define the application boundary

Before writing code, make a table like this for the new game.

| Thing in the game | Who owns it? | What reaches a display? |
| --- | --- | --- |
| Static level and material library | Same assets loaded locally on each machine | A known scene ID when the level changes |
| Player body and collision | Master | Visual transform, clip, cursor and a few properties |
| Enemy decisions and target selection | Master | Resulting movement, visible state and warning progress |
| Collectible | Authority creates and removes the live ID | Its prefab ID and pose while present |
| Objective, score and phase | Master | Global snapshot properties |
| Door animation | Master chooses the state and start time | Open flag and progress or start time so late joiners can reconstruct it |
| Short impact sound | Master triggers the cue | Sequenced event with location and any small timing values |
| Camera and lens mode | Master | Pose in every frame and any game-defined lens fields |
| Screen number, quality, mute | Each browser | No game packet required |

A good rule for recovery is to imagine a new display loading ten seconds into an encounter. Everything it must see immediately belongs in a full snapshot or in the shared local level. A sound that ended nine seconds ago belongs in an event.

## 3. Install the runtime pieces

### Generate a project first

Use a clean SDK checkout. Run **npm run sdk:new -- ../harbor**, then cd into the new directory and run **npm ci** and **npm run sdk:check**. Follow the [distribution guide](distribution.md) for upgrades. The generator includes Orbit as a starter and copies the runtime with a manifest. The remaining sections describe the individual pieces so you can adapt a project by hand.

- Keep the example until the browser and editor work. Add a game-specific folder under godot.
- Set the new main scene under Project Settings → Application → Run. The SDK no longer uses a boot selector. Rebuild with npm run build:godot after every Godot change.
- Set the title, storage key, action IDs and heldActions in [application.js](../public/lg/application.js). Match the IDs in the controller markup. Adapt the browser scenarios and the engine smoke test to your scene. The built-in Orbit tests expect a moving prism.
- Keep an unchanged copy of [the runtime](../godot/addons/liquid_galaxy). Only the master and standalone instance should advance game physics.

### In an independent Godot project

1. Copy the complete `godot/addons/liquid_galaxy` directory, including script UID files, to the new project's addons folder. Enable Liquid Galaxy under Project Settings → Plugins for the custom LGManager type, or attach the runtime script to a Node directly.
2. Set up the scene with a persistent manager, a persistent camera and a persistent Node3D for replicated visuals. A temporary authority level can be destroyed at restart while the persistent root survives.
3. Use a compatible Web preset and renderer. The reference export uses Compatibility, no threads and no native extensions. If changing the engine version, update the pinned build check and matching templates together and rerun browser and projection tests.
4. Port the [browser shell](../public/lg/index.html), [app entry](../public/lg/app.js), [transport](../public/lg/transport.js), [timeline](../public/common/snapshot-timeline.js), [loader](../public/godot/web-shell.js), [rig reader](../public/godot/rig-config.js), input modules and any referenced styles. Maintain the relative module paths or adjust imports. Keep the game export stem consistent with the build script and shell.
5. Reuse [the host entry](../server/index.js), [relay](../server/lg/relay.js) and [protocol](../server/lg/protocol.js) with compatible Express and Socket.IO packages. Preserve the dynamic config route, namespace, Socket.IO client script endpoint, static export path and WebAssembly MIME type. The SDK host starts only the Liquid Galaxy relay.
6. Verify first with one local window, then three observers, then the intended physical layout. Verify input, pause, master loss and late join before building a campaign around it.

## 4. Implement a small application

This teaching example extends the pattern used by Orbit. It assumes a Node3D scene with children named LG, Camera and Replicas. LG is a Node with the manager script, Camera is a Camera3D looking along local −Z from (0, 0, 6), and Replicas is a Node3D. Add a directional light to the scene. The code is a sample for a new scene and does not replace the installed Orbit.

~~~gdscript
extends Node3D

var beacon: Node3D
var elapsed := 0.0
var paused := false

func _ready() -> void:
    $LG.scenes.assign(["harbor"])
    $LG.register_camera($Camera, $Replicas)
    $LG.register_prefab("beacon", make_beacon)
    if $LG.role == "display":
        set_physics_process(false)
        $LG.presented.connect(show_state)
        return

    beacon = make_beacon()
    add_child(beacon)
    $LG.register_entity("north_beacon", "beacon", beacon)
    $LG.begin_scene("harbor")

func make_beacon() -> Node3D:
    var visual := MeshInstance3D.new()
    visual.mesh = PrismMesh.new()
    return visual

func _physics_process(dt: float) -> void:
    if $LG.role == "master":
        var input: Dictionary = $LG.controls()
        if input.pause:
            paused = true
        if input.frozen:
            return
        if "confirm" in input.press:
            paused = false
        elif "pause" in input.press:
            paused = true
    if not paused:
        elapsed += dt
        beacon.position.x = 3.0 * sin(elapsed)
        beacon.rotation.y = elapsed
    var props := {"elapsed": elapsed, "paused": paused}
    $LG.publish(props)
    show_state(props)

func show_state(props: Dictionary) -> void:
    if has_node("Status"):
        $Status.text = "Paused" if props.paused else "Harbor"
~~~

The sample uses the existing controller's confirm and pause actions in network mode. A local standalone version moves automatically. Add your own standalone input bindings if needed. The optional Status child is a Label. The manager and camera remain alive through the entire example.

### Why this ordering works

- The camera and prefab are registered on both roles before either branch uses them.
- The factory returns an unattached visual. The application attaches the authority instance. The manager attaches display instances. Adding a child inside the factory would cause a second-parent error.
- The display returns before creating the source of truth and disables the application physics process. LGManager's own process remains enabled.
- The network master reads controls once. During an operator pause it continues to publish a stable world. A frozen transport skips the step until the link is usable again.
- The local branch calls the same presentation function as the display. Only the network branch depends on a session. The renderer can therefore be tested in the editor.

## 5. Extend a prefab

Suppose the beacon should pulse and change colour when captured.

1. Put a script on its visual root with numeric `intensity` and boolean `captured` properties. Supply a `refresh()` method that applies them to a per-instance material.
2. Register the same factory on both ends with `register_prefab("beacon", make_beacon, ["intensity", "captured"], ["intensity"])`. The last list is a subset of the replicated fields. Only numeric values belong there.
3. Set the source visual's fields before publish. Use the same refresh method for local presentation. A game variable on a separate physics node is invisible to the codec unless copied to the registered node.
4. A sample pair with intensity 0.2 and 0.8 at weight 0.5 should display 0.5. The boolean should step at the next frame. Test both behaviours, then join after capture and confirm the new observer immediately sees the captured material.
5. Use unique entity IDs for additional beacons. If a source is removed, its tree exit releases the registration. Remove the registered visual itself or its parent. Simply hiding an authority node is not a replicated despawn.

## 6. Add animation, effects and controls

### Standard animation

For an imported scene with an AnimationPlayer, pass its path relative to the visual root as the fifth prefab argument. Register the actual source player as the fifth entity argument. The receiver must have the same local animation library and names. The ordinary codec uses assigned animation and playback position. Ensure the published clip ID satisfies the v1 identifier rules.

### Blend trees

Implement `animation_sample()` on the registered root to return clip and cursor. Implement `seek_motion(clip, time)` on the replica. Use a nonempty schema animation path to enable the branch. Put locomotion amount, motion phase, impact time and other required values on registered scalar fields. Set a manual AnimationTree clock, request the relevant seek positions and evaluate the tree. The custom hook returns before the codec's ordinary refresh step. See [Knight](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/godot/pass/knight.gd) and [the pose regression](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/godot/tests/test_replication.gd).

The test for determinism is simple. Pose a character directly at the attack contact time. Seek to an earlier moment and back. The hand transform should match the first contact pose. Repeat on a newly instantiated replica with no history.

### Transient cues

For a single flash use `send_event("capture", {"x": 1.0, "time": elapsed})`. Connect event_received to local presentation. Call the local effect directly on the authority if that role also renders. Keep a durable captured flag in the full state. A late joiner needs the flag but can skip the old flash.

### New input

For an example one-shot action called interact, choose an unused key and add the same action ID to the game's local key map, [browser key map](../public/lg/application.js) and a button with matching ID in [controller.html](../public/lg/controller.html). The [controller handler](../public/lg/controller.js) looks up buttons by action ID. Add descriptive text to the optional [keyboard desk](../public/lg/keyboard.js). Consume the action on the authority only, and replicate the result. A held action also needs the shared heldActions list and local Godot polling. Test key-up, focus changes, disconnection and late input expiry.

## 7. Verify integration

- In standalone, confirm the scene starts without Socket.IO or a session key.
- In shared mode, confirm exactly one master advances the world and a display contains no gameplay physics bodies.
- Inspect a frame from a live observer. IDs should remain stable while the object exists. Camera and all sources must be present before displaying a new scene.
- Reload an outer tile during motion. Check that the same pose, material and camera return. Then delete an entity and verify it disappears from every tile.
- Transition to a new epoch. Confirm stale samples cannot resurrect an old node and that event counters reset correctly.
- Measure timings with all intended windows, test the centre seam and outer tiles, and retain the actual browser screenshots. See [verification procedures](https://github.com/SamatmaAB/the-last-crossing-lg/blob/main/docs/stone-pass-verification.md).
