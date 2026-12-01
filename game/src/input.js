// Keyboard and mouse: WASD or arrows thrust the drone, the mouse aims, click or Space fires.
// Enter / R confirms on the title and game-over screens, P pauses, M mutes. Every action is an
// edge: holding a key never re-fires a confirm, and the loop drains the queue once a frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_FIRE = 8;

const CONFIRM_KEYS = new Set(['Enter', ' ', 'r', 'R']);
const PAUSE_KEYS = new Set(['p', 'P']);
const MUTE_KEYS = new Set(['m', 'M']);
const FIRE_KEYS = new Set([' ']);
const THRUST_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
]);

export function createInput(canvas) {
  const keys = new Set();
  const queue = [];
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  function enqueue(action) {
    if (!queue.includes(action)) queue.push(action);
  }

  function onKeyDown(event) {
    if (THRUST_KEYS.has(event.key) || event.key === ' ') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key);
    if (CONFIRM_KEYS.has(event.key)) enqueue(ACTION_CONFIRM);
    if (PAUSE_KEYS.has(event.key)) enqueue(ACTION_PAUSE);
    if (MUTE_KEYS.has(event.key)) enqueue(ACTION_MUTE);
    if (FIRE_KEYS.has(event.key)) enqueue(ACTION_FIRE);
  }

  function onKeyUp(event) {
    keys.delete(event.key);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    onMouseMove(event);
    mouseDown = true;
    enqueue(ACTION_FIRE);
  }

  function onMouseUp(event) {
    if (event.button === 0) mouseDown = false;
  }

  function onBlur() {
    keys.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Thrust direction this frame, as a unit vector (or 0,0 when no key is held). */
    thrust() {
      let x = 0;
      let y = 0;
      if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) x += 1;
      if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** Aim point in canvas pixels: where the mouse is, or straight ahead when it never moved. */
    aim() {
      return { x: mouseX, y: mouseY, moved: mouseX !== 0 || mouseY !== 0 };
    },
    firing() {
      return mouseDown || keys.has(' ');
    },
    /** Take and clear every action queued since the last frame. */
    takeActions() {
      let actions = 0;
      while (queue.length > 0) actions |= queue.shift();
      return actions;
    },
  };
}
