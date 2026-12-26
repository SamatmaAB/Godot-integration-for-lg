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
    vi.stubGlobal('innerWidth', 450);
    vi.stubGlobal('innerHeight', 1100);
    try {
      const canvas = /** @type {HTMLCanvasElement} */ ({ style: {}, width: 0, height: 0 });
      const density = fitPanel(canvas, { screenWidth: 384, screenHeight: 1008 }, 1, true);
      expect(canvas.style).toEqual({ width: '384px', height: '1008px' });
      vi.stubGlobal('innerWidth', 300);
      resize();
      expect(canvas.style).toEqual({ width: '300px', height: '787.5px' });
      density(0.5);
      expect([canvas.width, canvas.height]).toEqual([192, 504]);
      expect(canvas.style.width).toBe('300px');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
