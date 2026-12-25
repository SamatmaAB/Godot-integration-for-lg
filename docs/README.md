# Developer documentation

| Goal | Guide | Check your work |
| --- | --- | --- |
| Bring up one or five views | [Install and launch](quickstart.md) | The prism crosses a seam and reverses on Enter |
| Start a new repository or upgrade a game | [Distribution and ownership](distribution.md) | The lock verifies and app-specific files are unchanged |
| Register a scene, camera and moving objects | [Integration tutorial with Harbor](lg-integration.md) | One authority advances the world after a reload |
| Understand the Godot API and rendering math | [Framework reference](lg-framework.md) | Adjacent frusta meet at the same ray |
| Change packet fields, clocks or delivery | [Protocol v1](lg-protocol.md) | Frame order and replay tests pass |
| Run tests and diagnose problems | [Verification and troubleshooting](verification.md) | Rejoin a moving or paused scene |
| Follow a complete application | [The Last Crossing documentation](https://github.com/SamatmaAB/the-last-crossing-lg/tree/main/docs) | Compare the same calls in a full RPG |
| Contribute | [Repository handoff](../AGENTS.md) | Identify SDK-owned and app-owned files |

Start by reading [Orbit](../godot/example/orbit.gd) alongside [its scene](../godot/example/orbit.tscn). Then trace a snapshot through [LGManager](../godot/addons/liquid_galaxy/lg_manager.gd), [the browser bridge](../public/lg/transport.js), [the relay](../server/lg/relay.js) and [the buffer](../public/common/snapshot-timeline.js). The game repository uses a committed SDK revision, so consult its lock before assuming it follows the latest main.
