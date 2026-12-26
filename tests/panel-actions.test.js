import { afterEach, it, expect, vi } from 'vitest';
import { panelKeys } from '../public/lg/keys.js';
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('shares held movement, ignores unfocused clicks and releases the panel on blur', () => {
  vi.useFakeTimers();
  const events = new Map(),
    send = vi.fn();
  let focus = true;
  vi.stubGlobal('window', { addEventListener: (name, fn) => events.set(name, fn) });
  vi.stubGlobal('document', { hidden: false, hasFocus: () => focus, addEventListener: vi.fn() });
  const press = panelKeys({ send }, { addEventListener: vi.fn() });
  events.get('keydown')({ code: 'KeyD', preventDefault: vi.fn() });
  press('confirm');
  expect(send).toHaveBeenLastCalledWith([1, 0], [], ['confirm']);
  press('unknown');
  expect(send).toHaveBeenCalledTimes(2);
  focus = false;
  events.get('blur')();
  press('confirm');
  expect(send).toHaveBeenCalledTimes(3);
  expect(send).toHaveBeenLastCalledWith([0, 0], [], []);
});
