// SALTBOUND — input. One file, one job: keyboard and mouse, turned into the
// small set of intents the game understands. Nothing here knows the rules.
export function createInput(canvas) {
  const input = {
    left: false, right: false, up: false, down: false,
    mouseX: 0, mouseY: 0, clicked: null, rightClicked: false,
    pressedKeys: new Set(),
  };
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    input.pressedKeys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    input.pressedKeys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    if (e.button === 2) input.rightClicked = true;
    else input.clicked = { x, y, button: e.button };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = false;
  });
  return input;
}

export function consumeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}

export function consumeRightClick(input) {
  const r = input.rightClicked;
  input.rightClicked = false;
  return r;
}

export function consumeKey(input, code) {
  if (!input.pressedKeys.has(code)) return false;
  input.pressedKeys.delete(code);
  return true;
}
