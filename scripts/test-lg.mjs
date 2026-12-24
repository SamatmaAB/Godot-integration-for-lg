import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { campaign } from './test-pass-flow.mjs';

const inject = `window.paintCount=0;
requestAnimationFrame(function count(){window.paintCount++;requestAnimationFrame(count)});
Object.defineProperty(window,'io',{configurable:true,set(io){
 Object.defineProperty(window,'io',{value:(...args)=>{
 const socket=window.testSocket=io(...args);
 const on=socket.on.bind(socket);
 let n=0;
 socket.on=(name,fn)=>on(name,name!=='frame'?fn:f=>{
 window.testFrame=f;
 if(!window.jitter)return fn(f);
 if(++n%13!==0)setTimeout(()=>fn(f),n*31%47);
 });
 return socket;
 }});
}})`;
const snapshot =
  '({...window.lg?.metrics,...window.lg?.stats, paintCount:window.paintCount, at:performance.now(), heap:performance.memory?.usedJSHeapSize})';
const metrics = (p) => p.eval(snapshot);
const phase = (p, name) => p.eval("window.lg?.metrics?.phase==='" + name + "'");
const send = (p, code, down) =>
  p.eval(
    `window.dispatchEvent(new KeyboardEvent('${down ? 'keydown' : 'keyup'}',{code:'${code}'}))`
  );

