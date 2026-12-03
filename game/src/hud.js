// HUD: race panel, leaderboard, track map, speedometer, countdown lights, title and finish screens
import { TOTAL_LAPS, WORLD } from './config.js';
import { speedOf } from './car.js';
import { PHASE_COUNTDOWN, PHASE_FINISH } from './world.js';

export function formatTime(sec) {
  if (sec === null || sec === undefined) return '--:--.-';
  const tenths = Math.round(sec * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths - m * 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,18,27,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function hudScale(width, height) {
  return Math.max(0.62, Math.min(1, Math.min(width / 1280, height / 800)));
}

// title block anchor: 34% down, but never so low the block runs off a short screen
export function titleBase(height) {
  return Math.min(height * 0.34, Math.max(48, height - 252));
}

// set ctx.font to the largest size <= size that fits text in maxW; returns the size used
function fitFont(ctx, text, weight, size, maxW) {
  const wgt = weight ? `${weight} ` : '';
  ctx.font = `${wgt}${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width;
  if (w <= maxW) return size;
  const sz = Math.max(10, Math.floor(size * maxW / w));
  ctx.font = `${wgt}${sz}px system-ui, sans-serif`;
  return sz;
}

export function drawHud(ctx, world, view, ui) {
  const s = hudScale(view.width, view.height);
  const width = view.width / s;
  const height = view.height / s;
  ctx.save();
  ctx.scale(s, s);
  const player = world.cars[0];
  const pos = world.positionOf(player);
  const kmh = Math.round(speedOf(player) * 0.48);
  const showHud = ui.screen !== 'title';

  if (showHud) {
  // top-left race panel
  drawPanel(ctx, 18, 18, 262, 152);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NEON APEX GP', 34, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 80);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`POS ${pos}/${world.cars.length}`, 186, 80);
  ctx.fillStyle = '#dbe4ef';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(world.time)}`, 34, 106);
  ctx.fillText(`LAST ${formatTime(player.lastLap)}  BEST ${formatTime(player.bestLap)}`, 34, 128);
  const rankNow = world.ranking();
  const myIdx = rankNow.indexOf(player);
  const ref = myIdx === 0 ? rankNow[1] : rankNow[myIdx - 1];
  if (ref) {
    const gapU = Math.abs(ref.totalProgress - player.totalProgress);
    const gapS = gapU / Math.max(160, speedOf(player));
    ctx.fillStyle = myIdx === 0 ? '#7be495' : '#ffb3ab';
    ctx.fillText(myIdx === 0 ? `LEAD +${gapS.toFixed(1)}s over ${ref.def.name}` : `GAP -${gapS.toFixed(1)}s to ${ref.def.name}`, 34, 150);
  }

  // leaderboard top-right under minimap (hidden on short screens: it would
  // collide with the speedometer panel below it)
  const rank = world.ranking();
  const showMap = width >= 500;
  const lbY = showMap ? 196 : 18;
  if (height >= 540) {
  drawPanel(ctx, width - 206, lbY, 188, 30 + rank.length * 24);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText('LEADERBOARD', width - 190, lbY + 24);
  ctx.font = '15px system-ui, sans-serif';
  rank.forEach((car, i) => {
    const y = lbY + 50 + i * 24;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(width - 190, y - 11, 14, 14);
    ctx.fillStyle = car.isPlayer ? '#ffffff' : '#c8d3e0';
    ctx.fillText(`${i + 1}. ${car.def.name}`, width - 168, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `L${Math.min(car.lap, TOTAL_LAPS)}`, width - 32, y);
    ctx.textAlign = 'left';
  });
  }

  // minimap (hidden on narrow screens: it would cover the race panel)
  if (showMap) {
  const mapW = 188;
  const mapH = 130;
  const mapX = width - 206;
  const mapY = 18;
  drawPanel(ctx, mapX, mapY, mapW, mapH + 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX + 8, mapY + 8, mapW - 16, mapH - 8);
  ctx.clip();
  ctx.fillStyle = '#1e5c26';
  ctx.fillRect(mapX + 8, mapY + 8, mapW - 16, mapH - 8);
  const sx = (mapW - 20) / WORLD.width;
  const sy = (mapH - 14) / WORLD.height;
  ctx.beginPath();
  for (let i = 0; i < world.track.count; i += 3) {
    const s = world.track.segments[i];
    const x = mapX + 10 + s.ax * sx;
    const y = mapY + 10 + s.ay * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = '#e8ecf1';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#3a3f47';
  ctx.lineWidth = 3;
  ctx.stroke();
  // start/finish tick
  const s0 = world.track.segments[0];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(mapX + 10 + (s0.ax + s0.dy * 40) * sx, mapY + 10 + (s0.ay - s0.dx * 40) * sy);
  ctx.lineTo(mapX + 10 + (s0.ax - s0.dy * 40) * sx, mapY + 10 + (s0.ay + s0.dx * 40) * sy);
  ctx.stroke();
  for (const car of world.cars) {
    const mx = mapX + 10 + car.x * sx;
    const my = mapY + 10 + car.y * sy;
    if (car.isPlayer) {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(car.angle) * 9, my + Math.sin(car.angle) * 9);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(mx, my, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = car.finished ? '#8a94a3' : car.def.color;
    ctx.fill();
    ctx.strokeStyle = car.isPlayer ? '#ffffff' : '#10141c';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dbe4ef';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TRACK MAP', mapX + 14, mapY + mapH + 24);
  }

  // speedometer bottom-right
  const cx = width - 118;
  const cy = height - 108;
  drawPanel(ctx, cx - 92, cy - 88, 184, 172);
  ctx.beginPath();
  ctx.arc(cx, cy, 66, Math.PI * 0.75, Math.PI * 2.25);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 10;
  ctx.stroke();
  const frac = Math.min(1, kmh / 280);
  ctx.beginPath();
  ctx.arc(cx, cy, 66, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac);
  ctx.strokeStyle = kmh > 240 ? '#e63946' : '#ffcf3f';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), cx, cy + 12);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('KM/H', cx, cy + 36);
  ctx.textAlign = 'left';

  // controls hint bottom-left: panel sized to the measured text so it never
  // spills; hidden when the screen is too narrow to fit it beside the speedometer
  const hint = 'Drive: WASD / Arrows · Handbrake: Space · Mouse: hold to steer · R: restart';
  ctx.font = '14px system-ui, sans-serif';
  const hintW = ctx.measureText(hint).width;
  if (width >= 750) {
    drawPanel(ctx, 18, height - 64, hintW + 28, 46);
    ctx.fillStyle = '#dbe4ef';
    ctx.fillText(hint, 32, height - 36);
  }
  }

  // countdown lights
  const lightY = Math.max(28, height * 0.3 - 84);
  if (showHud && world.phase === PHASE_COUNTDOWN) {
    const lit = Math.max(0, Math.min(3, 4 - Math.ceil(world.countdown)));
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(width / 2 + (i - 1) * 64, lightY, 24, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#e63946' : 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,20,0.8)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (showHud && world.time < world.messageUntil && world.message === 'GO!') {
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(width / 2 + (i - 1) * 64, lightY, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#2ec4b6';
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,20,0.8)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  // centre message
  let centre = '';
  if (showHud && world.phase === PHASE_COUNTDOWN) centre = String(Math.ceil(world.countdown));
  else if (showHud && world.time < world.messageUntil) centre = world.message;
  if (centre) {
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,14,20,0.75)';
    ctx.strokeText(centre, width / 2, height * 0.3);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText(centre, width / 2, height * 0.3);
    ctx.textAlign = 'left';
  }

  if (showHud && player.wrongWay && world.phase !== PHASE_FINISH) {
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(10,14,20,0.75)';
    ctx.strokeText('WRONG WAY', width / 2, height * 0.42);
    ctx.fillStyle = '#e63946';
    ctx.fillText('WRONG WAY', width / 2, height * 0.42);
    ctx.textAlign = 'left';
  }

  if (ui.paused && showHud) {
    ctx.fillStyle = 'rgba(8,12,19,0.45)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(10,14,20,0.75)';
    ctx.strokeText('PAUSED', width / 2, height * 0.42);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText('PAUSED', width / 2, height * 0.42);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4ef';
    ctx.fillText('Esc / P to resume · R to restart', width / 2, height * 0.42 + 42);
    ctx.textAlign = 'left';
  }

  if (ui.screen === 'title') drawTitle(ctx, width, height);
  if (ui.screen === 'finish' || world.phase === PHASE_FINISH) drawFinish(ctx, world, width, height);
  ctx.restore();
}

function drawTitle(ctx, width, height) {
  const base = titleBase(height);
  ctx.fillStyle = 'rgba(8,12,19,0.58)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3f';
  fitFont(ctx, 'NEON APEX GP', 'bold', 72, width - 24);
  ctx.fillText('NEON APEX GP', width / 2, base);
  // chequered strip under the title, as many cells as fit
  const stripY = base + 16;
  const cell = 14;
  const cells = Math.min(36, Math.max(4, Math.floor((width - 16) / cell)));
  for (let i = 0; i < cells; i += 1) {
    for (let r = 0; r < 2; r += 1) {
      ctx.fillStyle = (i + r) % 2 === 0 ? '#101318' : '#f4f6f8';
      ctx.fillRect(width / 2 - (cells * cell) / 2 + i * cell, stripY + r * cell, cell, cell);
    }
  }
  ctx.fillStyle = '#ffffff';
  fitFont(ctx, '3 laps · 4 racers · one chequered flag', 'bold', 24, width - 24);
  ctx.fillText('3 laps · 4 racers · one chequered flag', width / 2, base + 76);
  fitFont(ctx, 'Press ENTER or click START RACE', '', 18, width - 24);
  ctx.fillStyle = '#dbe4ef';
  ctx.fillText('Press ENTER or click START RACE', width / 2, base + 112);
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.roundRect(width / 2 - 130, base + 132, 260, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('START RACE', width / 2, base + 168);
  const help = 'WASD / Arrows to drive · Space handbrake · hold mouse to steer · Esc pause · R restart';
  fitFont(ctx, help, '', 15, width - 16);
  if (ctx.measureText(help).width <= width - 16) {
    ctx.fillStyle = '#c8d3e0';
    ctx.fillText(help, width / 2, base + 222);
  }
  ctx.textAlign = 'left';
}

function drawFinish(ctx, world, width, height) {
  ctx.fillStyle = 'rgba(8,12,19,0.66)';
  ctx.fillRect(0, 0, width, height);
  // confetti drifting down (deterministic from race time)
  const confColors = ['#ffcf3f', '#e63946', '#4361ee', '#2ec4b6', '#f4f6f8'];
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173) % width) + Math.sin(world.time * 1.7 + i) * 14;
    const y = ((i * 97 + world.time * (60 + (i % 5) * 16)) % (height + 30)) - 15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i * 1.3 + world.time * 2);
    ctx.fillStyle = confColors[i % confColors.length];
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  const rank = world.ranking();
  const playerPos = world.positionOf(world.cars[0]);
  // panel is designed at 500x330; scale it down whole on small screens so it
  // never runs off the edges (k=1 at desktop sizes, layout unchanged)
  const k = Math.min(1, (width - 16) / 500, (height - 16) / 346);
  const pw = 500 * k;
  const ph = 330 * k;
  const left = (width - pw) / 2;
  const top = Math.max(8, Math.min(height * 0.2, height - ph - 8));
  drawPanel(ctx, left, top, pw, ph);
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(k, k);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('RACE FINISHED', 250, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`You placed ${playerPos} of ${world.cars.length}`, 250, 94);
  ctx.font = '18px system-ui, sans-serif';
  const winnerTime = rank[0].finished ? rank[0].finishTime : null;
  const medals = ['#ffd94d', '#cfd8e3', '#e09a5a'];
  rank.forEach((car, i) => {
    const y = 136 + i * 34;
    if (i < 3) {
      ctx.beginPath();
      ctx.arc(48, y - 5, 10, 0, Math.PI * 2);
      ctx.fillStyle = medals[i];
      ctx.fill();
    }
    ctx.fillStyle = car.def.color;
    ctx.fillRect(64, y - 14, 18, 18);
    ctx.fillStyle = car.isPlayer ? '#ffffff' : '#c8d3e0';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${car.def.name}  #${car.def.num}`, 92, y);
    ctx.textAlign = 'right';
    const when = car.finished
      ? (i === 0 || winnerTime === null ? formatTime(car.finishTime) : `+${(car.finishTime - winnerTime).toFixed(1)}s`)
      : `L${Math.min(car.lap, TOTAL_LAPS)}`;
    ctx.fillText(when, 440, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#dbe4ef';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Best lap ${formatTime(world.cars[0].bestLap)} · Press R to race again`, 250, 300);
  ctx.restore();
  ctx.textAlign = 'left';
}
