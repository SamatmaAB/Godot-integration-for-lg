import { map, heldActions } from './application.js';
export { map };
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
    const held = [...keys].map((code) => map[code]).filter((id) => heldActions.includes(id));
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
  // A Godot menu button shares the focused keyboard seat and preserves held input.
  return (action) => {
    if (document.hidden || !document.hasFocus() || !Object.values(map).includes(action)) return;
    send([action]);
  };
}