export async function testLG({ keys, open, screens, browser, output, until, delay }) {
  const pages = [];
  async function page(path) {
    const p = await open(path, false, inject);
    pages.push(p);
    return p;
  }
  async function capture(p, label) {
    const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, `lg-${screens}-${label}.png`), Buffer.from(data, 'base64'));
  }
  const scale = process.env.GODOT_TEST_SCALE || '.25';
  const opts =
    '&debug&scale=' +
    scale +
    (process.env.GODOT_QUALITY ? '&quality=' + process.env.GODOT_QUALITY : '');
  const cpu = async () =>
    (await browser.send('SystemInfo.getProcessInfo')).processInfo.reduce(
      (n, p) => n + p.cpuTime,
      0
    );
  try {
    if (screens === 1) {
      const solo = await page('/lg/?debug');
      await until(() => phase(solo, 'menu'), 'standalone menu', 18000);
      await capture(solo, 'solo');
      await solo.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13
      });
      await until(() => phase(solo, 'play'), 'local keyboard', 4000);
      await solo.close();
      pages.pop();
    }
    const master = await page('/lg/?role=master&background' + opts + '#key=' + keys.LG_MASTER_KEY);
    await until(() => phase(master, 'menu'), 'master', 40000);
    const displays = [];
    for (let i = 1; i <= screens; i++) {
      const p = await page('/lg/?role=display&keyboard&screen=' + i + opts);
      displays.push(p);
      await until(() => phase(p, 'menu'), 'display ' + i, 40000);
    }
    const center = displays[Math.floor(screens / 2)];
    await capture(center, 'menu');
    const pad = await page('/lg/controller.html#key=' + keys.LG_CONTROLLER_KEY);
    const windows = new Set(pages.map((p) => p.windowId));
    assert.equal(windows.size, screens + 2, 'separate master, panel and controller windows');
    console.log(windows.size, 'distinct Chrome windows');
    await until(
      () => pad.eval("window.testSocket?.connected&&document.querySelector('aside').hidden"),
      'controller',
      6000
    );
    await delay(300);
    const tap = async (code) => {
      await send(pad, code, true);
      await delay(90);
      await send(pad, code, false);
    };
    const touch = await pad.eval(
      "(()=>{const r=document.getElementById('confirm').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()"
    );
    await pad.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await pad.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
    await pad.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until(() => phase(center, 'play'), 'play', 6000);
    const start = performance.now();
    await send(pad, 'KeyD', true);
    await center.eval(`new Promise((resolve,reject)=>{
      const start=performance.now();
      function poll(){
        if(window.lg.metrics.x > -28.98)resolve(true);
        else if(performance.now()-start>6000)reject(Error('movement timeout'));
        else requestAnimationFrame(poll);
      }
      poll();
    })`);
    const inputPollMs = performance.now() - start;
    await delay(230);
    await send(pad, 'KeyD', false);
    // First-use shader compilation may trip the watchdog. Resume via the
    // controller before sampling. A pause inside the sample still fails.
    await delay(1100);
    if (await phase(master, 'paused')) {
      console.log('Initial stall, ms', (await metrics(master)).maxGap);
      await tap('Enter');
      await until(() => phase(center, 'play'), 'resume after warmup', 5000);
    }
    await Promise.all(displays.map((p) => p.eval('window.jitter=true')));
    const read = () => Promise.all([master, ...displays].map(metrics));
    let before, after, c, begin;
    const skew = [],
      interrupted = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      if (await phase(master, 'paused')) {
        await tap('Enter');
        await until(() => phase(master, 'play'), 'master resumed', 6000);
      }
      before = await read();
      c = await cpu();
      begin = performance.now();
      skew.length = 0;
      while (performance.now() - begin < 4500) {
        const times = (await Promise.all(displays.map(metrics))).map((m) => m.time);
        skew.push(Math.max(...times) - Math.min(...times));
        await delay(100);
      }
      after = await read();
      if (after[0].phase === 'play') break;
      interrupted.push(after[0].maxGap);
      console.log('Interrupted benchmark window', after[0].maxGap);
    }
    assert.equal(after[0].phase, 'play', 'benchmark requires active simulation');
    const seconds = (performance.now() - begin) / 1000;
    const result = {
      screens,
      scale,
      interrupted,
      seconds,
      inputPollMs,
      cpuCores: ((await cpu()) - c) / seconds,
      meanSkew: skew.reduce((a, b) => a + b) / skew.length,
      maxSkew: Math.max(...skew),
      samples: after.map((m, i) => ({
        ...m,
        animationFramesPerSecond:
          (1000 * (m.paintCount - before[i].paintCount)) / (m.at - before[i].at),
        hz: (m.tick - before[i].tick) / seconds,
        snapshots: (m.frames - before[i].frames) / seconds,
        bytesPerSec: (m.bytes - before[i].bytes) / seconds,
        holds: m.holds - before[i].holds
      }))
    };
    console.log(
      'FPS',
      result.samples.map((m) => m.fps),
      'mean skew',
      result.meanSkew
    );
    await Promise.all(displays.map((p) => p.eval('window.jitter=false')));
    await writeFile(join(output, 'sample.json'), JSON.stringify(result, null, 2));
    await Promise.all(displays.map((p, i) => capture(p, 'vista-' + (i + 1))));
    if (await phase(master, 'paused')) {
      await tap('Enter');
      await until(() => phase(center, 'play'), 'resume after capture', 5000);
    }
    await send(pad, 'KeyK', true);
    await until(
      async () => {
        if (await phase(master, 'paused')) await tap('Enter');
        return (await metrics(center)).clip === 'heavy';
      },
      'heavy attack',
      15000
    );
    await delay(480);
    await send(pad, 'KeyK', false);
    await delay(1100);
    // Wait for the watchdog and require a real controller resume before testing seat loss.
    for (let attempt = 0; attempt < 4; attempt++) {
      if (await phase(master, 'paused')) {
        console.log('Resuming after stall', (await metrics(master)).maxGap);
        await tap('Enter');
      }
      await delay(800);
      if ((await phase(master, 'play')) && (await phase(center, 'play'))) break;
    }
    await until(() => phase(master, 'play'), 'active authority', 6000);
    await until(() => phase(center, 'play'), 'active sample', 6000);
    if (process.env.GODOT_CAMPAIGN === '1') {
      result.campaign = await campaign({
        pad,
        center,
        displays,
        master,
        send,
        tap,
        metrics,
        capture,
        delay,
        until
      });
    }
    await pad.eval('testSocket.disconnect();true');
    await until(() => phase(center, 'paused'), 'controller disconnect pause', 5500);
    await delay(500);
    const paused = await Promise.all(displays.map(metrics));
    for (let i = 1; i < screens; i++)
      assert(Math.abs(paused[i - 1].screenX - paused[i].screenX - 1) < 0.002, 'seam');
    await capture(center, 'game');
    await center.eval('testSocket.disconnect();true');
    const lost = await metrics(center);
    const recovery = performance.now();
    await center.eval('testSocket.connect();true');
    await until(
      async () => (await metrics(center)).tick > lost.tick + 2,
      'display recovered',
      6000
    );
    result.recoveryPollMs = performance.now() - recovery;
    const old = (await metrics(center)).session;
    await master.eval(
      "Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));true"
    );
    await until(
      () => center.eval("!document.querySelector('aside').hidden"),
      'visibility suspension',
      5000
    );
    await master.eval(
      "delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));true"
    );
    await until(
      () => center.eval("document.querySelector('aside').hidden"),
      'visibility recovery',
      5000
    );
    await master.eval('testSocket.disconnect();true');
    await until(
      () => center.eval("!document.querySelector('aside').hidden"),
      'master disconnect',
      5000
    );
    await master.eval('testSocket.connect();true');
    await until(async () => (await metrics(center)).session !== old, 'session reset', 6000);
    await writeFile(
      join(output, `lg-${screens}-${after[1].delay}.json`),
      JSON.stringify(result, null, 2)
    );
    console.log('LG checks passed, reconnect poll ms', result.recoveryPollMs);
  } catch (error) {
    for (const p of pages)
      console.log(
        await p
          .eval(
            "[document.querySelector('aside')?.textContent,window.lg?.metrics,window.lg?.stats,document.hidden]"
          )
          .catch(() => null)
      );
    throw error;
  } finally {
    for (const p of pages) await p.close();
  }
}
