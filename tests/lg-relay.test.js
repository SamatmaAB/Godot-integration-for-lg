import { it, expect } from 'vitest';
import { Server } from 'socket.io';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { attachRelay } from '../server/lg/relay.js';

// Exercise the actual namespace with Node's built-in WebSocket. These tests only
// need Engine.IO's open packet and Socket.IO connect/event/error packets.
async function client(port, role, key, clients) {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/socket.io/?EIO=4&transport=websocket');
  clients.push(ws);
  const received = [];
  const waiters = [];
  ws.addEventListener('message', ({ data }) => {
    if (data.startsWith('0')) ws.send('40/lg,' + JSON.stringify({ role, key }));
    if (!data.startsWith('4')) return;
    const payload = JSON.parse(data.slice(data.indexOf(',') + 1));
    const [name, value] = data.startsWith('42') ? payload : [data.slice(0, 2), payload];
    const i = waiters.findIndex((w) => w.name === name);
    if (i === -1) received.push({ name, value });
    else waiters.splice(i, 1)[0].resolve(value);
  });
  function next(name) {
    const i = received.findIndex((e) => e.name === name);
    if (i !== -1) return Promise.resolve(received.splice(i, 1)[0].value);
    return new Promise((resolve) => waiters.push({ name, resolve }));
  }
  return {
    next,
    received,
    send: (name, data) => ws.send('42/lg,' + JSON.stringify([name, data])),
    close: () => ws.close()
  };
}

it('enforces publication and controller seats, late join, recovery and master timeout', async () => {
  const server = createServer();
  const io = new Server(server);
  const dispose = attachRelay(io, { masterKey: 'm', controllerKey: 'c' });
  const clients = [];
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const connect = (role, key = '') =>
    client(
      /** @type {import('node:net').AddressInfo} */ (server.address()).port,
      role,
      key,
      clients
    );
  try {
    const denied = await connect('master', 'wrong');
    expect((await denied.next('44')).message).toMatch(/key/);
    const master = await connect('master', 'm');
    const { session } = await master.next('identity');
    const duplicate = await connect('master', 'm');
    expect((await duplicate.next('44')).message).toMatch(/occupied/);
    const display = await connect('display');
    expect((await display.next('identity')).live).toBe(false);
    const f = {
      v: 1,
      scene: 'world',
      session,
      epoch: 1,
      tick: 3,
      time: performance.now(),
      camera: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
      entities: [],
      props: {}
    };
    display.send('frame', { ...f, tick: 99 });
    master.send('frame', f);
    expect((await display.next('frame')).tick).toBe(3);
    const late = await connect('display');
    expect(await late.next('frame')).toEqual(f);
    const pad = await connect('controller', 'c');
    await pad.next('identity');
    const input = {
      session,
      seq: 2,
      time: performance.now(),
      axis: [1, 0],
      press: ['tap'],
      held: []
    };
    pad.send('input', { ...input, time: -500 });
    pad.send('input', input);
    expect(await master.next('input')).toEqual({ ...input, seat: 1 });
    pad.close();
    await master.next('release');
    await master.next('suspend');
    expect((await late.next('identity')).live).toBe(true);
    expect((await late.next('identity')).live).toBe(false);
    master.send('frame', { ...f, tick: 4, time: performance.now() });
    expect((await late.next('frame')).tick).toBe(4);
    master.close();
    await late.next('identity');
    expect((await late.next('identity')).live).toBe(false);
    const fresh = await connect('master', 'm');
    const nextSession = (await fresh.next('identity')).session;
    expect(nextSession).not.toBe(session);
    const badPanel = await connect('keyboard', 'wrong');
    expect((await badPanel.next('44')).message).toMatch(/key/);
    const first = await connect('keyboard', 'c');
    const second = await connect('keyboard', 'c');
    await first.next('identity');
    await second.next('identity');
    fresh.send('frame', { ...f, session: nextSession, time: performance.now() });
    await first.next('frame');
    await second.next('frame');
    const direction = (seq, x) => ({
      ...input,
      session: nextSession,
      time: performance.now(),
      seq,
      axis: [x, 0],
      press: []
    });
    first.send('input', direction(1, 1));
    expect((await fresh.next('input')).axis).toEqual([1, 0]);
    second.send('input', direction(1, -1));
    expect((await fresh.next('input')).axis).toEqual([-1, 0]);
    first.send('input', direction(2, 0));
    second.send('input', direction(2, -1));
    expect((await fresh.next('input')).axis).toEqual([-1, 0]);
    second.send('input', direction(3, 0));
    expect((await fresh.next('input')).axis).toEqual([0, 0]);
  } finally {
    for (const ws of clients) ws.close();
    dispose();
    await io.close();
  }
}, 10000);
