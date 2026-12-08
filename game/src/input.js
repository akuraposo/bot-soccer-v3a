// Keyboard + mouse input. Menus are clicked or driven with 1/2/3, Enter and Space;
// the match uses WASD/arrows to move, Space to shoot, X to pass, Shift to sprint.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;
export const ACTION_SPRINT = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let digit = 0;

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key === ' ' || e.key === 'Enter') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') actions |= ACTION_PAUSE;
    if (e.key === 'x' || e.key === 'X') actions |= ACTION_PASS;
    if (e.key >= '1' && e.key <= '3') digit = Number(e.key);
  };
  const up = (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const click = (e) => {
    const r = canvas.getBoundingClientRect();
    const sx = 1280 / r.width, sy = 720 / r.height;
    mouse.x = (e.clientX - r.left) * sx; mouse.y = (e.clientY - r.top) * sy;
    mouse.clicked = true; mouse.clickX = mouse.x; mouse.clickY = mouse.y;
    actions |= ACTION_CONFIRM;
  };
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (1280 / r.width);
    mouse.y = (e.clientY - r.top) * (720 / r.height);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', click);
  canvas.addEventListener('pointermove', move);

  return {
    takeActions() { const a = actions; actions = 0; return a; },
    takeDigit() { const d = digit; digit = 0; return d; },
    takeClick() { const c = mouse.clicked; if (c) mouse.clicked = false; return c ? { x: mouse.clickX, y: mouse.clickY } : null; },
    mouse() { return { x: mouse.x, y: mouse.y }; },
    direction() {
      let x = 0, y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x && y) { x *= 0.7071; y *= 0.7071; }
      return { x, y };
    },
    sprinting() { return keys.has('Shift'); },
    shooting() { return keys.has(' '); },
    isDown(k) { return keys.has(k); },
  };
}
