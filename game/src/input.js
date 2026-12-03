// Keyboard + mouse input
export function createInput(canvas, onStart) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  const input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Enter') onStart('start');
    if (e.code === 'KeyR') onStart('restart');
    if (e.code === 'Escape' || e.code === 'KeyP') onStart('pause');
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  // a key released while the window is unfocused never sends keyup: drop all input on blur
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    onStart('click', e);
  });
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  return {
    read(playerAngle) {
      let steer = 0;
      let throttle = 0;
      let brake = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) throttle = 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) brake = 1;
      if (mouse.down) {
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const want = Math.atan2(mouse.y - cy, mouse.x - cx);
        let diff = want - playerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 1.8));
        throttle = 1;
      }
      input.steer = steer;
      input.throttle = throttle;
      input.brake = brake;
      input.handbrake = keys.has('Space');
      return input;
    },
  };
}
