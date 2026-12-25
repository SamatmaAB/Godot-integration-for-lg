# Stone Pass · development and maintenance

This chapter maps Phase 3 to the [Liquid Galaxy framework](lg-framework.md). It describes the game in [ea91235](https://github.com/SamatmaAB/Godot-integration-for-lg/commit/ea91235277f7ffd2ab1a8414740cf220794730d6). Use the [handbook](stone-pass-playbook.md) for play, [art credits and import steps](phase-3-assets.md) for provenance and [verification guide](stone-pass-verification.md) to reproduce the checks.

## What changed and what survived

The original Crossing runs gameplay in Node and uses Godot for presentation. The Phase 2 Stone Pass route moved the simulation into Godot Web and introduced the reusable manager and relay. Phase 3 retains the campaign, the authority boundary and browser delivery while replacing the fighter and environment presentation, expanding combat and adding a shared first-person camera. The older game remains accessible under its original route.

A content change in `godot/crossing/` can still affect Stone Pass. The pass reuses the mountain image, several material and mesh helpers, the small effects batch and the original sound bank. Review those dependencies before altering legacy files.

## Scene tree and ownership

~~~text
StonePass                          godot/pass/game.tscn and game.gd
├── Camera                         one master pose, locally tiled projection
│   └── first-person equipment      runtime, sword and shield from the player rig
├── Fortress                       local static geometry, light and environment
├── Score / Wind                   looping background AudioStreamPlayers
├── Steel / Sound                  impact and action AudioStreamPlayers
├── HUD                            local Control, centre display only on the rig
├── LGManager                      runtime addon instance
├── spark MultiMesh                reusable presentation batch
├── world                          authority only, replaced on restart
│   ├── Terrain                    collision bodies, gates and navigation region
│   ├── Actor(s)                   CharacterBody3D, areas, ray, agent and visual model
│   └── crates                     RigidBody3D and matching visual
└── replicas                       display-only visual children under StonePass
~~~

The labels above describe responsibilities. Several children are created dynamically without fixed node names. The display's replica parent is the StonePass root itself. The manager's `replicas` dictionary is the reliable lookup, not an assumed node named replicas.

| File | Change here when… |
| --- | --- |
| [game.gd](../godot/pass/game.gd) | Changing world construction, campaign gates, camera, input collection, pause, restart, feedback or replicated game properties |
| [actor.gd](../godot/pass/actor.gd) | Tuning stats, body setup, hit tests, guard reactions, navigation, attack windows or AI |
| [state.gd](../godot/pass/state.gd) | Changing the common action timer and lock semantics |
| [knight.gd](../godot/pass/knight.gd) | Changing rig selection, sockets, shader materials, locomotion graph, clip sampling, attack rings or enemy bars |
| [terrain.gd](../godot/pass/terrain.gd) | Changing static collision, gate positions, navigable space or the central opening around the barricade |
| [layout.gd](../godot/pass/art/layout.gd) | Moving the authored modular floor, walls, decorations, towers or light positions |
| [fortress.gd](../godot/pass/art/fortress.gd) | Changing instancing, visual gates, level lighting, preset behavior or atmosphere |
| [first_person.gd](../godot/pass/art/first_person.gd) | Posing the near-camera weapon and shield |
| [hud.gd](../godot/pass/hud.gd) | Menus, typography, objective, blessing prompt, health, stamina, boss and counter indicators |
| [bake_pass.gd](../godot/tests/bake_pass.gd) | Regenerating or changing the offline lighting texture |

## Simulation lifecycle

The local game and network master run physics. Display instances stop gameplay physics and gameplay input, then subscribe to transition, event_received and presented. An authorized keyboard panel still has a browser input handler. It forwards intent even though the display's Godot gameplay input callback is disabled.

1. The master consumes transport controls. A safety pause freezes the game and clears queued presses. A frozen connection exits the step early.
2. The game merges remote and local inputs. A pending camera change survives hitstop. Light, heavy and dodge presses can be buffered for 0.18 seconds of gameplay time while an action is locked.
3. The current phase handles confirm, pause or restart. Menu idle animation advances independently of the campaign clock. Paused play continues to publish a stable presentation when the transport is live.
4. During hitstop the simulation holds actors, the camera and elapsed game time. Rigid bodies are frozen. The master still publishes state. Hit, fall and break request 0.05 seconds of hitstop. A successful parry requests 0.083 seconds.
5. During ordinary play, elapsed seconds advance. The camera mode transforms movement input. Eligible buffered actions return to the input list. Blessings and flask use are checked. Each actor advances its action timer, updates movement or AI, applies an impact once when due, moves, and updates its visual state.
6. Dead enemies remain briefly to show the death animation. After more than 0.64 seconds the game awards renown, removes the actor from the active list and queues it for deletion. Player death reaches the defeat phase after more than 0.53 seconds.
7. Progression checks can open gates, activate the shrine, enter a new epoch, spawn the captain or finish the campaign. The authority updates the camera and publishes the resulting state. Standalone and visible masters also present locally.

A hidden master still creates the logical Knight model so the codec can sample action, timing and visible scalar fields. It skips model.build, disables viewport 3D rendering, hides the HUD and returns early from visual effects. The implementation still constructs the scene and its local resources. A background master is not a zero-memory process.

### Three different state identifiers

| Identifier | Values | Use |
| --- | --- | --- |
| phase | menu, play, paused, defeat, victory | Which player interactions are available and which overlay is drawn |
| stage | 0, 1, 2, 3 | Which campaign objective, gate collision and boss logic apply |
| Network scene | lookout, courtyard, bridge, ending | Replication discontinuities and allowed scene identities |

Do not infer stage from the network scene alone. The first gate can open within the courtyard epoch. A shrine retry starts stage 1 at x = 1 and calls begin_scene with bridge. Crossing the captain trigger starts another bridge epoch. A new epoch with the same scene name is valid.

## Map contract

Positive X is east. Y is height and Z is lateral depth. The follow camera looks toward the pass from positive Z. The initial first-person heading is +X.

| Coordinate or range | Gameplay behavior |
| --- | --- |
| x = −29, z = 0 | Initial player spawn |
| x = −25, −11, 8, 17 | Four movable crates. The first has z = 0.3 and the others z = −1 |
| x = −17, z = 0 | Static barricade with a navigation cutout. The visual is an imported crate-like asset, but this obstacle cannot be broken |
| x = −13, z = 0 and x = −7, z = 1 | Scout and shield starting points |
| x = −2.45 | Courtyard gate. Collision is disabled once both guards have been removed |
| x ≥ 0.25 while stage 1 | Shrine activation, full HP, stamina and one flask. A retry puts the hero at x = 1 with 200 renown and the earlier gate open |
| x ≥ 10 while stage 1 | Begin a bridge epoch, enter stage 2 and spawn the captain at x = 23 |
| x around 13 | The modular deck narrows from courtyard to bridge. The navigation corridor narrows at x = 12.5 |
| x = 31.1 | Exit gate. Unlocks after the captain's death animation and removal |
| x > 32 while stage 3 | Victory, ending epoch and stopped action |

The physical deck and walk limits are assembled in Terrain. Side wall centres are near z = ±3.3 in the courtyard and ±2.1 on the bridge. The navigation mesh uses clearance at ±2.55 and a central bridge lane at ±1.4. Its columns omit the central cell around the barricade. A moving crate can temporarily block a valid path because rigid bodies are outside the static navigation bake.

### Collision layers and decisions

| Numeric bit | Used for | Important interaction |
| ---: | --- | --- |
| 1 | Static terrain, gate and barricade | Actor movement and line-of-sight ray |
| 2 | Actor bodies | Body collisions and enemy sight detection |
| 4 | Hurt areas | Forward melee overlap on an eligible target |
| 8 | Rigid crates | Actor collision and weapon impulses |

The numeric values are bit masks. In the editor mask 8 refers to the fourth layer. The attack area monitors 4 and 8. The ray checks static geometry. Attacks also check faction, distance and whether the target is eligible to take damage. The captain's cyclone uses a separate radial check. The visual weapon trail is a cue and has no collision authority.

## Combat timing reference

Values are in simulation seconds. Animation clips may have different authored lengths. These values come from the actual attack calls in actor.gd. The player row in STATS is not the complete light-chain damage table.

| Player action | Impact | Total lock | Damage before bonuses | Stamina |
| --- | ---: | ---: | ---: | ---: |
| J, light | 0.13 | 0.32 | 21 | 10 |
| J, cross | 0.16 | 0.36 | 25 | 10 |
| J, finish | 0.23 | 0.48 | 42 | 10 |
| K, heavy | 0.31 | 0.61 | 47 | 23 |
| Space, dodge | — | 0.31 | — | 18, or 10 with Grace |

- The light chain uses a 0.79 second timer reset on each accepted light attack. Heavy resets the combo index. Fresh actions are evaluated in dodge, block, heavy, light, then movement order.
- Normal speed is 5.4 and sprint speed is 8.6. Sprint drains 14 stamina per second. Ordinary recovery is 28 per second or 42 with Grace. Guard movement scales the input vector by 1.65 and drains 3 stamina per second.
- Target assistance considers the nearest visible living opponent within 3.15 units. First person rejects candidates whose direction has a dot product below 0.32 with the current view axis. The separate strike check uses 3.05 for heavy and the actor's configured reach plus 0.28 otherwise. The overlap shape and static ray still apply.
- A frontal guard needs a direction dot product above 0.15 and at least 9 stamina for a normal blocking actor. The shield enemy also has a special frontal defence in idle, pursuit and block. Heavy and finish strikes bypass ordinary guard checks. A guarded impact costs 9 stamina.
- A timed player guard earlier than 0.18 seconds after starting block can stagger an attacker for 0.82 seconds. The lockout is 0.6 seconds and the counter window lasts 1.15 seconds. A counter adds 35 damage and selects the finish action. Fury then multiplies the damage by 1.3 and rounds to an integer. The input action's selected timing and cost still apply.
- Ordinary hurt locks for 0.19 seconds, heavy hurt for 0.31. Damage also briefly flashes the material and applies a knockback vector. Dodge and the captain's roar grant immunity. A zero-health actor stops accepting additional damage.

### Enemy behavior

| Actor | HP | Speed | Base reach | Initial windup | Base damage | Tactic |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Scout | 42 | 3.6 | 1.9 | 0.49 | 11 | Changes side lane on approach and commits to a thrust |
| Shield | 74 | 2.35 | 2.1 | 0.66 | 16 | Approaches along an offset lane, blocks during recovery and deflects eligible frontal hits |
| Captain | 168 | 3.15 | 2.85 | 0.84 | 24 | Resists stagger during committed attacks and changes pattern at half health |

Before alert, an enemy alternates patrol directions around home. Its sight Area3D can alert on the player. It also becomes alert when struck. A navigation agent repaths at roughly 0.18 second intervals and waits for a valid navigation map. A ray confirms obstruction before a melee commitment. During ordinary cooldown the shield holds position and guards while the other enemies can withdraw and sidestep.

At 84 HP or lower, the captain enters a one-time 0.86 second rage state, clears the pending strike and resets its attack sequence. The first enraged attack is a 2.8-unit radial cyclone, 0.63 seconds to impact, 1.21 seconds total and 29 damage. The next is a 0.36-second lunge, 0.81 seconds total and 20 damage. The pattern alternates with 1.55 seconds of cooldown measured from attack selection. Ordinary attacks use a 2.25 second cooldown.

## Replicated game properties

These fields are defined in game._info and Knight.FIELDS. They are distinct from protocol envelope fields.

| Global fields | Meaning and consumer |
| --- | --- |
| phase, stage, goal | Menu or gameplay phase, numeric campaign stage and objective for the HUD and gates |
| score, saved | Renown and whether a shrine retry is available |
| hp, energy | Player health and stamina |
| talent, flasks | Selected blessing string and remaining flask count |
| combo, riposte | Active chain count and availability of a counter |
| boss, rage | Captain HP and second-phase flag when fighting the boss |
| pov, danger | Whether first person is active and the most advanced pending enemy windup fraction for its warning arc |
| time | Elapsed simulation seconds used by the fortress, effects and audio positioning |

| Actor field | Sampling | What it controls |
| --- | --- | --- |
| health, maximum | Discrete | Enemy health bar and visibility |
| motion | Continuous | Locomotion phase, rest seek and camera-space bob |
| blend | Continuous | Idle to movement blend weight |
| impact, duration | Discrete | Windup and full action duration for clip retiming |
| enraged | Discrete | Captain appearance and phase presentation |
| flash | Continuous | Temporary hit illumination |

Clip and cursor live at the entity level. The separate body supplies velocity metadata. The player, scout, shield and captain currently use their kind as their entity ID. A second enemy of the same kind requires a distinct instance ID. Crate IDs include their starting x coordinate and remain stable after the crate moves.

## Art and animation pipeline

The current import uses the public KayKit Adventurers, Skeletons and Dungeon Remastered editions. The [asset ledger](phase-3-assets.md) lists upstream revisions, license copies and the regeneration commands. The game loads the checked-in subset. No converter, asset service or external music server runs in the browser.

1. The asset tool reads selected glTF binaries, filters the animation list, remaps referenced accessors and buffer views and extracts shared atlases. The separate skeleton weapons use .gltf files with matching .bin buffers. It is a pack-specific converter.
2. Godot imports the assets as scenes with an AnimationPlayer and Skeleton3D where applicable. Mesh import settings request LOD generation. The small gradient atlases use lossless compression, mipmaps and a 256-pixel import cap. This is not confirmation of GPU-native block compression on every browser.
3. Knight selects the Knight, Skeleton_Rogue, Skeleton_Warrior or Barbarian scene. It removes unused hand equipment, attaches skeleton equipment at handslot.r and handslot.l and retains the untextured emissive eyes. New rigs must match the expected skeleton path or adapt the attachment code.
4. A manual AnimationTree reads the imported AnimationPlayer library. Rest and Stride each feed a time-seek node. A movement blend combines those tracks. A second blend mixes movement and the action pose. The authoritative motion phase, speed weight and action time drive the graph.
5. During an attack, the first 47% of the authored clip is mapped to the simulated windup. The rest spans the recovery. The pose eases in and out. An artist replacing a clip should verify contact against the damage timestamp and adjust the remap if contact occurs elsewhere.
6. The local blade arc appears near impact, and enemy warning rings grow during windup. The health bars turn toward the active camera. Actor materials use the [hero shader](../godot/pass/art/hero.gdshader) for atlas colour, metallic response, rim lighting, flash and rage.

### Environment, baked light and audio

The [layout](../godot/pass/art/layout.gd) places imported modular scenes. The [fortress renderer](../godot/pass/art/fortress.gd) groups repeated surface meshes by asset and roughly 12-unit X sections. This limits batch count while allowing out-of-view sections to be culled. Static geometry loads independently on each display. Gates remain individually movable.

The offline bake projects the placed meshes onto the deck. Its 1024 × 128 texture stores directional visibility in red and warm local contribution in green. The [stone shader](../godot/pass/art/stone.gdshader) maps world XZ to that texture and adds distance haze. This is a floor receiver bake. It is not a general full-scene global illumination solution. Contact shadows, the mountain sky, embers and directional shadows use separate local rendering paths. Low, Balanced and High set mesh LOD thresholds to 3.5, 2.0 and 1.0 respectively.

Music and wind are looped Ogg streams on Score and Wind. When sound is enabled, playback starts at elapsed game time modulo stream duration. Steel plays the close impact recording at different pitches with up to four concurrent playbacks. Sound handles the reusable action bank. Events coordinate when cues occur, but separate audio devices are not sample-locked. Prefer one audible window.

## First-person implementation

F maps to the shared view action. The simulation resets heading to zero on a switch. Q adds π. Z and X adjust heading at 2.45 radians per second. The master maps forward motion from the input's negative Y axis into world +X at heading zero and rotates the movement vector by the heading. Facing is independent of strafing, except when dodging in an explicit input direction.

The eye is approximately 1.54 units above the player and 0.12 behind the forward vector with a small movement-based bob. The master looks slightly downward. The camera transform is replicated. Each display changes clipping to 0.065, hides the full player model and shows the camera-space blade and shield. The equipment is sourced from the knight meshes named 1H_Sword and Badge_Shield. Equipment motion uses the synchronized action clock. It has no independent hitboxes. The body remains authoritative even when invisible.

## Recipes for common changes

### Add a second scout

1. Separate the spawn ID from the kind in game._spawn. Keep the kind for stats, model selection and prefab registration. Pass a unique identifier such as scout_east to register_entity.
2. Add its spawn in the correct reset path. Decide whether it returns on a checkpoint retry. Review gate completion, target assistance and renown. The existing score and victory tests expect two guards and one captain.
3. Make sure multiple actors cannot share mutable shader flash state. Verify their navigation targets and that each death removes exactly one replica.
4. Update the campaign driver, entity-count assertions, player instructions and benchmark expectations. Rebuild and test late join with both scouts alive and one defeated.

### Move the barricade or widen the bridge

1. Change the imported scene placement, the static collision shape and the navigation vertices together. Changing only layout can create invisible walls.
2. Adjust the cutout polygons and clearance for the largest relevant capsule. Review spawn locations, camera framing, gate positions and the browser driver's X/Z waypoints.
3. Regenerate deck.png using the offline bake. Reimport assets, rebuild, test player collision and verify the scout still routes around the obstruction.
4. Capture the outer tiles and the centre in both camera modes. Check the horizon, lighting, floor joins and visible markers against the collision boundary.

### Replace the player rig

1. Retain the license and document the source version. Inspect the hierarchy, local forward direction, units, bind pose, animation names, attachments, textures and mesh count in Godot.
2. Adapt RIGS, CLIPS, slot handling and the two first-person gear lookups. Do not silently remove the helmet, sword or shield nodes required by the other camera.
3. Confirm rest, run, turn, block, dodge, hit, death and all combo contacts. Stress direct seeks and reconnects midway through a strike.
4. Check the import for duplicate atlases, unsupported shaders and unneeded clips. Compare package size, draw counts and frame timing on all intended displays.

### Add a persistent objective

Add an authority variable, define reset and shrine retry behavior, and supply it in _info. Update the HUD and visible world from that property. Send a separate one-shot sound only on activation. Test a display joining before activation, after activation, during pause and after retry. If the requirement is persistence across a master restart, design a save format separately. The present snapshot stream is a presentation protocol.
