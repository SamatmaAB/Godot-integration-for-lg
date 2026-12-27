import { title, storageKey } from './application.js';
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
const fit = role !== 'display';
async function start() {
  if (!['master', 'standalone', 'display'].includes(role) || ![0.25, 0.5, 0.75, 1].includes(scale))
    throw Error('Invalid role or scale');
  const executable = '../godot/build/game';
  const Engine = await loadGodot(executable);
  let rig = null,
    link = null,
    pressAction = null;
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
      pressAction = panelKeys(link, canvas);
    }
  }
  const resolutions = fit || params.has('play') ? [0.5, 0.75, 1, 1.5, 2] : [0.25, 0.5, 1];
  const defaultScale = fit ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const density = params.has('scale') ? scale : defaultScale;
  const resize = fit
    ? fitWindow(canvas, density)
    : fitPanel(canvas, rig, density, params.has('tile'), params.has('framed'));
  const resolution = document.getElementById('resolution');
  let current = density;
  resolution.textContent = Math.round(current * 100) + '%';
  resolution.onclick = () => {
    current = resolutions.find((s) => s > current) ?? resolutions[0];
    resize(current);
    resolution.textContent = Math.round(current * 100) + '%';
    canvas.focus();
  };
  const debug = params.has('debug');
  const presets = ['low', 'balanced', 'high'];
  const preferred = params.get('quality') ?? localStorage.getItem(storageKey);
  const quality = document.getElementById('quality');
  browser.lg = {
    role,
    background: role === 'master' && params.has('background'),
    sound: false,
    quality: role === 'master' ? 'low' : presets.includes(preferred) ? preferred : 'balanced',
    debug,
    config: () => JSON.stringify({ role, rig, fit, debug }),
    ...link,
    pressAction,
    keyboardPanel: !!pressAction,
    report: (data) => {
      if (debug) browser.lg.metrics = JSON.parse(data);
    }
  };
  quality.textContent = browser.lg.quality;
  quality.onclick = () => {
    const next = presets[(presets.indexOf(browser.lg.quality) + 1) % presets.length];
    browser.lg.quality = next;
    localStorage.setItem(storageKey, next);
    quality.textContent = next;
    canvas.focus();
  };
  addEventListener('keydown', (event) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'KeyG') quality.click();
    if (event.code === 'KeyV') resolution.click();
    if (event.code === 'KeyM') sound.click();
  });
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
  if (role === 'display' && params.has('keyboard')) document.querySelector('nav').hidden = true;
  let label;
  if (role === 'display') {
    const name = title + ' · ' + rig.screenId + ' / ' + rig.screens;
    const managed = params.has('tile') || params.has('framed');
    label = () => {
      document.title = managed ? name + ' [' + innerWidth + 'x' + innerHeight + ']' : name;
    };
    label();
    if (managed) addEventListener('resize', label);
  }
  // Align the windows before heavy first-use shader work blocks the page.
  await engine.startGame();
  label?.();
  if (role === 'standalone') document.title = title;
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
