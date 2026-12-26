import { alignDesktop, desktopLayout } from './desktop-layout.mjs';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const count = Number(process.argv[2] ?? 3);
const keyboard = process.argv.includes('--keyboard');
const port = Number(process.env.PORT ?? 3000);
const chrome =
  process.env.CHROME_BIN ||
  (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : 'chromium');
if (!existsSync('public/godot/build/game.wasm')) throw Error('Run npm run build:godot first');
if (!Number.isInteger(count) || count < 1 || count > 12) throw Error('Choose 1 to 12 screens');
const requested = process.env.PANEL_WIDTH ? Number(process.env.PANEL_WIDTH) : undefined;
if (requested !== undefined && (!Number.isSafeInteger(requested) || requested <= 0))
  throw Error('Invalid PANEL_WIDTH');
let layout;
const framed = process.argv.includes('--windowed');
if (keyboard && process.platform === 'win32') {
  try {
    layout = desktopLayout(count, requested, undefined, framed);
  } catch (error) {
    console.warn('Desktop sizing unavailable. Using framed panels.', error.message);
  }
}
const width = layout?.width ?? requested ?? (keyboard ? Math.floor(1280 / count) : 320);
const height = layout?.height ?? 620;
const desktopProfile = layout ? mkdtempSync(join(tmpdir(), 'lg-panels-')) : null;
const master = randomUUID(),
  controller = randomUUID();
const server = spawn(process.execPath, ['server/index.js', String(port)], {
  env: {
    ...process.env,
    SCREENS: String(count),
    // Loopback desktop views need less jitter buffering than remote panels.
    ...(layout ? { LG_DELAY: process.env.LG_DELAY ?? '55' } : {}),
    ...(keyboard ? { SCREEN_WIDTH: String(width), SCREEN_HEIGHT: String(height) } : {}),
    LG_MASTER_KEY: master,
    LG_CONTROLLER_KEY: controller
  },
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true
});
const origin = 'http://localhost:' + port + '/lg/';
let authority;
server.once('exit', () => authority?.kill());
let listening = false;
server.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  listening ||= chunk.includes('LG Starter Kit running');
});
const stop = () => {
  authority?.kill();
  if (!server.killed) server.kill();
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit());
try {
  for (let i = 0; i < 60; i++) {
    await delay(150);
    if (server.exitCode !== null) throw Error('Server failed to start');
    if (listening) break;
    if (i === 59) throw Error('Server startup timeout');
  }
  let desktopOwner;
  function open(path, x, y, w, h) {
    const child = spawn(
      chrome,
      [
        ...(desktopProfile
          ? [
              '--user-data-dir=' + desktopProfile,
              '--no-first-run',
              '--no-default-browser-check',
              '--force-device-scale-factor=1',
              '--disable-background-timer-throttling',
              '--disable-renderer-backgrounding',
              '--disable-backgrounding-occluded-windows'
            ]
          : []),
        '--new-window',
        '--window-position=' + x + ',' + y,
        '--window-size=' + w + ',' + h,
        '--app=' + origin + path
      ],
      { detached: true, stdio: 'ignore' }
    );
    child.on('error', (error) => {
      console.error('Set CHROME_BIN', error.message);
      stop();
    });
    desktopOwner ??= child.pid;
    child.unref();
  }
  if (keyboard) {
    const profile = mkdtempSync(join(tmpdir(), 'lg-master-'));
    authority = spawn(
      chrome,
      [
        '--headless',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
        '--window-size=320,240',
        '--user-data-dir=' + profile,
        origin + '?role=master&background&scale=0.5#key=' + master
      ],
      { stdio: 'ignore', windowsHide: true }
    );
    authority.once('error', (error) => {
      console.error(error.message);
      stop();
    });
    authority.once('exit', () => {
      if (!server.killed) console.error('Background Chrome master exited.');
    });
    for (let i = 0; i < count; i++) {
      open(
        '?role=display&keyboard&play&' +
          (layout ? (framed ? 'framed&' : 'tile&') : '') +
          (layout && count >= 3 ? 'scale=0.75&' : '') +
          (layout && count >= 5 ? 'quality=low&' : '') +
          'screen=' +
          (i + 1) +
          '#key=' +
          controller,
        i * width - 7,
        0,
        layout ? (framed ? width + 16 : Math.max(440, width + 48)) : width + 14,
        layout ? height + (framed ? 62 : 120) : height + 48
      );
      if (i === 0) await delay(1000);
    }
    if (layout && desktopOwner) {
      try {
        console.log(alignDesktop(desktopOwner, layout));
      } catch (error) {
        console.warn(
          'Could not finish desktop alignment. Check the visible windows.',
          error.message
        );
      }
    }
  } else {
    open('?role=master#key=' + master, 0, 0, 320, 320);
    await delay(600);
    open('controller.html#key=' + controller, 0, 320, 320, 320);
    for (let i = 0; i < count; i++)
      open('?role=display&scale=0.25&screen=' + (i + 1), 320 + i * width, 0, width, 640);
    console.log('Controller link (private): ' + origin + 'controller.html#key=' + controller);
  }
  console.log(
    keyboard
      ? 'Click any display to use the keyboard. Ctrl+C stops the session.'
      : 'Keep the master visible. Press Ctrl+C to stop the server.'
  );
} catch (error) {
  stop();
  throw error;
}
