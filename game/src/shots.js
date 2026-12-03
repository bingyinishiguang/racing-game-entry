// Deterministic screenshot scenes: ?shot=cover|grid|corner|finish&seed=1
// Each scene runs the real simulation with the AI driving every car
import { STEP } from './config.js';
import { aiInput } from './car.js';
import { PHASE_RACE } from './world.js';

export function stageShot(name, world) {
  world.reset();
  // skip countdown by stepping it out
  while (world.phase !== PHASE_RACE) world.step(STEP, aiInput(world.cars[0], world.track, world.cars));
  if (name === 'cover') {
    runSimSeconds(world, 3.2);
    return { screen: 'title', camMode: 'overview' };
  }
  if (name === 'grid') {
    runSimSeconds(world, 0.6);
    return { screen: 'race', camMode: 'start' };
  }
  if (name === 'corner') {
    // race into the second lap, then keep going until the lead car is sliding
    runSimSeconds(world, 13);
    let guard = 0;
    while (guard < Math.round(6 / STEP)) {
      world.step(STEP, aiInput(world.cars[0], world.track, world.cars));
      ageParticles(world, STEP);
      guard += 1;
      if (world.cars[0].slip > 15) break;
    }
    return { screen: 'race', camMode: 'follow' };
  }
  if (name === 'finish') {
    let guard = 0;
    while (guard < 60 * 600) {
      world.step(STEP, aiInput(world.cars[0], world.track, world.cars));
      ageParticles(world, STEP);
      guard += 1;
      if (world.cars.every((c) => c.finished)) break;
    }
    return { screen: 'finish', camMode: 'start' };
  }
  runSimSeconds(world, 6);
  return { screen: 'race', camMode: 'follow' };
}

function runSimSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, aiInput(world.cars[0], world.track, world.cars));
    ageParticles(world, STEP);
  }
}

export function ageParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}
