// Golden Boot — keyboard + mouse input. Movement keys feed a vector each
// frame; discrete actions (kick charge/release, tackle, pause…) are queued
// as events main.js interprets against the current screen.
export function createInput(canvas, toGameCoords) {
  const keys = new Set();
  const queue = [];
  const MOVE = {
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
  };

  window.addEventListener('keydown', (e) => {
    if (MOVE[e.code] || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyK') queue.push('kick-down');
    else if (e.code === 'KeyE' || e.code === 'KeyJ') queue.push('tackle');
    else if (e.code === 'KeyQ') queue.push('switch');
    else if (e.code === 'KeyP' || e.code === 'Escape') queue.push('pause');
    else if (e.code === 'KeyM') queue.push('mute');
    else if (e.code === 'KeyR') queue.push('restart');
    else if (e.code === 'Enter') queue.push('confirm');
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') queue.push('left');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') queue.push('right');
    else if (e.code === 'Digit1') queue.push('diff-0');
    else if (e.code === 'Digit2') queue.push('diff-1');
    else if (e.code === 'Digit3') queue.push('diff-2');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space' || e.code === 'KeyK') queue.push('kick-up');
  });
  window.addEventListener('blur', () => { keys.clear(); queue.push('blur'); });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGameCoords(e);
    queue.push({ type: 'click', x: p.x, y: p.y });
  });

  return {
    vector() {
      let x = 0, y = 0;
      for (const code of keys) if (MOVE[code]) { x += MOVE[code][0]; y += MOVE[code][1]; }
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      return { x, y, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') };
    },
    drain() { return queue.splice(0, queue.length); },
  };
}
