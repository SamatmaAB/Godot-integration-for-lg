# SDK distribution, upgrades and migration

## Choose the right command

Run these commands at the root of a **Git clone** of the SDK. The scripts read committed blobs with git show. A downloaded source ZIP lacks that history. Start from a clean checkout with no tracked edits. Keep the destination outside the SDK checkout.

| Command | Destination | Result |
| --- | --- | --- |
| `npm run sdk:new -- ../harbor` | A new, absent directory | Creates an independent project, including Orbit, starter tests, Node package files, Web preset and the pinned runtime |
| `npm run sdk:install -- ../harbor` | Existing project with godot/project.godot | Copies only shared runtime files and writes sdk.lock.json after preflight |
| `npm run sdk:check` | Run inside a generated project or The Last Crossing | Verifies the locked runtime files against their SHA-256 values, normalizing CRLF to LF |

The game keeps a **vendored source snapshot**. Git tracks the actual runtime files so a normal clone works without submodules, post-install downloads or a second checkout. The [installer](../scripts/install-sdk.mjs) records the exact SDK commit. The [checker](../scripts/check-sdk.mjs) detects edits relative to the committed manifest. It does not authenticate a remote release. Review manifest changes like code.

## Who owns which files?

| SDK update replaces | Application maintains |
| --- | --- |
| godot/addons/liquid_galaxy, including UIDs | project.godot, export preset, main scene, scripts, artwork, tests |
| public/godot Web loader and geometry, public/common timeline | public/lg/index.html, controller.html, style.css, keyboard.js and application.js |
| public/lg/app.js, transport.js, keys.js and controller.js | The title, quality storage key, keyboard mapping and heldActions in application.js |
| server/index.js and server/lg | package.json, lockfile, application docs and any separate services |
| scripts/build-godot.mjs, launch-lg.mjs, desktop-layout.mjs and check-sdk.mjs | Browser scenarios, engine test runner, CI and release configuration |

For an existing Godot project, generate a sibling starter first. Merge your game source into its godot directory or copy the starter's application-owned files into a clean working branch. Preserve scene resource paths and review dependencies. A runtime-only update cannot create your game's browser HTML or implement its gameplay. Never copy the editor cache.

## Upgrade a consumer

1. Commit or stash the consumer's work. Run npm run sdk:check there. A mismatch indicates a local edit. Port shared fixes upstream or explicitly reconcile them before continuing.
2. In the SDK clone, fetch tags, review the intended changes and check out the desired revision. For the first split release use `git switch --detach sdk-v1.0.0`. Confirm git status and git rev-parse HEAD.
3. From the SDK root run `npm run sdk:install -- ../the-last-crossing-lg`. The checker refuses changed locked files and differing unowned files. If a file was removed upstream, review its use and migrate it explicitly on a branch. The installer does not delete obsolete files.
4. In the consumer inspect git diff, including sdk.lock.json and the revision. Compare Node dependencies and the Web preset manually. Run npm ci, npm run sdk:check, npm test, npm run build:godot, npm run test:engine and npm run test:browser -- 5. Include your own gameplay checks. Update and commit the runtime files and manifest together.
5. To roll back, revert the upgrade commit, reinstall from the matching lockfile and rebuild the Web export. Reload the master and all displays together. A new master session loses transient game state.

## Updating from the original split

Update the game using sdk:install. The runtime now includes the desktop layout helper. Rebuild Godot and refresh all clients together. Old fit=window links keep the host aspect ratio. The server and protocol still use the same layout fields. No snapshot migration is needed.

## Moving from the combined repository

The [pre-sdk-split tag](https://github.com/SamatmaAB/Godot-integration-for-lg/tree/pre-sdk-split) preserves the old source tree, including legacy routes. From the old checkout, use `git worktree add --detach ../lg-combined pre-sdk-split` to inspect it separately. Build it in its own directory. No previous commits were rewritten.

The existing repository now runs Orbit by default. Clone [the game](https://github.com/SamatmaAB/the-last-crossing-lg) for the campaign. Both use /lg/ and game.* as the export stem in their own directories. The old example query and LG_ONLY switch are unnecessary. The old aquarium.* files are not read. Prefer fresh build directories so an older generated export is never deployed by accident. Use separate ports for simultaneous hosts.
