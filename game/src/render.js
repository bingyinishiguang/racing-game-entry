// World rendering: camera, track layer, skid marks, particles, speed ghosts and cars
import { CAR } from './config.js';
import { drawHud } from './hud.js';

function carBodyPath(ctx) {
  const L = CAR.length;
  const W = CAR.width;
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.lineTo(L * 0.28, -W / 2);
  ctx.lineTo(-L * 0.34, -W / 2);
  ctx.lineTo(-L / 2, -W * 0.32);
  ctx.lineTo(-L / 2, W * 0.32);
  ctx.lineTo(-L * 0.34, W / 2);
  ctx.lineTo(L * 0.28, W / 2);
  ctx.closePath();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = CAR.length;
  const W = CAR.width;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(3, 5, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // wheels (front pair steers with the car)
  ctx.fillStyle = '#14171c';
  for (const [wx, wy, front] of [[L * 0.3, -W / 2, true], [L * 0.3, W / 2, true], [-L * 0.3, -W / 2, false], [-L * 0.3, W / 2, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(car.steer * 0.45);
    ctx.beginPath();
    ctx.roundRect(-6.5, -3.6, 13, 7.2, 2.5);
    ctx.fill();
    ctx.fillStyle = '#3c434e';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14171c';
    ctx.restore();
  }
  // front wing
  ctx.fillStyle = car.def.trim;
  ctx.beginPath();
  ctx.roundRect(L / 2 - 4, -W / 2 - 4, 8, W + 8, 2);
  ctx.fill();
  // body with a lengthwise sheen
  const sheen = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
  sheen.addColorStop(0, car.def.color);
  sheen.addColorStop(0.55, car.def.color);
  sheen.addColorStop(1, '#ffffff');
  ctx.fillStyle = car.def.color;
  carBodyPath(ctx);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = sheen;
  ctx.fillRect(-L / 2, -W / 2, L, W);
  ctx.globalAlpha = 1;
  // side pods
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-L * 0.3, -W / 2, L * 0.42, 5);
  ctx.fillRect(-L * 0.3, W / 2 - 5, L * 0.42, 5);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.4;
  carBodyPath(ctx);
  ctx.stroke();
  // nose stripe
  ctx.fillStyle = car.def.trim;
  ctx.fillRect(L * 0.08, -3, L * 0.36, 6);
  // cockpit, halo and helmet
  ctx.fillStyle = '#17202e';
  ctx.beginPath();
  ctx.ellipse(-L * 0.02, 0, L * 0.2, W * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = car.def.trim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-L * 0.02, 0, L * 0.17, W * 0.26, 0, Math.PI * 0.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.arc(-L * 0.04, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17202e';
  ctx.fillRect(-L * 0.04 + 1.5, -2.6, 3.4, 5.2);
  ctx.fillStyle = 'rgba(150,210,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(L * 0.06, 0, L * 0.08, W * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  // rear wing with endplates
  ctx.fillStyle = car.def.trim;
  ctx.fillRect(-L / 2 - 3, -W / 2 - 3, 7, W + 6);
  ctx.fillRect(-L / 2 - 5, -W / 2 - 5, 10, 3.4);
  ctx.fillRect(-L / 2 - 5, W / 2 + 1.6, 10, 3.4);
  // number roundel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-L * 0.24, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#141a24';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.def.num, -L * 0.24, 0.5);
  // headlights
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(L / 2 - 5, -W / 2 + 2.5, 4, 5);
  ctx.fillRect(L / 2 - 5, W / 2 - 7.5, 4, 5);
  ctx.restore();
}

export function drawWorld(ctx, world, view, trackLayer, ui) {
  const { width, height } = view;
  ctx.fillStyle = '#1d5c26';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.camX, -view.camY);
  ctx.drawImage(trackLayer, 0, 0);
  // view rect in world coords (with margin) for culling off-screen marks
  const halfW = width / 2 / view.zoom + 48;
  const halfH = height / 2 / view.zoom + 48;
  const viewL = view.camX - halfW;
  const viewR = view.camX + halfW;
  const viewT = view.camY - halfH;
  const viewB = view.camY + halfH;
  // skid marks under everything else: soft wide pass, then a dark core,
  // batched into alpha buckets so a frame costs a handful of strokes
  ctx.lineCap = 'round';
  for (const pass of [[7, 0.16], [3.6, 0.34]]) {
    for (let bucket = 0; bucket < 4; bucket += 1) {
      ctx.strokeStyle = `rgba(16,18,22,${pass[1] * (0.3 + bucket * 0.23)})`;
      ctx.lineWidth = pass[0];
      ctx.beginPath();
      for (const car of world.cars) {
        for (const s of car.skid) {
          if (Math.max(s.x1, s.x2) < viewL || Math.min(s.x1, s.x2) > viewR || Math.max(s.y1, s.y2) < viewT || Math.min(s.y1, s.y2) > viewB) continue;
          const fade = Math.min(1, s.life / 2.2);
          if (Math.min(3, Math.floor(fade * 4)) !== bucket) continue;
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
      }
      ctx.stroke();
    }
  }
  // particles under cars
  for (const p of world.particles) {
    if (p.x < viewL || p.x > viewR || p.y < viewT || p.y > viewB) continue;
    const a = Math.max(0, p.life / p.maxLife) * (p.exhaust ? 0.34 : 0.5);
    const grow = 1 + (1 - p.life / p.maxLife) * 0.9;
    ctx.fillStyle = p.dust ? `rgba(190,170,130,${a})` : p.exhaust ? `rgba(170,185,205,${a})` : `rgba(230,230,230,${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * grow, 0, Math.PI * 2);
    ctx.fill();
  }
  const sorted = [...world.cars].sort((a, b) => a.y - b.y);
  // speed ghosts behind fast cars
  for (const car of sorted) {
    const trail = car.trail ?? [];
    trail.forEach((g, i) => {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.globalAlpha = 0.05 + 0.11 * (i / Math.max(1, trail.length));
      ctx.fillStyle = car.def.color;
      carBodyPath(ctx);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;
  for (const car of sorted) drawCar(ctx, car);
  ctx.restore();

  drawHud(ctx, world, view, ui);
}
