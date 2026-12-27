import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function testLG({ keys, open, screens, output, until, delay }) {
  const pages = [];
  const add = async (url) => {
    const p = await open(url);
    pages.push(p);
    return p;
  };
  const sample = (p) => p.eval('window.lg?.metrics && ({...window.lg.stats,...window.lg.metrics})');
  try {
    await add('/lg/?role=master&background&scale=0.25#key=' + keys.LG_MASTER_KEY);
    const displays = [];
    for (let id = 1; id <= screens; id++) {
      const p = await add(
        '/lg/?role=display&fit=window&keyboard&play&debug&scale=0.25&screen=' +
          id +
          '#key=' +
          keys.LG_CONTROLLER_KEY
      );
      displays.push(p);
      await until(async () => (await sample(p))?.tick > 4, 'Orbit display ' + id, 120000);
    }
    const outer = displays.at(-1);
    const middle = displays[Math.floor(screens / 2)];
    for (const [i, panel] of displays.entries()) {
      const width = [390, 398, 450, 368, 306][i % 5];
      await panel.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: i === 3 ? 945 : 950,
        deviceScaleFactor: 1,
        mobile: false
      });
    }
    await until(
      async () =>
        (
          await Promise.all(
            displays.map((panel) =>
              panel.eval(
                "(() => {const c=document.querySelector('canvas'),r=c.getBoundingClientRect(); return c.width===270 && c.height===480 && Math.abs(r.width/r.height-9/16)<0.0001 && r.width<=innerWidth+0.1 && r.height<=innerHeight+0.1})()"
              )
            )
          )
        ).every(Boolean),
      'shared projection after different window resizes'
    );
    const previous = await sample(outer);
    await until(async () => Math.abs((await sample(outer)).x - previous.x) > 0.15, 'moving prism');
    const press = async (p, code) => {
      await p.send('Page.bringToFront');
      await delay(300);
      for (const type of ['keyDown', 'keyUp'])
        await p.send('Input.dispatchKeyEvent', {
          type,
          key: code,
          code,
          windowsVirtualKeyCode: code === 'Enter' ? 13 : 27
        });
    };
    const all = async (fn) =>
      (await Promise.all(displays.map(sample))).every(
        (s) => s?.session === previous.session && s.count === 1 && fn(s)
      );
    await press(outer, 'Enter');
    await until(() => all((s) => s.direction === -1), 'reversed from outer panel', 10000);
    await press(middle, 'Escape');
    await until(() => all((s) => s.paused), 'pause after switching focus', 10000);
    const paused = await sample(outer);
    await outer.send('Page.reload', { ignoreCache: true });
    await until(async () => {
      const m = await sample(outer).catch(() => null);
      return (
        m?.session === paused.session &&
        m.tick > paused.tick + 5 &&
        m.paused &&
        m.direction === -1 &&
        Math.abs(m.x - paused.x) < 0.001
      );
    }, 'restored prism on reload');
    await press(outer, 'Escape');
    await until(() => all((s) => !s.paused), 'resume from reloaded panel', 10000);
    await until(async () => Math.abs((await sample(middle)).x) < 1, 'prism at centre');
    const { data } = await middle.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, 'orbit-' + screens + '.png'), Buffer.from(data, 'base64'));
    console.log(
      'Orbit passed:',
      screens,
      'displays, motion, focus, reverse, pause, reload and resume.'
    );
  } finally {
    for (const page of pages) await page.close();
  }
}
