import { describe, it, expect } from 'vitest';
import { validFrame, validInput, validEvent, rateLimit } from '../server/lg/protocol.js';
import { ServerClock, SnapshotBuffer } from '../public/common/snapshot-timeline.js';

const pose = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1];
const e = { id: 'a', prefab: 'mesh', pose, props: { size: 1 }, clip: 'idle', cursor: 1 };
const f = {
  v: 1,
  scene: 'test',
  epoch: 2,
  tick: 5,
  time: 500,
  session: 'a',
  camera: pose,
  props: {},
  entities: [e]
};
describe('LG protocol', () => {
  it('accepts a new epoch but forbids implicit scene changes and replay', () => {
    expect(validFrame(f, 'a', null)).toBe(true);
    for (const change of [
      { tick: 5 },
      { time: 500 },
      { epoch: 1 },
      { scene: 'other' },
      { v: 2 },
      { session: 'b' }
    ]) {
      expect(validFrame({ ...f, time: 510, tick: 6, ...change }, 'a', f)).toBe(false);
    }
    expect(validFrame({ ...f, scene: 'other', epoch: 3, time: 520, tick: 1 }, 'a', f)).toBe(true);
  });
  it('limits entities, scalar fields and transforms', () => {
    for (const entities of [
      [e, e],
      [{ ...e, props: { foo: {} } }],
      [{ ...e, id: 'constructor' }],
      [{ ...e, pose: pose.map(() => 0) }],
      [{ ...e, cursor: Infinity }],
      [{ ...e, script: 'bad' }]
    ]) {
      expect(validFrame({ ...f, entities }, 'a', null)).toBe(false);
    }
  });
  it('binds discrete events to a published tick and sequence', () => {
    const ev = { v: 1, kind: 'cue', props: {}, seq: 2, epoch: 2, tick: 5, session: 'a' };
    expect(validEvent(ev, 'a', f, 1)).toBe(true);
    expect(validEvent(ev, 'a', f, 2)).toBe(false);
    expect(validEvent({ ...ev, epoch: 1 }, 'a', f, 1)).toBe(false);
  });
  it('rejects stale and malformed input and limits bursts', () => {
    const p = { axis: [0, -1], seq: 3, time: 500, held: ['a'], press: [], session: 'a' };
    expect(validInput(p, 'a', 502, 2)).toBe(true);
    expect(validInput(p, 'a', 902, 2)).toBe(false);
    expect(validInput(p, 'a', 502, 3)).toBe(false);
    expect(validInput({ ...p, axis: [2, 0] }, 'a', 502, 2)).toBe(false);
    const next = rateLimit(2);
    expect([next(), next(), next()]).toEqual([true, true, false]);
  });
  it('maps unrelated time origins and holds during loss', () => {
    const c = new ServerClock();
    c.observe(10000, 10010, 500);
    expect(c.read(10105)).toBe(600);
    const b = new SnapshotBuffer({ delay: 85 });
    b.push({ ...f, time: 530, tick: 6 });
    b.push(f);
    expect(b.bracket(600).alpha).toBe(0.5);
    b.push({ ...f, time: 1000, tick: 7 });
    expect(b.bracket(800).time).toBe(530);
  });
});
