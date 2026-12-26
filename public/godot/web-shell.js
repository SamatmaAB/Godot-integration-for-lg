/**
 * Preserve the physical panel shape while allowing a lighter backing buffer for a local rig.
 * @param {HTMLCanvasElement} canvas
 * @param {{screenWidth: number, screenHeight: number}} rig
 */
export function fitPanel(canvas, rig, scale = 1, desktopTile = false, framed = false) {
  canvas.width = Math.max(1, Math.round(rig.screenWidth * scale));
  canvas.height = Math.max(1, Math.round(rig.screenHeight * scale));
  function resize() {
    const fit = Math.min(
      innerWidth / rig.screenWidth,
      innerHeight / rig.screenHeight,
      desktopTile ? 1 : Infinity
    );
    // Absorb small frame metric differences without letterboxing a full row.
    // A manual resize still fits the shared camera aspect ratio.
    const flush =
      framed &&
      Math.abs(innerWidth - rig.screenWidth) <= 4 &&
      Math.abs(innerHeight - rig.screenHeight) <= 12;
    const width = flush ? innerWidth : rig.screenWidth * fit;
    const height = flush ? innerHeight : rig.screenHeight * fit;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    if (desktopTile) {
      // Match the integer offset used by the native clip even with odd gutters.
      canvas.style.position = 'fixed';
      canvas.style.left = Math.floor((innerWidth - width) / 2) + 'px';
      canvas.style.top = Math.floor((innerHeight - height) / 2) + 'px';
    }
  }
  addEventListener('resize', resize);
  resize();
  return (factor) => {
    canvas.width = Math.max(1, Math.round(rig.screenWidth * factor));
    canvas.height = Math.max(1, Math.round(rig.screenHeight * factor));
  };
}

/** @param {HTMLCanvasElement} canvas */
export function fitWindow(canvas, scale = 1) {
  function resize() {
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return (factor) => {
    scale = factor;
    resize();
  };
}

export async function loadGodot(executable) {
  const script = document.createElement('script');
  script.src = `${executable}.js`;
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = () => reject(new Error('Godot Web build missing. Run npm run build:godot.'));
    document.head.append(script);
  });
  const Engine = /** @type {any} */ (window).Engine;
  const missing = Engine.getMissingFeatures({ threads: false });
  if (missing.length) throw new Error(missing.join('. '));
  return Engine;
}
