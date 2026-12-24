# Browser comparison · The Last Crossing

These are Chrome captures of the actual Godot Web game. The panoramas place five separate display screenshots side by side. They are taken in motion, so adjacent captures can differ by a frame. The camera, art, UI and NPC positions differ between the two runs.

## Phase 2 · commit 530ba88

![Phase 2 five-window vista](phase-3/phase2.png)

## Phase 3 · courtyard

![Phase 3 five-window courtyard](phase-3/courtyard.png)

The browser controller completed all four campaign stages and selected Fury. The captain entered the second phase and the run ended with 500 renown. The screenshots below show the centre display.

![Captain in the second phase](phase-3/captain.png) ![End of the campaign](phase-3/victory.png)

## Five-display measurement

Chrome 159 on an Intel Iris Xe laptop, ANGLE D3D11. One machine ran five separate 270 × 480 WebGL displays plus a controller and Godot Web master. The test applied artificial jitter and dropped one frame in thirteen on each display. Samples cover approximately five seconds of active simulation after movement begins. FPS values are Godot's latest readings at the end of the sample, not averages across a campaign.

| Metric | [Phase 2](phase-3/phase2.json) | [First Low run](phase-3/phase3.json) | [Final Low run](phase-3/final.json) |
| --- | ---: | ---: | ---: |
| Display FPS from left to right | 24, 23, 23, 23, 23 | 27, 27, 25, 3, 25 | 33, 33, 29, 3, 28 |
| Sum of five display draw counts | 373 | 145 | 137 |
| Simulation ticks per second | 60.0 | 56.7 | 56.9 |
| Mean spread of sampled display clocks | 54.5 ms | 94.9 ms | 58.0 ms |
| Largest observed spread | 121.6 ms | 548.3 ms | 130.5 ms |
| CPU cores used by Chrome | 3.03 | 4.03 | 3.39 |
| Centre display texture memory | 8.23 MB | 13.29 MB | 12.89 MB |
| Controller to observed motion, one poll | 278 ms | 209 ms | 411 ms |
| Socket reconnect to fresh tick, one poll | 280 ms | 179 ms | 243 ms |
| Web game package, excluding engine | 1.58 MB | 4.85 MB | 4.86 MB |

Phase 3 used the hidden master's simulation-only mode. Phase 2 rendered a master view. The simulated network conditions and panel resolution were the same. The diagnostic JSON omits ephemeral session identifiers.

Draw counts fell, but CPU, texture memory and timing variation rose. A 6.68-second gap interrupted the first Low sampling attempt. The controller resumed the game before the reported sample. Earlier Balanced attempts stalled and tripped the safety pause during startup or sampling. The fourth panel's 3 FPS reading shows that the median hides poor frame pacing. These are single-laptop observations, not a throughput guarantee for a physical Liquid Galaxy installation.

The first Phase 3 Low run reloaded an entire outer browser page during an enemy attack. From reload request to a new page with the same session and epoch, a newer tick and the player's guard active took **12.15 seconds**. Reconnecting a socket on an already loaded page is much faster. The harness also verified the controller-loss pause, projection seams, master visibility recovery and a new session after master disconnect.

The final test measured browser animation callbacks throughout the 4.81-second sample. The five rates were 29.9, 29.8, 23.9, 18.2 and 27.0 per second. Callbacks measure browser scheduling and do not establish how many frames the GPU presented. Panel four was the slowest by both measures. A 6.30-second stall interrupted an earlier sampling window. The final campaign reloaded a panel in first person in **15.20 seconds**, switched back to the follow camera and reached victory.

![Final first-person guard after reconnect](phase-3/guard.png)

## First person at 540 × 960 per panel

![First-person view across the five browser displays after the cold reload](phase-3/first-person.png)

The [higher-resolution pass](phase-3/rig-540.json) rendered 2700 × 960 across five windows at Low. The browser controller pressed F during the encounter. The harness verified that all five displays entered first person, reloaded the rightmost display and confirmed it returned in first person during a block. It then switched all displays back and completed the campaign with 500 renown. The full reload took 16.66 seconds and the socket reconnect took 362 ms. The safety watchdog interrupted the first benchmark window. In the completed window the panels reported 25, 25, 22, 3 and 23 FPS. The mean timing spread was 70.7 ms. This capture predates the final reticle warning and contrast adjustments.

## Standalone at 1920 × 1080

![Courtyard in the standalone Web export](phase-3/hd-courtyard.png)

The [title screen](phase-3/hd-menu.png) and gameplay frame use the High preset. The test checked the actual canvas size at 1920 × 1080, cycled to 2880 × 1620, then returned to 1920 × 1080 before playing. One early combat sample showed 18 FPS and the final standalone run showed 44 FPS during the third strike. These are point readings. They do not establish a sustained frame rate at either resolution.

See [the test commands](phase-3.md#reproducing-the-checks). The first Low run predates the optional first-person camera. The two courtyard panoramas compare Phase 2 with the final Low run.
