// Car physics: bicycle-style velocity split with grip and drift
import { CAR, STEP, TRACK_WIDTH } from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

export function makeCar(def, pose, isPlayer) {
  return {
    def,
    isPlayer,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    vx: 0,
    vy: 0,
    steer: 0,
    lap: 1,
    lapTime: 0,
    lastLap: null,
    bestLap: null,
    checkpoints: 0,
    started: false,
    progress: 0,
    totalProgress: 0,
    trackIndex: 0,
    offTrack: false,
    finished: false,
    finishTime: null,
    skill: 1, // world.reset assigns the seeded skill/lane for every car
    lane: 0,
    laneHome: 0,
    wrongWay: false,
    throttleOn: false,
    skid: [],
    slip: 0,
    trail: [],
  };
}

export function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

export function stepCar(car, track, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * rx + car.vy * ry;

  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.progress = near.progress;
  car.offTrack = near.dist > TRACK_WIDTH / 2 + 4;

  const steerTarget = Math.max(-1, Math.min(1, input.steer));
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 12);
  const speedFactor = Math.min(1, Math.abs(forward) / 140);
  const highSpeedDamp = 1 / (1 + Math.max(0, forward) / 1100);
  const driftBoost = input.handbrake ? 1.35 : 1;
  const turn = car.steer * CAR.steerRate * speedFactor * highSpeedDamp * driftBoost * (forward < 0 ? -1 : 1);
  car.angle += turn * dt;

  if (input.throttle > 0) {
    car.throttleOn = true;
    const taper = 1 - 0.45 * Math.max(0, forward) / CAR.topSpeed;
    forward += CAR.accel * taper * input.throttle * dt;
  } else {
    car.throttleOn = false;
  }
  if (input.brake > 0) {
    if (forward > 8) forward -= CAR.brake * input.brake * dt;
    else forward = Math.max(-CAR.reverseMax, forward - CAR.accel * 0.55 * input.brake * dt);
  }
  const dragRate = car.offTrack ? CAR.offTrackDrag : CAR.drag * 0.32;
  forward -= forward * dragRate * dt;
  if (!input.throttle && !input.brake) forward -= forward * 0.22 * dt;
  forward = Math.max(-CAR.reverseMax, Math.min(CAR.topSpeed, forward));

  const grip = input.handbrake ? CAR.driftGrip : CAR.grip;
  lateral -= lateral * Math.min(1, grip * dt);
  if (input.handbrake) forward -= forward * 0.55 * dt;

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * forward + -nfy * lateral;
  car.vy = nfy * forward + nfx * lateral;
  car.slip = Math.abs(lateral);
  const prevX = car.x;
  const prevY = car.y;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  // skid marks from the rear axle while sliding
  if (car.slip > 55 && Math.hypot(car.vx, car.vy) > 140) {
    const rx = -Math.sin(car.angle);
    const ry = Math.cos(car.angle);
    for (const side of [-1, 1]) {
      car.skid.push({
        x1: prevX - nfx * 14 + rx * side * 9,
        y1: prevY - nfy * 14 + ry * side * 9,
        x2: car.x - nfx * 14 + rx * side * 9,
        y2: car.y - nfy * 14 + ry * side * 9,
        life: 6,
      });
    }
    if (car.skid.length > 260) car.skid.splice(0, car.skid.length - 260);
  }
  // motion trail for speed ghosts
  if (Math.hypot(car.vx, car.vy) > 300) {
    car.trail.push({ x: car.x, y: car.y, angle: car.angle });
    if (car.trail.length > 7) car.trail.shift();
  } else if (car.trail.length) {
    car.trail.shift();
  }

  // soft wall at track edge + margin: push back, kill outward speed
  const after = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = after.index;
  car.progress = after.progress;
  const limit = TRACK_WIDTH / 2 + 46;
  if (after.dist > limit) {
    const nx = (car.x - after.cx) / (after.dist || 1);
    const ny = (car.y - after.cy) / (after.dist || 1);
    car.x = after.cx + nx * limit;
    car.y = after.cy + ny * limit;
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.4;
      car.vy -= ny * outward * 1.4;
    }
    car.vx *= 0.82;
    car.vy *= 0.82;
  }
  car.lapTime += dt;
}

export function aiInput(car, track, cars = [], dt = STEP) {
  // overtake: if a slower car is just ahead, move the lane away from it
  let laneWant = car.laneHome ?? car.lane;
  let closeBehind = false;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const aheadDist = dx * fx + dy * fy;
    const sideDist = dx * -fy + dy * fx;
    if (aheadDist > 6 && aheadDist < 95 && Math.abs(sideDist) < 26) {
      laneWant = Math.max(-34, Math.min(34, car.lane + (sideDist >= 0 ? -30 : 30)));
      if (aheadDist < 42) closeBehind = true;
    }
  }
  // dt-scaled so lane changes take the same wall time at any step rate (0.04 at STEP)
  car.lane += (laneWant - car.lane) * (1 - Math.pow(0.96, dt / STEP));
  const look = 10 + Math.round(speedOf(car) / 22);
  const ahead = pointAt(track, car.trackIndex + look, car.lane);
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const curveAhead = (() => {
    let worst = 0;
    for (let k = 0; k < 42; k += 3) {
      const c = track.curve[(car.trackIndex + look + k) % track.count];
      worst = Math.max(worst, c * (1 - k / 95));
    }
    return worst;
  })();
  // mild rubber-banding so the pack stays in touch with the player
  const player = cars.find((c) => c.isPlayer);
  const gap = player && player !== car ? player.totalProgress - car.totalProgress : 0;
  const rubber = Math.max(0.96, Math.min(1.05, 1 + gap / 6000));
  const targetSpeed = (CAR.topSpeed * (1 - Math.min(0.62, curveAhead * 5.2))) * car.skill * rubber;
  const speed = speedOf(car);
  const overspeed = speed - targetSpeed;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: overspeed < 0 ? 1 : 0,
    brake: overspeed > 25 ? Math.min(1, overspeed / 170) : closeBehind ? 0.3 : 0,
    handbrake: Math.abs(diff) > 0.85 && speed > 300,
  };
}
