# The Last Crossing · Phase 3 asset credits

The [game assets](../godot/pass/assets) include the following works. Their original terms apply independently of the source code license.

| Work | Artist and source revision | Distribution terms | Included material |
| --- | --- | --- | --- |
| Adventurers 1.0 | Kay Lousberg, [672074b](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/tree/672074b73ba276876a19e8816ecdc5241817ab47) | [CC0 1.0](licenses/Character-Pack-Adventures.txt) | Knight and Barbarian, optional equipment, skins, animation tracks and texture atlases |
| Skeletons 1.0 | Kay Lousberg, [15b62b9](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0/tree/15b62b9bad122f72926c10fb14d622c73819fa54) | [CC0 1.0](licenses/Character-Pack-Skeletons.txt) | Rogue and Warrior, their animation tracks, shield, blade, axe and texture atlas |
| Dungeon Remastered 1.0 | Kay Lousberg, [b0ca9bd](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/tree/b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07) | [CC0 1.0](licenses/Dungeon-Remastered.txt) | Modular architecture, floors, props, ornament and texture atlas |
| Cinzel variable font | [The Cinzel Project Authors, via Google Fonts](https://github.com/google/fonts/tree/main/ofl/cinzel) | [SIL Open Font License 1.1](licenses/Cinzel.txt) | Unmodified variable font renamed Cinzel.ttf |

The license files above came with the original downloads. See the [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). Only the public editions are used.

## Project material

- The existing [painted mountain panorama](../godot/crossing/gorge.png) and the existing game's short movement and action cues remain in use.
- Mountain, Wind and Steel are original audio generated for this project with OpenAI Sound. They contain an instrumental orchestral score, a mountain wind recording effect and a close sword clash respectively. The game distributes Ogg Vorbis encodes of the generated tracks. The score and wind fade at the loop boundaries. These are generated outputs, separate from the CC0 packs.
- The deck light texture is derived from the placed CC0 environment meshes using the [offline bake](../godot/tests/bake_pass.gd). The material shaders and encounter layout are project code.

## Rebuilding the art

The checked-in subset is ready for a regular Godot import. No download or conversion tool is needed during play.

1. For source changes, unpack the three referenced GitHub archives under `.local-godot` with directories named `KayKit-<pack>-1.0-main`.
2. Run `node scripts/import-kaykit.mjs` from the repository root. This targets these specific glTF exports. It remaps animation and mesh buffer references, removes unused motion data, and extracts shared texture atlases. The skeleton weapons retain their glTF and binary buffer pairs.
3. Run `godot --headless --path godot --editor --import`. The committed import settings generate mesh LODs and mipmaps and cap the gradient atlases at 256 pixels using lossless texture compression.
4. After editing [layout.gd](../godot/pass/art/layout.gd), run `godot --headless --path godot --script res://tests/bake_pass.gd` and repeat the import. The red channel stores directional visibility projected onto the floor. Green stores the contribution from the fixed torch positions. Dynamic characters use contact shadows.
5. Run `npm run build:godot`. Godot's GL Compatibility renderer imports the scenes, animation libraries, shaders, typeface and audio into its Web package. There is no client-side glTF loader, native extension, external CDN or new WebAssembly dependency.
