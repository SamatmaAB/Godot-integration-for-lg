import { describe, it, expect, vi } from 'vitest';
import { desktopLayout } from '../scripts/desktop-layout.mjs';
import { fitPanel } from '../public/godot/web-shell.js';

describe('shared panel geometry', () => {
  it('tiles the desktop without crossing the taskbar or right edge', () => {
    expect(desktopLayout(5, undefined, [1920, 1008])).toEqual({
      width: 384,
      height: 1008,
      count: 5
    });
    expect(desktopLayout(5, undefined, [1920, 1008], true)).toEqual({
      width: 384,
      height: 954,
      count: 5,
      framed: true
    });
    expect(desktopLayout(5, 500, [1919, 1000]).width).toBe(383);
    expect(desktopLayout(5, 300, [1920, 1000]).width).toBe(300);
    expect(() => desktopLayout(5, 0, [1920, 1000])).toThrow();
  });
  it('keeps the canvas and sampling grid independent of the frame and render scale', () => {
    let resize = () => {
      throw Error('resize handler missing');
    };
    vi.stubGlobal('addEventListener', (_, cb) => {
      resize = cb;
    });
    vi.stubGlobal('innerWidth', 451);
    vi.stubGlobal('innerHeight', 1100);
    try {
      const canvas = /** @type {HTMLCanvasElement} */ ({ style: {}, width: 0, height: 0 });
      const density = fitPanel(canvas, { screenWidth: 384, screenHeight: 1008 }, 1, true);
      expect(canvas.style).toMatchObject({
        width: '384px',
        height: '1008px',
        left: '33px',
        top: '46px'
      });
      vi.stubGlobal('innerWidth', 300);
      resize();
      expect(canvas.style).toMatchObject({ width: '300px', height: '787.5px' });
      density(0.5);
      expect([canvas.width, canvas.height]).toEqual([192, 504]);
      expect(canvas.style.width).toBe('300px');
      const framed = /** @type {HTMLCanvasElement} */ ({ style: {} });
      vi.stubGlobal('innerWidth', 382);
      vi.stubGlobal('innerHeight', 955);
      fitPanel(framed, { screenWidth: 384, screenHeight: 954 }, 0.75, false, true);
      expect(framed.style).toEqual({ width: '382px', height: '955px' });
      expect([framed.width, framed.height]).toEqual([288, 716]);
      vi.stubGlobal('innerWidth', 380);
      vi.stubGlobal('innerHeight', 975);
      resize();
      expect(framed.style).toEqual({ width: '380px', height: '975px' });
      vi.stubGlobal('innerHeight', 955);
      vi.stubGlobal('innerWidth', 600);
      resize();
      expect(parseFloat(framed.style.width)).toBeCloseTo((384 * 955) / 954);
      expect(framed.style.position).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
