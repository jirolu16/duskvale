// Keyboard and mouse, gathered in one place: `keys` holds what is down,
// `pressed` what went down this frame, and the mouse carries a click the
// game loop consumes exactly once.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const pos = toCanvas(e);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const pos = toCanvas(e);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /** Take the pending click, if there is one; each click is read once. */
  input.consumeClick = function consumeClick() {
    const was = input.mouse.clicked;
    input.mouse.clicked = false;
    return was;
  };

  /** Take a key's single press, if it happened since the last frame. */
  input.consumePress = function consumePress(code) {
    const was = input.pressed.has(code);
    input.pressed.delete(code);
    return was;
  };

  /** Clear per-frame state once the game loop has read it. */
  input.endFrame = function endFrame() {
    input.pressed.clear();
    input.mouse.clicked = false;
  };

  return input;
}
