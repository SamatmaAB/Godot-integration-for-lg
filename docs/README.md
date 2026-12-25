# Documentation map

- **Current game** · The Last Crossing, Stone Pass at `/lg/`
- **Runtime** · Godot Web master, Node and Socket.IO relay, independent browser display windows
- **Reference code** · [Phase 3 revision ea91235](https://github.com/SamatmaAB/Godot-integration-for-lg/commit/ea91235277f7ffd2ab1a8414740cf220794730d6)

## Start with your task

| I want to… | Read first | Then use |
| --- | --- | --- |
| Play or set up three or five windows | [Player and operator handbook](stone-pass-playbook.md) | [Controls](stone-pass-playbook.md#controls) |
| Understand the framework without learning the RPG | [Runtime map and responsibilities](lg-framework.md) | [LGManager API](lg-framework.md#lgmanager-api) |
| Integrate another Godot project | [Orbit and Harbor tutorial](lg-integration.md) | [Wire format and sample packets](lg-protocol.md) |
| Understand reconnects and lag | [Timing and recovery](lg-protocol.md#failure-and-recovery-matrix) | [Metric definitions](stone-pass-verification.md#metrics-dictionary) |
| Change a character, attack, enemy, map or HUD | [Stone Pass development reference](stone-pass-development.md) | [Common change recipes](stone-pass-development.md#recipes-for-common-changes) |
| Rebuild the asset subset or lighting | [Asset credits, sources and import pipeline](phase-3-assets.md) | [License notices](licenses/) |
| Run tests and diagnose a rig | [Verification and troubleshooting](stone-pass-verification.md) | [Measured browser results](phase-3-results.md) |
| Continue the work as an agent | [Repository handoff](../AGENTS.md) | [Implementation overview](phase-3.md) |

## Suggested reading order for a new maintainer

1. Launch a single game, then a three-panel keyboard session using the [handbook](stone-pass-playbook.md). Verify that the master is excluded from the game panel count.
2. Follow [one input through the stack](lg-framework.md#trace-one-action-from-a-keyboard-to-every-panel). Compare the shared camera toggle with the per-browser quality controls.
3. Read the [protocol examples](lg-protocol.md#example-records). Identify state a late joiner needs and events it can miss.
4. Open the [Orbit scene](../godot/example/orbit.tscn) and [Orbit script](../godot/example/orbit.gd) before reading the larger [game root](../godot/pass/game.gd).
5. Follow the [development reference](stone-pass-development.md) and run the [acceptance checklist](stone-pass-verification.md#manual-acceptance-checklist) for the affected path.

## Historical scope

| Document | What it describes |
| --- | --- |
| [Godot proof of concept](godot-poc-report.md) | Earlier investigation and demo context |
| [Original Crossing](last-crossing.md) | The earlier Node-led campaign at /crossing/ |
| [Phase 2 implementation and results](full-godot-results.md) | Original full Godot integration and its own measurements |
| [Integration and deployment overview](full-godot-web.md) | Compact deployment and SDK overview with current Phase 3 pointers |
| [Phase 3 overview](phase-3.md) | Imported content, combat, camera and verification entry points |

The browser evidence in [Phase 3 results](phase-3-results.md) is more specific than earlier planning notes. For current behavior, compare documentation with the referenced implementation and tests. Keep old measurements attached to their original versions when adding new results.
