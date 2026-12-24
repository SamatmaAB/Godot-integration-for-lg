import { fitPanel, fitWindow, loadGodot } from '../godot/web-shell.js';
import { readRigConfig } from '../godot/rig-config.js';
import { connect } from './transport.js';

const canvas = document.querySelector('canvas');
const notice = document.querySelector('aside');
const params = new URLSearchParams(location.search);
const browser = /** @type {any} */ (window);
const status = (message) => {
  notice.textContent = message;
  notice.hidden = !message;
};
const role = params.get('role') ?? 'standalone';
const scale = Number(params.get('scale') ?? 1);
const fit = role !== 'display' || params.get('fit') === 'window';
async function start() {
  if (!['master', 'standalone', 'display'].includes(role) || ![0.25, 0.5, 1].includes(scale))
    throw Error('Invalid role or scale');
  const executable = '../godot/build/aquarium';
  const Engine = await loadGodot(executable);
  let rig = null,
    link = null;
  if (role !== 'standalone') {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/socket.io/socket.io.js';
      script.onload = resolve;
      script.onerror = () => reject(Error('Socket.IO unavailable'));
      document.head.append(script);
    });
    if (role === 'display') {
      const { CONFIG } = await import('../common/config.js');
      // A local rehearsal may retile a running session without resetting its master.
      const count = params.get('screens');
      const geometry =
        count === null
          ? CONFIG
          : {
              ...CONFIG,
              WORLD_WIDTH: Number(count) * CONFIG.SCREEN_WIDTH
            };
      rig = readRigConfig(geometry, params.get('screen'));
    }
    const keyboard = role === 'display' && params.has('play');
    link = connect(role, status, keyboard);
    if (keyboard) {
      const { panelKeys } = await import('./keys.js');
      panelKeys(link, canvas);
    }
  }
  if (fit) fitWindow(canvas, scale);
  else fitPanel(canvas, rig, scale);
  browser.liquidGalaxyMode = params.has('example') ? 'example' : 'pass';
  const debug = params.has('debug');
  browser.lg = {
    role,
    sound: false,
    debug,
    config: () => JSON.stringify({ role, rig, fit, debug }),
    ...link,
    report: (data) => {
      if (debug) browser.lg.metrics = JSON.parse(data);
    }
  };
  const sound = document.getElementById('sound');
  sound.onclick = () => {
    browser.lg.sound = !browser.lg.sound;
    sound.textContent = browser.lg.sound ? 'Sound on' : 'Sound off';
    canvas.focus();
  };
  document.getElementById('full').onclick = () => document.documentElement.requestFullscreen();
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    status('Graphics lost · waiting for WebGL recovery');
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  const engine = new Engine({ canvas, canvasResizePolicy: 0, executable });
  await engine.startGame();
  if (role === 'display' && params.has('keyboard')) document.querySelector('nav').hidden = true;
  if (role === 'display') document.title = 'Stone Pass · ' + rig.screenId + ' / ' + rig.screens;
  if (role === 'master' && params.has('keyboard')) {
    const { keyboardDesk } = await import('./keyboard.js');
    keyboardDesk();
  }
  if (role === 'standalone') status('');
  canvas.focus();
}
start().catch((error) => {
  status(error.message);
  console.error(error);
});
