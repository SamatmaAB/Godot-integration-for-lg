// Run in a clean SDK checkout. Keep all application-owned files outside this list.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  realpathSync,
  writeFileSync,
  readFileSync,
  lstatSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, verify } from './check-sdk.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const mode = process.argv[2];
const target = process.argv[3];
if (!['new', 'update'].includes(mode) || !target)
  throw Error(
    'Usage: npm run sdk:new -- <new-folder> or npm run sdk:install -- <existing-project>'
  );
const fresh = mode === 'new';
if (fresh && existsSync(target)) throw Error('Choose a new directory. Nothing was written.');
if (!fresh && !existsSync(join(target, 'godot/project.godot')))
  throw Error('Expected <target>/godot/project.godot');
if (git('status', '--porcelain', '--untracked-files=no'))
  throw Error('Commit SDK changes before distributing the runtime.');
const revision = git('rev-parse', 'HEAD');
const tracked = git('ls-files').split(/\r?\n/);
const runtime = tracked.filter((p) =>
  /^(godot\/addons\/liquid_galaxy\/|server\/|public\/(common|godot)\/|public\/lg\/(app|transport|controller|keys)\.js$|scripts\/(launch-lg|desktop-layout|build-godot|check-sdk)\.mjs$)/.test(
    p
  )
);
const starter = tracked.filter(
  (p) =>
    /^(godot\/|public\/|scripts\/|tests\/|server\/|\.gitattributes$|\.gitignore$|\.prettierrc$|package(-lock)?\.json$|eslint.config.js$|jsconfig.json$)/.test(
      p
    ) && p !== 'scripts/install-sdk.mjs'
);
const lock = {
  repository: 'https://github.com/SamatmaAB/Godot-integration-for-lg',
  revision,
  files: {}
};
const dest = resolve(target);
if (!fresh && realpathSync(dest) === realpathSync(root))
  throw Error('Target must be a separate project.');
const lockfile = join(dest, 'sdk.lock.json');
const previous = existsSync(lockfile) ? verify(dest) : null;
/** @type {Array<[string, Buffer]>} */
const changes = [];
for (const p of fresh ? starter : runtime) {
  const file = join(dest, p);
  let part = dest;
  for (const segment of p.split('/')) {
    part = join(part, segment);
    if (existsSync(part) && lstatSync(part).isSymbolicLink())
      throw Error('Refusing symlink ' + part);
  }
  const blob = execFileSync('git', ['show', revision + ':' + p], { cwd: root });
  if (runtime.includes(p)) lock.files[p] = digest(blob);
  if (existsSync(file) && !previous?.files[p] && digest(readFileSync(file)) !== digest(blob))
    throw Error('Conflicting local file ' + p);
  changes.push([file, blob]);
}
for (const old of Object.keys(previous?.files ?? {}))
  if (!(old in lock.files)) throw Error('Review obsolete SDK file before migrating: ' + old);
if (existsSync(lockfile) && lstatSync(lockfile).isSymbolicLink())
  throw Error('Lock must be a regular file.');
for (const [file, data] of changes) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}
if (fresh) {
  const pkg = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8'));
  const deps = JSON.parse(readFileSync(join(dest, 'package-lock.json'), 'utf8'));
  pkg.name = deps.name = deps.packages[''].name = 'my-lg-game';
  pkg.description = 'A Liquid Galaxy application built with Godot Web';
  delete pkg.scripts['sdk:install'];
  delete pkg.scripts['sdk:new'];
  pkg.scripts['sdk:check'] = 'node scripts/check-sdk.mjs';
  for (const [name, data] of [
    ['package.json', pkg],
    ['package-lock.json', deps]
  ])
    writeFileSync(join(dest, name), JSON.stringify(data, null, 2) + '\n');
  writeFileSync(
    join(dest, 'README.md'),
    '# My Liquid Galaxy game\n\nStart with the [SDK guide](' +
      lock.repository +
      '/blob/' +
      revision +
      '/docs/quickstart.md). Run npm ci, npm run build:godot, then npm run launch:lg -- 3 --keyboard. Replace the Orbit scene and update its tests for your game.\n'
  );
}
writeFileSync(lockfile, JSON.stringify(lock, null, 2) + '\n');
verify(dest);
console.log('Installed', runtime.length, 'SDK files from', revision, 'in', dest);
