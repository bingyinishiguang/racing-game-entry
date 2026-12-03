// Race state: laps, checkpoints, positions, finish order
import { RACERS, TOTAL_LAPS } from './config.js';
import { buildTrack, startPose } from './track.js';
import { aiInput, makeCar, stepCar } from './car.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';

export function createWorld(seed = 1) {
  let state = seed >>> 0 || 1;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const track = buildTrack();
  const world = {
    track,
    rand,
    cars: [],
    time: 0,
    phase: PHASE_COUNTDOWN,
    countdown: 3.0,
    message: '',
    messageUntil: 0,
    particles: [],
    finishOrder: [],
    reset() {
      this.cars = RACERS.map((def, i) => {
        const car = makeCar(def, startPose(track, i), i === 0);
        car.skill = i === 0 ? 1 : 0.9 + rand() * 0.12;
        car.lane = (rand() - 0.5) * 44;
        car.laneHome = car.lane;
        car.trackIndex = track.count - 6 - Math.floor(i / 2) * 7;
        return car;
      });
      this.time = 0;
      this.phase = PHASE_COUNTDOWN;
      this.countdown = 3.0;
      this.particles = [];
      this.finishOrder = [];
      this.message = '';
      this.messageUntil = 0;
    },
    step(dt, playerInput) {
      if (this.phase === PHASE_COUNTDOWN) {
        this.countdown -= dt;
        if (this.countdown <= 0) {
          this.phase = PHASE_RACE;
          this.message = 'GO!';
          this.messageUntil = this.time + 1.1;
        }
        return;
      }
      // all cars home: keep the clock running so finish-screen animation stays alive
      if (this.phase === PHASE_FINISH && this.cars.every((c) => c.finished)) {
        this.time += dt;
        return;
      }
      this.time += dt;
      for (const car of this.cars) {
        if (car.finished) continue;
        const input = car.isPlayer && this.phase === PHASE_RACE ? playerInput : aiInput(car, track, this.cars, dt);
        const prevProgress = car.progress;
        stepCar(car, track, input, dt);
        if (!Number.isFinite(car.x + car.y + car.vx + car.vy)) {
          const s = track.segments[car.trackIndex % track.count];
          car.x = s.ax;
          car.y = s.ay;
          car.vx = 0;
          car.vy = 0;
          car.angle = Math.atan2(s.dy, s.dx);
        }
        this.updateLap(car, prevProgress);
        // a finished car keeps its final lap in totalProgress (lap is not
        // incremented on finish, so without this it would drop a full lap)
        car.totalProgress = (car.lap - 1 + (car.finished ? 1 : 0)) * track.length + car.progress - (car.started ? 0 : track.length);
        if (car.checkAt === undefined || this.time - car.checkAt > 1) {
          car.wrongWay = car.checkProgress !== undefined && car.totalProgress < car.checkProgress - 90;
          car.checkProgress = car.totalProgress;
          car.checkAt = this.time;
        }
        this.emitParticles(car, dt);
      }
      this.collideCars();
      for (const car of this.cars) {
        for (const s of car.skid) s.life -= dt;
        if (car.skid.length && car.skid[0].life <= 0) car.skid = car.skid.filter((s) => s.life > 0);
      }
      const player = this.cars[0];
      if (player.finished) this.phase = PHASE_FINISH;
    },
    updateLap(car, prevProgress) {
      const len = track.length;
      const quarter = len / 4;
      if (car.started) {
        // checkpoints must be earned in order: reversing back over the line
        // puts progress in the last quarter without visiting the others,
        // and that must not count as a lap when crossing forward again
        if (car.checkpoints === 0 && car.progress > quarter && car.progress < quarter * 2) car.checkpoints = 1;
        if (car.checkpoints === 1 && car.progress > quarter * 2 && car.progress < quarter * 3) car.checkpoints = 2;
        if (car.checkpoints === 2 && car.progress > quarter * 3) car.checkpoints = 3;
      }
      const crossed = prevProgress > len * 0.82 && car.progress < len * 0.18;
      if (crossed && !car.started) {
        car.started = true;
        car.lapTime = 0;
        car.checkpoints = 0;
        return;
      }
      if (crossed && car.checkpoints >= 3 && car.lapTime > 4) {
        car.lastLap = car.lapTime;
        if (car.bestLap === null || car.lapTime < car.bestLap) car.bestLap = car.lapTime;
        car.lapTime = 0;
        car.checkpoints = 0;
        if (car.lap >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = this.time;
          this.finishOrder.push(car);
          if (car.isPlayer) {
            this.message = 'FINISH!';
            this.messageUntil = this.time + 3;
          }
        } else {
          car.lap += 1;
          if (car.isPlayer) {
            this.message = car.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${car.lap}/${TOTAL_LAPS}`;
            this.messageUntil = this.time + 1.6;
          }
        }
      }
    },
    collideCars() {
      // each car is two circles (nose and tail) so bodies cannot overlap nose-to-tail
      const bodies = this.cars.map((car) => {
        const fx = Math.cos(car.angle);
        const fy = Math.sin(car.angle);
        return [
          { x: car.x + fx * 13, y: car.y + fy * 13, r: 12.5 },
          { x: car.x - fx * 13, y: car.y - fy * 13, r: 12.5 },
        ];
      });
      for (let i = 0; i < this.cars.length; i += 1) {
        for (let j = i + 1; j < this.cars.length; j += 1) {
          const a = this.cars[i];
          const b = this.cars[j];
          let deepest = null;
          for (const ca of bodies[i]) {
            for (const cb of bodies[j]) {
              const dx = cb.x - ca.x;
              const dy = cb.y - ca.y;
              const d = Math.hypot(dx, dy);
              const overlap = ca.r + cb.r - d;
              if (overlap > 0 && (!deepest || overlap > deepest.overlap)) {
                deepest = { overlap, nx: dx / (d || 1), ny: dy / (d || 1) };
              }
            }
          }
          if (deepest) {
            const push = deepest.overlap / 2 + 0.1;
            a.x -= deepest.nx * push;
            a.y -= deepest.ny * push;
            b.x += deepest.nx * push;
            b.y += deepest.ny * push;
            const rel = (b.vx - a.vx) * deepest.nx + (b.vy - a.vy) * deepest.ny;
            if (rel < 0) {
              a.vx += deepest.nx * rel * 0.6;
              a.vy += deepest.ny * rel * 0.6;
              b.vx -= deepest.nx * rel * 0.6;
              b.vy -= deepest.ny * rel * 0.6;
            }
          }
        }
      }
    },
    emitParticles(car, dt) {
      const speed = Math.hypot(car.vx, car.vy);
      // exhaust puffs while accelerating from low speed
      if (car.throttleOn && speed < 240 && this.rand() < dt * 26) {
        this.particles.push({
          x: car.x - Math.cos(car.angle) * 24,
          y: car.y - Math.sin(car.angle) * 24,
          vx: -Math.cos(car.angle) * 26 + (this.rand() - 0.5) * 14,
          vy: -Math.sin(car.angle) * 26 + (this.rand() - 0.5) * 14,
          life: 0.45,
          maxLife: 0.45,
          size: 3.5 + this.rand() * 3.5,
          dust: false,
          exhaust: true,
        });
        if (this.particles.length > 340) this.particles.splice(0, this.particles.length - 340);
      }
      if (speed < 90) return;
      const drift = car.slip > 55 && speed > 200;
      if (!car.offTrack && !drift) return;
      if (this.rand() > dt * 40) return;
      this.particles.push({
        x: car.x - Math.cos(car.angle) * 18 + (this.rand() - 0.5) * 10,
        y: car.y - Math.sin(car.angle) * 18 + (this.rand() - 0.5) * 10,
        vx: (this.rand() - 0.5) * 30,
        vy: (this.rand() - 0.5) * 30,
        life: 0.9,
        maxLife: 0.9,
        size: 6 + this.rand() * 9,
        dust: car.offTrack,
      });
      if (this.particles.length > 340) this.particles.splice(0, this.particles.length - 340);
    },
    ranking() {
      return [...this.cars].sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.totalProgress - a.totalProgress;
      });
    },
    positionOf(car) {
      return this.ranking().indexOf(car) + 1;
    },
  };
  world.reset();
  return world;
}
