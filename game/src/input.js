// Kestrel Reach — input. One job: keyboard and mouse, turned into game controls.
// WASD/arrows fly, Space scans, E harvests, click sets an autopilot target or
// selects a body, M toggles the map zoom, P pauses, R restarts, H toggles help.

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(), // keys pressed since last consume
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  };
  const up = (e) => input.keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });
  window.addEventListener('blur', () => input.keys.clear());
}

export function consumePressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

/** Read the current fly controls from the keyboard state. */
export function readControls(input) {
  const k = input.keys;
  const up = k.has('w') || k.has('arrowup');
  const down = k.has('s') || k.has('arrowdown');
  const left = k.has('a') || k.has('arrowleft');
  const right = k.has('d') || k.has('arrowright');
  return {
    thrust: up ? 1 : down ? -1 : 0,
    turn: (left ? -1 : 0) + (right ? 1 : 0),
  };
}
