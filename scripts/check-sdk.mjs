import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Runtime sources are text. Windows checkouts can use CRLF.
export const digest = (data) =>
  createHash('sha256').update(data.toString('utf8').replaceAll('\r\n', '\n')).digest('hex');

export function verify(root) {
  const lock = JSON.parse(readFileSync(join(root, 'sdk.lock.json'), 'utf8'));
  if (
    !/^[a-f0-9]{40}$/.test(lock.revision) ||
    !lock.files?.['godot/addons/liquid_galaxy/lg_manager.gd']
  )
    throw Error('Invalid SDK manifest');
  for (const [name, expected] of Object.entries(lock.files)) {
    if (
      !/^(godot\/addons\/liquid_galaxy|server|public|scripts)\/[\w./-]+$/.test(name) ||
      name.includes('..')
    )
      throw Error('Unexpected SDK path');
    if (digest(readFileSync(join(root, name))) !== expected)
      throw Error('SDK file changed: ' + name + '. Review your edits before updating.');
  }
  return lock;
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lock = verify(fileURLToPath(new URL('../', import.meta.url)));
  console.log(
    'Verified',
    Object.keys(lock.files).length,
    'files from',
    lock.repository + '/commit/' + lock.revision
  );
}
