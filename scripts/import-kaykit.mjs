// Rebuild the runtime subset from the artist's three public 1.0 zip archives.
import { readFileSync, writeFileSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import assert from 'node:assert/strict';
const out = 'godot/pass/assets';
mkdirSync(out, { recursive: true });
mkdirSync('docs/licenses', { recursive: true });
const motions =
  /^(Idle|Running_A|Walking_A|Walking_Backwards|Blocking|Death_A|Hit_A|Dodge_Forward|1H_Melee_Attack_.*|2H_Melee_Attack_(Spin|Chop)|Cheer)$/;
function pack(name, models) {
  const root = join(process.argv[2] || '.local-godot', 'KayKit-' + name + '-1.0-main');
  const paths = readdirSync(root, { recursive: true, encoding: 'utf8' }).map(String);
  const find = (file) =>
    join(
      root,
      paths.find((p) => basename(p) === file)
    );
  assert.match(readFileSync(find('LICENSE.txt'), 'utf8'), /CC0/);
  copyFileSync(find('LICENSE.txt'), 'docs/licenses/' + name + '.txt');
  for (const id of models.split(' ')) {
    const file = paths.find((p) => [id + '.glb', id + '.gltf.glb'].includes(basename(p)));
    if (!file) {
      for (const ext of ['.gltf', '.bin']) copyFileSync(find(id + ext), join(out, id + ext));
      continue;
    }
    const raw = readFileSync(join(root, file));
    const end = 20 + raw.readUInt32LE(12);
    const data = raw.subarray(end + 8);
    const scene = JSON.parse(raw.toString('utf8', 20, end));
    if (scene.animations) scene.animations = scene.animations.filter((a) => motions.test(a.name));
    const accessors = new Map(),
      views = new Map(),
      chunks = [];
    let size = 0;
    function view(i) {
      if (!views.has(i)) {
        const v = scene.bufferViews[i];
        const start = v.byteOffset || 0;
        chunks.push(data.subarray(start, start + v.byteLength), Buffer.alloc(-v.byteLength & 3));
        v.byteOffset = size;
        size += (v.byteLength + 3) & ~3;
        views.set(i, views.size);
      }
      return views.get(i);
    }
    function accessor(i) {
      if (!accessors.has(i)) {
        const a = scene.accessors[i];
        a.bufferView = view(a.bufferView);
        accessors.set(i, accessors.size);
      }
      return accessors.get(i);
    }
    for (const img of scene.images) {
      const v = scene.bufferViews[img.bufferView];
      img.uri = img.name + '.png';
      const start = v.byteOffset || 0;
      writeFileSync(join(out, img.uri), data.subarray(start, start + v.byteLength));
      delete img.bufferView;
    }
    for (const mesh of scene.meshes)
      for (const p of mesh.primitives) {
        if (p.indices != null) p.indices = accessor(p.indices);
        for (const k of Object.keys(p.attributes)) p.attributes[k] = accessor(p.attributes[k]);
      }
    for (const s of scene.skins || []) s.inverseBindMatrices = accessor(s.inverseBindMatrices);
    for (const a of scene.animations || [])
      for (const s of a.samplers) {
        s.input = accessor(s.input);
        s.output = accessor(s.output);
      }
    scene.accessors = [...accessors.keys()].map((i) => scene.accessors[i]);
    scene.bufferViews = [...views.keys()].map((i) => scene.bufferViews[i]);
    scene.buffers = [{ byteLength: size }];
    const json = Buffer.from(JSON.stringify(scene));
    const padded = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
    const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
    writeFileSync(
      join(out, id + '.glb'),
      Buffer.concat([
        words(0x46546c67, 2, 28 + padded.length + size, padded.length, 0x4e4f534a),
        padded,
        words(size, 0x004e4942),
        ...chunks
      ])
    );
  }
}
pack('Character-Pack-Adventures', 'Knight Barbarian');
pack(
  'Character-Pack-Skeletons',
  'Skeleton_Rogue Skeleton_Warrior Skeleton_Blade Skeleton_Axe Skeleton_Shield_Large_A'
);
pack(
  'Dungeon-Remastered',
  'wall_arched wall_archedwindow_open wall_cracked wall_broken wall_half wall_gated wall_pillar pillar_decorated barrier column banner_patternA_red banner_patternB_blue torch_mounted floor_tile_large floor_tile_large_rocks floor_wood_large floor_foundation_front_and_back box_large crates_stacked barrel_large_decorated barrel_small_stack rubble_half sword_shield_gold candle_triple chest_gold'
);
