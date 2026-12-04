// Keyboard + mouse. Tracks held keys, turns canvas clicks into world
// coordinates, and hands discrete actions (scan / harvest / pause) to the
// game through callbacks so this module never owns game state.

export function createInput(canvas, hooks) {
  const keys = { up: false, down: false, left: false, right: false };
  const pressed = new Set();

  function keyName(e) {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') return 'up';
    if (k === 's' || k === 'arrowdown') return 'down';
    if (k === 'a' || k === 'arrowleft') return 'left';
    if (k === 'd' || k === 'arrowright') return 'right';
    return null;
  }

  function onKeyDown(e) {
    const dir = keyName(e);
    if (dir) {
      keys[dir] = true;
      e.preventDefault();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); if (!pressed.has(' ')) hooks.onScan(); pressed.add(' '); }
    else if (k === 'e') { if (!pressed.has('e')) hooks.onHarvest(); pressed.add('e'); }
    else if (k === 'p') { if (!pressed.has('p')) hooks.onPause(); pressed.add('p'); }
    else if (k === 'm') { if (!pressed.has('m')) hooks.onMute(); pressed.add('m'); }
    else if (k === 'r') { if (!pressed.has('r')) hooks.onRestart(); pressed.add('r'); }
    else if (k === 'enter') { if (!pressed.has('enter')) hooks.onConfirm(); pressed.add('enter'); }
  }

  function onKeyUp(e) {
    const dir = keyName(e);
    if (dir) keys[dir] = false;
    pressed.delete(e.key.toLowerCase());
  }

  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    hooks.onClick(sx, sy);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    keys,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('click', onClick);
    },
  };
}
