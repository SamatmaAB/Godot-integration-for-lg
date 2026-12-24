import { connect } from './transport.js';
const status = document.querySelector('aside');
const link = connect('controller', (message) => {
  status.textContent = message;
  status.hidden = !message;
});
const held = new Set(),
  keys = new Set();
const stick = document.getElementById('stick');
let pointer = null,
  x = 0,
  y = 0;
const map = {
  KeyJ: 'light',
  KeyK: 'heavy',
  ShiftLeft: 'block',
  KeyL: 'sprint',
  Space: 'dodge',
  Escape: 'pause',
  KeyR: 'restart',
  Enter: 'confirm'
};
function send(press = []) {
  const axis = (a, b) => Number(keys.has(a) || keys.has(b));
  link.send(
    [
      x || axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
      y || axis('KeyS', 'ArrowDown') - axis('KeyW', 'ArrowUp')
    ],
    [...held],
    press
  );
}
function action(id, down) {
  if (!id) return;
  document.getElementById(id).classList.toggle('down', down);
  if (down && ['block', 'light', 'heavy', 'sprint'].includes(id)) held.add(id);
  else held.delete(id);
  send(down ? [id] : []);
}
function move(dx, dy) {
  const length = Math.max(1, Math.hypot(dx, dy));
  x = dx / length;
  y = dy / length;
  stick.querySelector('b').style.transform = 'translate(' + x * 68 + '%,' + y * 68 + '%)';
}
function drag(event) {
  if (pointer !== event.pointerId) return;
  const r = stick.getBoundingClientRect();
  move(
    ((event.clientX - r.left) / r.width - 0.5) * 3,
    ((event.clientY - r.top) / r.height - 0.5) * 3
  );
}
stick.onpointerdown = (e) => {
  pointer = e.pointerId;
  stick.setPointerCapture(pointer);
  drag(e);
  send();
};
stick.onpointermove = drag;
stick.onlostpointercapture = (e) => {
  if (e.pointerId === pointer) {
    pointer = null;
    move(0, 0);
    send();
  }
};
for (const btn of document.querySelectorAll('button')) {
  btn.onpointerdown = (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    action(btn.id, true);
  };
  btn.onlostpointercapture = () => action(btn.id, false);
}
addEventListener('keydown', (e) => {
  if (!e.repeat) {
    keys.add(e.code);
    action(map[e.code], true);
  }
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  action(map[e.code], false);
});
function release() {
  keys.clear();
  held.clear();
  pointer = null;
  move(0, 0);
  for (const btn of document.querySelectorAll('button')) btn.classList.remove('down');
  send();
}
addEventListener('blur', release);
document.addEventListener('visibilitychange', release);
setInterval(() => {
  if (!document.hidden) send();
}, 40);
