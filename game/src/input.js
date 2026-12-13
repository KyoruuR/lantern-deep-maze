// Keyboard + mouse + touch, normalised into held directions and one-shot taps.
export function createInput(canvas, toCell) {
  const held = new Set();
  const taps = [];
  let clickCell = null, swipeDir = null, touchStart = null;

  const KEYMAP = {
    ArrowUp: 'north', KeyW: 'north', ArrowDown: 'south', KeyS: 'south',
    ArrowLeft: 'west', KeyA: 'west', ArrowRight: 'east', KeyD: 'east',
  };
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { held.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') held.add('sprint');
    if (!e.repeat) taps.push(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) held.delete(KEYMAP[e.code]);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') held.delete('sprint');
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    touchStart = { px, py };
    clickCell = toCell(px, py);
    taps.push('Pointer');
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!touchStart) return;
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const dx = px - touchStart.px, dy = py - touchStart.py;
    if (Math.hypot(dx, dy) > 36) {
      swipeDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
      clickCell = null;
    }
    touchStart = null;
  });
  return {
    held,
    takeTaps() { return taps.splice(0, taps.length); },
    takeClick() { const c = clickCell; clickCell = null; return c; },
    takeSwipe() { const s = swipeDir; swipeDir = null; return s; },
    clear() { held.clear(); taps.length = 0; clickCell = null; swipeDir = null; },
  };
}
