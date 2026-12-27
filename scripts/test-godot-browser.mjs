import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { testLG } from './test-lg.mjs';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const output = resolve(process.env.GODOT_TEST_OUTPUT || '.local-godot/browser');
const port = Number(process.env.GODOT_TEST_PORT || 43874);
const origin = `http://localhost:${port}`;
const messages = new Set();
await mkdir(output, { recursive: true });

async function until(check, label, timeout = 45000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) {
      console.log('OK', label);
      return result;
    }
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function launch(executable, params, options) {
  const child = spawn(executable, params, { ...options, windowsHide: true });
  child.on('error', (error) => messages.add(error.message));
  return child;
}

async function stop(child) {
  if (child.exitCode !== null || !child.pid) return;
  const stopped = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await stopped;
}

async function protocol(url, label = 'browser') {
  const socket = new WebSocket(url);
  const pending = new Map();
  const listeners = new Map();
  let next = 0;

  socket.addEventListener('message', ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (method) listeners.get(method)?.(params);
    if (!pending.has(id)) return;
    const request = pending.get(id);
    pending.delete(id);
    if (error) request.reject(new Error(error.message));
    else request.resolve(result);
  });
  socket.addEventListener('close', ({ code }) => {
    for (const request of pending.values())
      request.reject(new Error(label + ' closed during ' + request.method + ' (' + code + ')'));
    pending.clear();
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  return {
    on: (event, handler) => listeners.set(event, handler),
    close: () => socket.close(),
    send(method, params) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        if (socket.readyState !== WebSocket.OPEN) return reject(Error('Closed browser: ' + method));
        const timer = setTimeout(
          () => {
            pending.delete(id);
            reject(Error(label + ' timed out during ' + method));
          },
          method === 'Runtime.evaluate' ? 90000 : 30000
        );
        pending.set(id, {
          method,
          resolve: (data) => {
            clearTimeout(timer);
            resolve(data);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          }
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
  };
}

const profile = await mkdtemp(join(output, 'chrome-'));
const chrome = launch(
  process.env.CHROME_BIN || 'chromium',
  [
    ...(process.env.GODOT_TEST_VISIBLE === '1' ? [] : ['--headless']),
    '--enable-unsafe-swiftshader',
    ...(process.env.GODOT_TEST_GPU === 'hardware' ? [] : ['--use-angle=swiftshader']),
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`
  ],
  { stdio: ['ignore', 'ignore', 'ignore'] }
);

const metrics = (width, height) => ({ width, height, deviceScaleFactor: 1, mobile: false });

async function openPage(browser, endpoint, path, preload = '') {
  const screen = Number(new URL(path, origin).searchParams.get('screen'));
  const controller = path.includes('controller.html');
  const bounds = screen
    ? { left: 320 * screen, top: 0, width: 320, height: 640 }
    : { left: 0, top: controller ? 320 : 0, width: 320, height: 320 };
  const { targetId } = await browser.send('Target.createTarget', {
    url: 'about:blank',
    ...(process.env.GODOT_TEST_VISIBLE === '1' ? bounds : {}),
    newWindow: true
  });
  try {
    const targets = await (await fetch(endpoint + '/json/list')).json();
    const tool = await protocol(
      targets.find(({ id }) => id === targetId).webSocketDebuggerUrl,
      screen ? 'display ' + screen : controller ? 'controller' : 'game'
    );
    tool.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) =>
      messages.add(`${path}: ${e.exception?.description || e.text}`)
    );
    tool.on('Runtime.consoleAPICalled', ({ type, args }) => {
      if (['error', 'warning'].includes(type) || process.env.GODOT_TEST_VERBOSE) {
        messages.add(
          `${path} [${type}]: ${args.map((arg) => arg.value || arg.description).join(' ')}`
        );
      }
    });
    tool.on('Log.entryAdded', ({ entry }) => {
      if (['error', 'warning'].includes(entry.level) && !entry.url?.endsWith('/favicon.ico')) {
        messages.add(`${path} [${entry.level}]: ${entry.text}`);
      }
    });
    await tool.send('Runtime.enable');
    await tool.send('Log.enable');
    await tool.send('Page.enable');
    const scale =
      screen && path.startsWith('/lg/') ? Number(process.env.GODOT_TEST_SCALE || 0.25) : 0.25;
    await tool.send('Emulation.setDeviceMetricsOverride', metrics(1080 * scale, 1920 * scale));
    if (preload) await tool.send('Page.addScriptToEvaluateOnNewDocument', { source: preload });
    await tool.send('Page.navigate', { url: origin + path });
    await tool.send('Page.bringToFront');
    const { windowId } = await browser.send('Browser.getWindowForTarget', { targetId });
    return {
      windowId,
      send: tool.send,
      async eval(expression) {
        const response = await tool.send('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true
        });
        if (response.exceptionDetails) {
          throw new Error(
            response.exceptionDetails.exception?.description || response.exceptionDetails.text
          );
        }
        return response.result.value;
      },
      async close() {
        await browser.send('Target.closeTarget', { targetId });
        tool.close();
      }
    };
  } catch (error) {
    await browser.send('Target.closeTarget', { targetId });
    throw error;
  }
}

async function runRig(screens, run) {
  assert([1, 3, 5, 7].includes(screens));
  const keys = { LG_MASTER_KEY: randomUUID(), LG_CONTROLLER_KEY: randomUUID() };
  const server = launch(process.execPath, ['server/index.js', String(port)], {
    env: { ...process.env, ...keys, SCREENS: String(screens) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  let started = false;
  server.stdout.on('data', (chunk) => {
    started ||= chunk.includes('LG Starter Kit running');
  });
  try {
    await until(() => started, 'Express', 30000);
    const wasm = await fetch(origin + '/godot/build/game.wasm', { method: 'HEAD' });
    assert.equal(wasm.headers.get('content-type'), 'application/wasm');
    await run(keys);
  } finally {
    await stop(server);
  }
}

try {
  const debuggerPort = await until(
    async () =>
      (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split(
        /\r?\n/
      )[0],
    'Chrome debugging port',
    15000
  );
  const endpoint = `http://127.0.0.1:${debuggerPort}`;
  const version = await (await fetch(endpoint + '/json/version')).json();
  console.log(version.Browser);
  const browser = await protocol(version.webSocketDebuggerUrl);
  const open = (path, preload) => openPage(browser, endpoint, path, preload);
  const mode = process.argv[2];
  try {
    if (mode === 'lg') {
      const { gpu } = await browser.send('SystemInfo.getInfo');
      console.log(gpu.auxAttributes.glRenderer);
      for (const run of (process.argv[3] ?? '1').split(',')) {
        const [screens, buffer] = run.split('@').map(Number);
        if (Number.isFinite(buffer)) process.env.LG_DELAY = String(buffer);
        await runRig(screens, (keys) => testLG({ keys, open, screens, output, until, delay }));
      }
    } else throw Error('Unknown test mode');
  } finally {
    browser.close();
  }
} finally {
  await stop(chrome);
  for (const message of messages)
    console.error(message.replace(/#key=[^\s:]+/g, '#key=[redacted]'));
  if (
    [...messages].some((message) =>
      /SCRIPT ERROR|WebGL context lost|Uncaught|failed to fetch/i.test(message)
    )
  ) {
    process.exitCode = 1;
  }
}
