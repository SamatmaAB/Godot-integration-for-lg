import { spawnSync } from 'node:child_process';
const godot = process.env.GODOT_BIN || 'godot';
function run(args, match) {
  const proc = spawnSync(godot, ['--headless', '--path', 'godot', ...args], {
    encoding: 'utf8',
    timeout: 90000,
    maxBuffer: 4 * 1024 * 1024
  });
  const out = (proc.stdout || '') + (proc.stderr || '');
  if (proc.error) throw proc.error;
  if (proc.status !== 0 || /SCRIPT ERROR:|^ERROR:/m.test(out) || !match.test(out)) {
    console.error(out.slice(0, 3000));
    process.exit(1);
  }
  console.log(out.trim().split('\n').at(-1));
}
for (const [suite, success] of [
  ['projection', /0 failures/],
  ['replication', /Replication passed/],
  ['pass', /Pass integration passed/]
]) {
  run(
    ['--fixed-fps', '60', '--quit-after', '4000', '--script', 'res://tests/test_' + suite + '.gd'],
    success
  );
}
run(['--quit-after', '30', 'res://example/orbit.tscn'], /Godot Engine/);
