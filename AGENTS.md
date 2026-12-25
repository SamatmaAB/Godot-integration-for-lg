# Repository handoff for contributors and agents

Start with the [documentation map](docs/README.md). The active RPG is **Stone Pass**, reachable at `/lg/`. The Phase 3 implementation was merged into main at [ea91235](https://github.com/SamatmaAB/Godot-integration-for-lg/commit/ea91235277f7ffd2ab1a8414740cf220794730d6). The separate `/crossing/` route is the earlier Node-led campaign. The shared export's historic filename is aquarium.

## Orient yourself

- Check the current branch, working tree and recent commits. The feature branch and main may diverge after the original merge. Do not infer current state from a previous handoff.
- The [framework reference](docs/lg-framework.md) is the API map. The [protocol reference](docs/lg-protocol.md) explains packet ordering, recovery, input ownership and time units. Use [Orbit](godot/example/orbit.gd) for the smallest example.
- The [game development reference](docs/stone-pass-development.md) covers the scene tree, numeric combat timings, map constraints, imported rigs, two cameras and change recipes. The [asset ledger](docs/phase-3-assets.md) identifies external sources and retained licenses.
- For a playable local session the usual commands are `npm run launch:lg -- 3 --keyboard` and `npm run launch:lg -- 5 --keyboard`. The requested count excludes the master. A background session may already be running. Check before replacing a live user's host, export or browser windows.

## Design boundaries

1. Gameplay belongs to the authoritative Godot instance. Displays use local visuals and sample snapshots. The Node relay validates and routes data. Keep the older simulations isolated in their existing routes.
2. A late joiner needs the current view, health, gate, boss phase and animation time in the full state. Short impacts can be separate events. Gameplay time is seconds and the network envelope uses mapped milliseconds.
3. Each window uses the same camera transform and its own off-axis projection. Preserve the scaled near-plane offsets in first person. Equal panel aspect ratios matter.
4. Changing input can affect native Godot, the focused keyboard handler, the separate controller, HTML action IDs and the desktop keyboard guide. Test loss of focus and stale releases.
5. Check in source assets, Godot import settings, UIDs and relevant license notices. Generated Web exports, editor caches, Chrome profiles and private keys are outside source control. The floor bake depends on the authored layout.
6. A baseline screenshot, a headless test and a live browser playthrough answer different questions. See [the runbook](docs/stone-pass-verification.md) for isolated commands and [measured limitations](docs/phase-3-results.md) before claiming a performance gain.

## Existing evidence and open work

The three-window keyboard setup was exercised by the player. Automated controller tests completed five-display runs at two backing sizes, switched cameras, reloaded an outer display during combat and reached victory. A cold reload took seconds longer than reconnecting an existing socket. The fourth display lagged in short samples, and safety pauses interrupted some windows. The measurements were local Chrome windows on a single laptop. A physical wall, sustained high-resolution rendering, long-session stability and audio alignment need separate evaluation.

When handing off a change, identify the exact revision, behavior changed, migration or export steps, what ran, what failed, whether the player's session was left running and any remaining risk. Link the updated chapter from the documentation map. Avoid publishing live credentials or raw browser profiles.
