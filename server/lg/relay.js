import { randomUUID } from 'node:crypto';
import { rateLimit, validEvent, validFrame, validInput } from './protocol.js';

export function attachRelay(io, { masterKey, controllerKey, delay = 85 }) {
  const room = io.of('/lg');
  let master, controller, session, latest, sequence, received;
  const keyboardPanels = new Set();
  let keyboardOwner;
  let live = false;
  const identity = () => ({ session, live, delay });
  const notify = () => room.emit('identity', identity());
  function suspend() {
    if (!live) return;
    live = false;
    master?.emit('suspend');
    notify();
  }
  const watch = setInterval(() => {
    if (live && performance.now() - received > 1200) suspend();
  }, 250);
  watch.unref();
  room.use((socket, next) => {
    const { role, key } = socket.handshake.auth;
    if (role === 'display') return next();
    if (role === 'keyboard' && controllerKey && key === controllerKey && !controller) return next();
    if (role === 'master' && masterKey && key === masterKey && !master) return next();
    if (
      role === 'controller' &&
      controllerKey &&
      key === controllerKey &&
      !controller &&
      !keyboardPanels.size
    )
      return next();
    next(new Error('Invalid key or seat already occupied'));
  });
  room.on('connection', (socket) => {
    const { role } = socket.handshake.auth;
    const probe = rateLimit(8);
    socket.on('clock', (reply) => {
      if (probe() && typeof reply === 'function') reply(performance.now());
    });
    if (role === 'master') {
      master = socket;
      session = randomUUID();
      latest = undefined;
      live = false;
      sequence = -1;
      notify();
      const publish = rateLimit(65);
      const event = rateLimit(80);
      socket.on('frame', (f) => {
        const now = performance.now();
        if (
          socket !== master ||
          !publish() ||
          !validFrame(f, session, latest) ||
          Math.abs(now - f.time) > 600
        )
          return;
        if (!latest || latest.epoch !== f.epoch) sequence = -1;
        latest = f;
        received = now;
        if (!live) {
          live = true;
          notify();
          // The status notification may already occupy the transport. Guarantee
          // the first full state even when there is no subsequent update.
          room.to('displays').emit('frame', f);
          return;
        }
        room.to('displays').volatile.emit('frame', f);
      });
      socket.on('event', (e) => {
        if (socket !== master || !live || !event() || !validEvent(e, session, latest, sequence))
          return;
        sequence = e.seq;
        room.to('displays').emit('event', e);
      });
      socket.on('suspend', () => {
        if (socket === master) suspend();
      });
      socket.on('disconnect', () => {
        if (master !== socket) return;
        master = undefined;
        latest = undefined;
        live = false;
        notify();
      });
    } else {
      socket.emit('identity', identity());
      const keyboard = role === 'keyboard';
      if (role === 'display' || keyboard) {
        socket.join('displays');
        if (live && latest) socket.emit('frame', latest);
        if (!keyboard) return;
        keyboardPanels.add(socket);
      }
      if (!keyboard) controller = socket;
      const accept = rateLimit(45);
      let seq = -1;
      socket.on('input', (p) => {
        if (
          (keyboard ? !keyboardPanels.has(socket) : socket !== controller) ||
          !live ||
          !accept() ||
          !validInput(p, session, performance.now(), seq)
        )
          return;
        seq = p.seq;
        if (keyboard) {
          // Ignore a delayed release from the previously focused window.
          const active = p.press.length || p.held.length || p.axis.some(Boolean);
          if (!active && socket !== keyboardOwner) return;
          keyboardOwner = active ? socket : undefined;
        }
        master.emit('input', { ...p, seat: 1 });
      });
      socket.on('disconnect', () => {
        if (keyboard) {
          keyboardPanels.delete(socket);
          if (keyboardOwner !== socket && keyboardPanels.size) return;
          keyboardOwner = undefined;
        } else if (controller !== socket) return;
        controller = undefined;
        master?.emit('release');
      });
    }
  });
  return () => clearInterval(watch);
}
