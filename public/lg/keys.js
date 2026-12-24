export const map = {
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyE: 'heal',
  KeyF: 'view',
  KeyQ: 'reverse',
  KeyZ: 'turn_left',
  KeyX: 'turn_right',
  Digit1: 'fury',
  Digit2: 'grace',
  ShiftLeft: 'block',
  ShiftRight: 'block',
  KeyL: 'sprint',
  Space: 'dodge',
  Escape: 'pause',
  KeyR: 'restart',
  Enter: 'confirm',
  NumpadEnter: 'confirm'
};

// One keyboard seat across the authenticated panels. An unfocused tile
// must never send idle heartbeats over another tile's movement.
export function panelKeys(link, canvas) {
  const keys = new Set();
  const movement = [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight'
  ];
  const axis = (a, b) => Number(keys.has(a) || keys.has(b));
  function send(press = []) {
    const held = [...keys]
      .map((code) => map[code])
      .filter((id) =>
        ['light', 'heavy', 'block', 'sprint', 'turn_left', 'turn_right'].includes(id)
      );
    link.send(
      [
        axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
        axis('KeyS', 'ArrowDown') - axis('KeyW', 'ArrowUp')
      ],
      held,
      press
    );
  }
  function release() {
    if (!keys.size) return;
    keys.clear();
    send();
  }
  canvas.addEventListener('pointerdown', () => canvas.focus());
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !document.hasFocus() ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (!map[e.code] && !movement.includes(e.code))
      )
        return;
      e.preventDefault();
      if (e.repeat || keys.has(e.code)) return;
      keys.add(e.code);
      send(map[e.code] ? [map[e.code]] : []);
    },
    true
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (keys.delete(e.code)) send();
    },
    true
  );
  window.addEventListener('blur', release);
  window.addEventListener('pagehide', release);
  document.addEventListener('visibilitychange', release);
  setInterval(() => {
    if (!keys.size) return;
    if (document.hidden || !document.hasFocus()) release();
    else send();
  }, 40);
}
