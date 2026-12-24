// Keep the master canvas focused and rendering while the panels show the world.
export function keyboardDesk() {
  const canvas = document.querySelector('canvas');
  if (document.querySelector('#desk')) return;
  document.title = 'Stone Pass · Keyboard';
  canvas.style.cssText = 'width:160px;height:90px;position:fixed;top:0;left:0;';
  const desk = document.createElement('section');
  desk.id = 'desk';
  desk.style.cssText =
    'position:fixed;inset:0;background:#0d1e25;border-top:3px solid #d6a460;display:flex;gap:10px 23px;align-content:center;align-items:center;justify-content:center;flex-wrap:wrap;padding:8px;cursor:pointer;font:500 14px system-ui;';
  const focus = document.createElement('strong');
  desk.append(focus);
  function update() {
    focus.textContent = document.hasFocus() ? 'KEYBOARD ACTIVE' : 'CLICK TO PLAY';
    focus.style.color = document.hasFocus() ? '#7adbc1' : '#f3b869';
  }
  addEventListener('focus', update);
  addEventListener('blur', update);
  update();
  for (const [key, action] of [
    ['Enter', 'Start / Resume'],
    ['WASD', 'Move'],
    ['J / K', 'Attack'],
    ['Shift', 'Parry / Block'],
    ['E', 'Heal'],
    ['F', 'View'],
    ['Z / X', 'Look'],
    ['Q', 'Turn around'],
    ['1 / 2', 'Fury / Grace'],
    ['Space', 'Dodge'],
    ['L', 'Sprint'],
    ['Esc', 'Pause'],
    ['R', 'Restart']
  ]) {
    const item = document.createElement('span');
    item.style.whiteSpace = 'nowrap';
    const k = document.createElement('kbd');
    k.style.cssText =
      'padding:4px 7px;background:#233c44;color:#ffda9d;font:bold 14px system-ui;border-radius:5px';
    k.textContent = key;
    item.append(k, ' ' + action);
    desk.append(item);
  }
  document.body.append(desk);
  document.querySelector('nav').hidden = true;
  document.querySelector('aside').style.bottom = '0';
  desk.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
  });
  canvas.focus();
}
