// Neon Apex GP entry point: fixed-step loop, camera, shot staging
import { STEP, TOTAL_LAPS, WORLD } from './config.js';
import { createWorld } from './world.js';
import { buildTrackLayer } from './track-layer.js';
import { drawWorld } from './render.js';
import { hudScale, titleBase } from './hud.js';
import { createInput } from './input.js';
import { ageParticles, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shotName = params.get('shot');

const world = createWorld(seed);
const trackLayer = buildTrackLayer(world.track, world.rand);
let screen = 'title';
let camMode = 'follow';
let paused = false;
let announcedLap = 1;

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  camMode = staged.camMode;
}

function startRace() {
  if (screen === 'title' || screen === 'finish') {
    world.reset();
    announcedLap = 1;
    paused = false;
    screen = 'race';
    camMode = 'follow';
    status.textContent = 'Race started. Three laps.';
  }
}

const input = createInput(canvas, (action, event) => {
  if (shotName) return;
  if (action === 'restart') {
    world.reset();
    announcedLap = 1;
    paused = false;
    screen = 'race';
    status.textContent = 'Race started. Three laps.';
    return;
  }
  if (action === 'pause') {
    if (screen === 'race') {
      paused = !paused;
      status.textContent = paused ? 'Paused.' : 'Race resumed.';
    }
    return;
  }
  if (action === 'click' && screen === 'title') {
    const s = hudScale(window.innerWidth, window.innerHeight);
    const w = window.innerWidth / s;
    const h = window.innerHeight / s;
    const vx = event.clientX / s;
    const vy = event.clientY / s;
    const bx = w / 2 - 130;
    const by = titleBase(h) + 132;
    if (vx >= bx && vx <= bx + 260 && vy >= by && vy <= by + 54) startRace();
    return;
  }
  if (action === 'start') startRace();
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let acc = 0;

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const player = world.cars[0];
  // keep stepping on the finish screen so rival cars still complete the race
  if (!shotName && (screen === 'race' || screen === 'finish') && !paused) {
    acc += dt;
    while (acc >= STEP) {
      world.step(STEP, input.read(player.angle));
      ageParticles(world, STEP);
      acc -= STEP;
    }
    if (screen === 'race' && player.lap !== announcedLap) {
      announcedLap = player.lap;
      status.textContent = `Lap ${player.lap} of ${TOTAL_LAPS}. Position ${world.positionOf(player)}.`;
    }
    if (screen === 'race' && world.phase === 'finish') screen = 'finish';
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  let camX = player.x;
  let camY = player.y;
  let zoom = Math.max(0.55, Math.min(1.05, Math.min(w / 1150, h / 760)));
  if (camMode === 'overview') {
    camX = WORLD.width / 2;
    camY = WORLD.height / 2;
    zoom = Math.min(w / (WORLD.width + 120), h / (WORLD.height + 120));
  } else if (camMode === 'start') {
    const s0 = world.track.segments[0];
    camX = s0.ax + 60;
    camY = s0.ay;
    zoom = Math.max(0.8, Math.min(1.15, w / 1050));
  } else {
    camX = player.x + player.vx * 0.35;
    camY = player.y + player.vy * 0.35;
    const spd = Math.hypot(player.vx, player.vy);
    zoom *= 1 - Math.min(0.15, (spd / 560) * 0.15);
  }
  if (camMode !== 'overview') {
    const halfW = w / 2 / zoom;
    const halfH = h / 2 / zoom;
    camX = halfW * 2 >= WORLD.width ? WORLD.width / 2 : Math.max(halfW - 90, Math.min(WORLD.width - halfW + 90, camX));
    camY = halfH * 2 >= WORLD.height ? WORLD.height / 2 : Math.max(halfH - 90, Math.min(WORLD.height - halfH + 90, camY));
  }
  drawWorld(ctx, world, { width: w, height: h, camX, camY, zoom }, trackLayer, { screen, paused });
}
requestAnimationFrame(gameLoop);
