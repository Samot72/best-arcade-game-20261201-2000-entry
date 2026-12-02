// Keyboard + mouse, read once per frame. Movement keys are held state; the confirm,
// pause and mute keys are edge-triggered actions the loop consumes with takeActions().
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const MOVE_KEYS = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let queuedActions = 0;
  let mouseX = VIEW.width / 2;
  let mouseY = VIEW.height / 2 - 120;
  let mouseDown = false;
  let firingKey = false;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function onKeyDown(event) {
    if (event.code === 'Space' || event.code === 'Enter') {
      queuedActions |= ACTION_CONFIRM;
      firingKey = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      queuedActions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      queuedActions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      queuedActions |= ACTION_RESTART;
    }
    keys.add(event.code);
    if (MOVE_KEYS[event.code]) event.preventDefault();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'Space' || event.code === 'Enter') firingKey = false;
  }

  function onMouseMove(event) {
    const p = toGameCoords(event);
    mouseX = p.x;
    mouseY = p.y;
  }

  function onMouseDown(event) {
    const p = toGameCoords(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    queuedActions |= ACTION_CONFIRM;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  function onBlur() {
    keys.clear();
    mouseDown = false;
    firingKey = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  // Touch: drag to move, the ship fires at the touch point.
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const t = event.touches[0];
    const p = toGameCoords(t);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    queuedActions |= ACTION_CONFIRM;
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const t = event.touches[0];
    const p = toGameCoords(t);
    mouseX = p.x;
    mouseY = p.y;
  }, { passive: false });
  canvas.addEventListener('touchend', () => { mouseDown = false; });

  return {
    /** Normalised movement vector from WASD / arrow keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Where the player is aiming (the mouse, in game coordinates). */
    aim() {
      return { x: mouseX, y: mouseY };
    },
    /** True while the fire button or Space is held. */
    get firing() {
      return mouseDown || firingKey;
    },
    /** Edge-triggered actions since the last call; calling clears them. */
    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },
  };
}
