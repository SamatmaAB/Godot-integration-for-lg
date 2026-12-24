import { ServerClock, SnapshotBuffer } from '../common/snapshot-timeline.js';

export function connect(role, status, keyboard = false) {
  const seat = role === 'display' && keyboard ? 'keyboard' : role;
  const keyName = 'lg-' + seat;
  const token = new URLSearchParams(location.hash.slice(1)).get('key');
  if (token) {
    sessionStorage.setItem(keyName, token);
    history.replaceState(null, '', location.pathname + location.search);
  }
  const socket = window['io']('/lg', {
    autoConnect: false,
    auth: { role: seat, key: sessionStorage.getItem(keyName) }
  });
  let clock,
    buffer,
    session,
    live = false,
    seq = 0,
    generation = 0;
  let remote,
    stop = false,
    lastInput = -Infinity,
    lastFrame = -Infinity,
    lastPull = -Infinity;
  let pending = [],
    events = [],
    cursor = -1,
    epoch = -1,
    tick = -1;
  const stats = { frames: 0, bytes: 0, holds: 0, rtt: 0, delay: 0 };
  const debug = new URLSearchParams(location.search).has('debug');
  function reset(delay) {
    buffer = new SnapshotBuffer({ delay });
    cursor = epoch = tick = -1;
    events = [];
    pending = [];
    remote = null;
    stats.delay = delay;
  }
  function ping() {
    if (!socket.connected) return;
    const sent = performance.now(),
      stamp = generation;
    socket.timeout(1500).emit('clock', (err, time) => {
      if (!err && stamp === generation) {
        const now = performance.now();
        clock.observe(sent, now, time);
        stats.rtt = now - sent;
      }
    });
  }
  function suspend() {
    remote = null;
    pending = [];
    stop = true;
  }
  socket.on('connect', () => {
    generation++;
    clock = new ServerClock();
    session = undefined;
    ping();
  });
  socket.on('disconnect', () => {
    generation++;
    suspend();
    live = false;
    status('Disconnected · reconnecting…');
  });
  socket.on('connect_error', (error) => {
    status(error.message);
    if (!socket.active) setTimeout(() => socket.connect(), 2500);
  });
  socket.on('identity', (info) => {
    if (info.session !== session || !info.live) reset(info.delay);
    session = info.session;
    live = info.live;
    lastFrame = performance.now();
    status(live ? '' : role === 'master' ? 'Synchronizing clock…' : 'Waiting for the master…');
  });
  socket.on('suspend', suspend);
  socket.on('release', suspend);
  socket.on('input', (p) => {
    const now = performance.now();
    if (session !== p.session || Math.abs(clock.read(now) - p.time) > 400) return;
    remote = p;
    pending.push(...p.press);
    pending = pending.slice(-16);
    lastInput = now;
  });
  socket.on('frame', (f) => {
    if (
      !live ||
      f.session !== session ||
      f.v !== 1 ||
      (f.epoch === epoch && f.tick < tick) ||
      !buffer.push(f)
    )
      return;
    lastFrame = performance.now();
    stats.frames++;
    if (debug) stats.bytes += JSON.stringify(f).length;
    if (stats.stalled) {
      stats.stalled = false;
      status('');
    }
  });
  socket.on('event', (e) => {
    if (e.session === session && (e.epoch > epoch || (e.epoch === epoch && e.seq > cursor))) {
      events.push(e);
      if (events.length > 128) events.shift();
    }
  });
  setInterval(() => {
    ping();
    if (role === 'display' && live && performance.now() - lastFrame > 800) {
      stats.stalled = true;
      status('State stalled · holding frame');
    }
  }, 750);
  function visibility() {
    if (role === 'master' && document.hidden) {
      suspend();
      if (socket.connected) socket.emit('suspend');
    }
  }
  document.addEventListener('visibilitychange', visibility);
  socket.connect();
  return {
    stats,
    send(axis, held, press) {
      const time = clock?.read(performance.now());
      if (live && Number.isFinite(time) && socket.connected) {
        const channel = press.length ? socket : socket.volatile;
        channel.emit('input', { session, time, seq: ++seq, axis, held, press });
      }
    },
    controls() {
      const now = performance.now();
      const frozen =
        !session || !socket.connected || document.hidden || !Number.isFinite(clock?.read(now));
      const gap = lastPull > 0 ? now - lastPull : 0;
      const pause = stop || frozen || gap > 650;
      if (debug) stats.maxGap = Math.max(stats.maxGap || 0, gap);
      lastPull = now;
      stop = false;
      if (pause || now - lastInput > 300) {
        remote = null;
        pending = [];
      }
      const press = pending;
      pending = [];
      return JSON.stringify({
        frozen,
        pause,
        axis: remote?.axis ?? [0, 0],
        held: remote?.held ?? [],
        press
      });
    },
    publish(encoded) {
      const time = clock?.read(performance.now());
      if (!socket.connected || !session || document.hidden || !Number.isFinite(time)) return;
      const { frame, events } = JSON.parse(encoded);
      socket.emit('frame', { ...frame, time, session });
      for (const e of events) socket.emit('event', { ...e, session });
    },
    pull() {
      if (!live || !socket.connected) return '';
      const b = buffer.bracket(clock.read(performance.now()));
      if (!b) return '';
      const f = b.left;
      if (epoch !== f.epoch) {
        cursor = -1;
        epoch = f.epoch;
      }
      tick = f.tick;
      const ready = [];
      events = events.filter((e) => {
        if (e.epoch > epoch || (e.epoch === epoch && e.tick > tick)) return true;
        if (e.epoch === epoch && e.seq > cursor) {
          cursor = e.seq;
          if (tick - e.tick < 24) ready.push(e);
        }
        return false;
      });
      if (!b.right) stats.holds++;
      stats.time = b.time;
      stats.target = b.target;
      stats.tick = tick;
      stats.epoch = epoch;
      stats.session = session;
      stats.count = f.entities.length;
      return JSON.stringify({ left: f, right: b.right ?? f, alpha: b.alpha, events: ready });
    }
  };
}
