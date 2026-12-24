import { afterEach, expect, it, vi } from 'vitest';
import { connect } from '../public/lg/transport.js';

function fixture(role) {
  vi.useFakeTimers();
  const listeners = new Map();
  const messages = [];
  const socket = {
    connected: true,
    on: (event, fn) => listeners.set(event, fn),
    connect: () => listeners.get('connect')(),
    timeout: () => socket,
    emit: (name, p) => {
      if (name === 'clock') p(null, performance.now() + 88000);
      else messages.push([name, p]);
    }
  };
  vi.stubGlobal('location', { hash: '', search: '' });
  vi.stubGlobal('sessionStorage', { getItem: () => null });
  vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn() });
  vi.stubGlobal('window', { io: () => socket });
  const link = connect(role, vi.fn());
  const receive = (key, data) => listeners.get(key)(data);
  receive('identity', { live: true, session: 'a', delay: 50 });
  return { link, receive, messages };
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('presents a cue once, honors epoch resets and holds the last full frame', () => {
  const { link, receive } = fixture('display');
  const f = { v: 1, session: 'a', epoch: 1, tick: 4, entities: [], time: 88000 };
  const cue = { ...f, seq: 10 };
  receive('frame', f);
  receive('event', cue);
  receive('event', cue);
  expect(link.pull()).toBe('');
  vi.advanceTimersByTime(55);
  expect(JSON.parse(link.pull()).events).toEqual([cue]);
  expect(JSON.parse(link.pull()).events).toEqual([]);
  receive('frame', { ...f, tick: 3, time: 87990 });
  expect(JSON.parse(link.pull()).left.tick).toBe(4);
  const reset = { ...f, epoch: 2, tick: 1, time: 88060 };
  receive('frame', reset);
  receive('event', { ...reset, seq: 1 });
  vi.advanceTimersByTime(70);
  expect(JSON.parse(link.pull()).events).toHaveLength(1);
  receive('identity', { live: true, session: 'b', delay: 50 });
  receive('frame', reset);
  expect(link.pull()).toBe('');
  receive('frame', { ...reset, session: 'b' });
  expect(JSON.parse(link.pull()).left.session).toBe('b');
  receive('disconnect');
  expect(link.pull()).toBe('');
});

it('maps publication time, consumes button edges once and clears stale intent', () => {
  const { link, receive, messages } = fixture('master');
  receive('input', { session: 'a', time: 88000, held: ['one'], press: ['two'], axis: [1, 0] });
  expect(JSON.parse(link.controls()).press).toEqual(['two']);
  expect(JSON.parse(link.controls()).press).toEqual([]);
  vi.advanceTimersByTime(301);
  expect(JSON.parse(link.controls()).held).toEqual([]);
  link.publish(JSON.stringify({ frame: { tick: 1 }, events: [] }));
  expect(messages[0][1]).toMatchObject({ session: 'a', time: 88301 });
  receive('release');
  expect(JSON.parse(link.controls()).pause).toBe(true);
  vi.advanceTimersByTime(700);
  expect(JSON.parse(link.controls()).pause).toBe(true);
});
