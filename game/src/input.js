// Keyboard and mouse, read every frame: WASD or arrows to move, Space or E or a
// click to gather / swing, number keys to craft, F to feed a fire, Q to eat a
// berry, P to pause, M to mute. Actions are edge-triggered — held keys do not
// repeat — while movement is a held direction.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let craftKey = null;
  let feed = false;
  let eat = false;
  let mouseX = 0;
  let mouseY = 0;
  let clicked = false;

  function onKeyDown(event) {
    if (event.code === 'Space') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (event.code === 'KeyE') { actions |= ACTION_CONFIRM; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyF') { feed = true; }
    else if (event.code === 'KeyQ') { eat = true; }
    else if (event.code === 'KeyM') { actions |= 4; } // mute toggle, read by main.js
    else if (/^Digit[1-6]$/.test(event.code)) { craftKey = event.code.slice(5); }
    else if (MOVE_KEYS[event.code]) { held.add(event.code); event.preventDefault(); }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    clicked = true;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);

  /** The held movement direction this frame, normalised. */
  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const [dx, dy] = MOVE_KEYS[code];
      x += dx;
      y += dy;
    }
    return { x, y };
  }

  /** Take this frame's one-shot actions, clearing them as they are read. */
  function take() {
    const taken = {
      actions, craft: craftKey, feed, eat,
      click: clicked, mouseX, mouseY,
    };
    actions = 0;
    craftKey = null;
    feed = false;
    eat = false;
    clicked = false;
    return taken;
  }

  return { direction, take };
}
