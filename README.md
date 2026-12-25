# Godot Web SDK for Liquid Galaxy

Build a Godot game that runs one simulation across multiple browser displays. The master owns physics and game rules. Each display renders its own part of the same camera view. The SDK synchronizes changes to objects, animation time and input, and lets a reloaded display rejoin the current scene.

**[Start with Orbit](docs/quickstart.md)** · [Build your game](docs/lg-integration.md) · [API](docs/lg-framework.md) · [Protocol](docs/lg-protocol.md) · [All guides](docs/README.md)

Looking for the RPG? **[The Last Crossing](https://github.com/SamatmaAB/the-last-crossing-lg)** is the playable proof of concept. It includes the campaign, artwork, animation rigs, sound, gameplay tests and a pinned copy of this runtime. This repository starts with a moving prism so you can test your displays independently.

## Run the example

Install Node 22.15+ or 24, Godot 4.7.2 stable with its matching Web release template, and Chrome or Chromium. Set `GODOT_BIN` and `CHROME_BIN` to executable paths if necessary. [Platform instructions and troubleshooting](docs/quickstart.md).

~~~sh
git clone https://github.com/SamatmaAB/Godot-integration-for-lg.git
cd Godot-integration-for-lg
npm ci
npm run build:godot
npm run launch:lg -- 3 --keyboard
~~~

Click a display. Enter reverses the prism and Escape pauses or resumes. Reload a display while paused. It should recover the same position and direction. Change 3 to 5 for five displays. The hidden master is extra. Stop the launcher with Ctrl+C.

## Create an independent project

~~~sh
npm run sdk:new -- ../my-lg-game
cd ../my-lg-game
npm ci
npm run sdk:check
npm run build:godot
npm run launch:lg -- 5 --keyboard
~~~

Use a clean Git clone for the generator. The new directory contains the starter project, Godot add-on, browser shell, server, test suite and a revision lock. You can commit it to your own repository. No RPG files or global SDK installation are required. See [ownership and updates](docs/distribution.md) before changing shared files.

## How it fits together

```mermaid
flowchart LR
  Input[Focused panel or controller] -->|Actions| Relay[Socket.IO relay]
  Relay -->|Controls| Master[Godot Web master]
  Master -->|Snapshots and short events| Relay
  Relay --> Left[Left viewport]
  Relay --> Center[Centre viewport]
  Relay --> Right[Right viewport]
```

| SDK responsibility | Your game supplies |
| --- | --- |
| Camera projection across equal, flat panels | Camera motion, lens mode and environment |
| Object registry, snapshots and interpolation | Factories, stable IDs and replicated properties |
| One control seat and input expiry | Control bindings and gameplay decisions |
| Session and display recovery | Enough persistent state to redraw after a reload |

The scripts target a trusted local development network. A master restart creates a new session. The SDK does not provide durable saves, automatic machine discovery or frame locking. See [testing and operational limits](docs/verification.md).

## History and credits

Derived from the Liquid Galaxy Web Starter Kit by Victor Sanchez Belmar and the project contributors. The package retains the original MIT metadata. See [the pre-split tree](https://github.com/SamatmaAB/Godot-integration-for-lg/tree/pre-sdk-split) for the combined build, Aquarium, the original Node-led routes and the project history. See [migration notes](docs/distribution.md) if you used the older launch commands.
