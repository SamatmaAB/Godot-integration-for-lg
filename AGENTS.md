# SDK contributor handoff

Read [the documentation map](docs/README.md) and [ownership rules](docs/distribution.md). Check branch, status and recent history. This repository now boots Orbit. The Last Crossing lives in [a separate repository](https://github.com/SamatmaAB/the-last-crossing-lg). The pre-sdk-split tag preserves the old layout.

- Keep the runtime independent of app scenes and resources. Do not preload game scripts in the add-on. Put app-specific controls in public/lg/application.js and design a compatible controller page.
- Keep the master authoritative. Preserve epoch, tick, session and event semantics, near-plane scaling, and the separation between simulation seconds and transport milliseconds. Update both the validator and the consumer if you change the protocol.
- Run the [verification guide](docs/verification.md) for the change. Test a generated project when altering the installer. Check reload, lost focus and controller release with separate windows.
- Never commit credentials, profiles, captures containing private URLs, editor caches or exported builds. Check active hosts before reusing ports or updating served files.
- Document migration and exact revisions. The game requires an explicit SDK update. A new SDK commit alone cannot change a pinned application.
