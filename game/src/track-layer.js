// Pre-rendered static track layer: grass, gravel, kerbs, asphalt, start gantry, scenery
import { COLORS, TRACK_WIDTH, WORLD } from './config.js';

function trackPath(ctx, track, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i < track.count; i += 1) {
    const s = track.segments[i];
    const x = s.ax - s.dy * offset;
    const y = s.ay + s.dx * offset;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function buildTrackLayer(track, rand) {
  const layer = document.createElement('canvas');
  layer.width = WORLD.width;
  layer.height = WORLD.height;
  const ctx = layer.getContext('2d');

  // grass with mowing stripes
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = COLORS.grassB;
  for (let x = 0; x < WORLD.width; x += 160) {
    if ((x / 160) % 2 === 0) ctx.fillRect(x, 0, 80, WORLD.height);
  }
  // large soft grass patches
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * WORLD.width;
    const y = rand() * WORLD.height;
    const r = 120 + rand() * 220;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(20,70,26,0.10)' : 'rgba(120,200,110,0.07)';
    ctx.fill();
  }
  // grass speckles
  for (let i = 0; i < 1500; i += 1) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(0,0,0,0.08)' : 'rgba(160,230,140,0.10)';
    ctx.fillRect(rand() * WORLD.width, rand() * WORLD.height, 2 + rand() * 2, 3 + rand() * 3);
  }
  // gravel runoff outside the asphalt, as wide as the soft wall allows
  trackPath(ctx, track);
  ctx.strokeStyle = '#8d8577';
  ctx.lineWidth = TRACK_WIDTH + 92;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // gravel speckle
  for (let i = 0; i < 900; i += 1) {
    const s = track.segments[Math.floor(rand() * track.count)];
    const side = rand() > 0.5 ? 1 : -1;
    const lat = side * (TRACK_WIDTH / 2 + 12 + rand() * 30);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(60,54,44,0.35)' : 'rgba(210,200,180,0.3)';
    ctx.fillRect(s.ax - s.dy * lat, s.ay + s.dx * lat, 2.6, 2.6);
  }
  // kerb shadow base
  for (const side of [-1, 1]) {
    trackPath(ctx, track, side * (TRACK_WIDTH / 2 + 4));
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 17;
    ctx.stroke();
  }
  // kerbs
  for (const side of [-1, 1]) {
    ctx.lineWidth = 12;
    for (let i = 0; i < track.count; i += 2) {
      const s = track.segments[i];
      const e = track.segments[(i + 2) % track.count];
      ctx.strokeStyle = (i / 2) % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
      ctx.beginPath();
      ctx.moveTo(s.ax - s.dy * side * (TRACK_WIDTH / 2 + 4), s.ay + s.dx * side * (TRACK_WIDTH / 2 + 4));
      ctx.lineTo(e.ax - e.dy * side * (TRACK_WIDTH / 2 + 4), e.ay + e.dx * side * (TRACK_WIDTH / 2 + 4));
      ctx.stroke();
    }
  }
  // asphalt
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK_WIDTH + 6;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK_WIDTH;
  ctx.stroke();
  // asphalt texture streaks
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 22;
  for (const off of [-28, 0, 28]) {
    trackPath(ctx, track, off);
    ctx.stroke();
  }
  // rubbered-in racing line
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(10,12,16,0.13)';
  ctx.lineWidth = 44;
  ctx.stroke();
  for (const off of [-20, 20]) {
    trackPath(ctx, track, off);
    ctx.strokeStyle = 'rgba(10,12,16,0.07)';
    ctx.lineWidth = 16;
    ctx.stroke();
  }
  // asphalt speckle and repair patches along the centreline
  for (let i = 0; i < 1600; i += 1) {
    const s = track.segments[Math.floor(rand() * track.count)];
    const lat = (rand() - 0.5) * (TRACK_WIDTH - 14);
    const x = s.ax - s.dy * lat + (rand() - 0.5) * 8;
    const y = s.ay + s.dx * lat + (rand() - 0.5) * 8;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  for (let i = 0; i < 9; i += 1) {
    const s = track.segments[Math.floor(rand() * track.count)];
    ctx.save();
    ctx.translate(s.ax, s.ay);
    ctx.rotate(Math.atan2(s.dy, s.dx));
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(-34, -TRACK_WIDTH / 2 + 8, 68, TRACK_WIDTH - 16);
    ctx.restore();
  }
  // edge lines
  for (const side of [-1, 1]) {
    trackPath(ctx, track, side * (TRACK_WIDTH / 2 - 5));
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // dashed centre line
  ctx.strokeStyle = 'rgba(232,236,241,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  trackPath(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);

  // start/finish checker line at sample 0, drawn after the gantry so it stays visible
  const s0 = track.segments[0];
  const gx = s0.ax;
  const gy = s0.ay;
  const nx = -s0.dy;
  const ny = s0.dx;
  ctx.fillStyle = '#20262f';
  for (const side of [-1, 1]) {
    ctx.fillRect(gx + nx * side * (TRACK_WIDTH / 2 + 16) - 7, gy + ny * side * (TRACK_WIDTH / 2 + 16) - 7, 14, 14);
  }
  ctx.save();
  ctx.translate(gx - s0.dx * 34, gy - s0.dy * 34);
  ctx.rotate(Math.atan2(s0.dy, s0.dx) + Math.PI / 2);
  ctx.fillStyle = '#141a24';
  ctx.fillRect(-(TRACK_WIDTH / 2 + 18), -15, TRACK_WIDTH + 36, 30);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON APEX GP', 0, 1);
  ctx.restore();
  const rows = 3;
  const cols = 10;
  const cellW = TRACK_WIDTH / cols;
  const cellH = 11;
  ctx.save();
  ctx.translate(s0.ax, s0.ay);
  ctx.rotate(Math.atan2(s0.dy, s0.dx));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#101318' : '#f4f6f8';
      ctx.fillRect(r * cellH - (rows * cellH) / 2, c * cellW - TRACK_WIDTH / 2, cellH, cellW);
    }
  }
  ctx.restore();

  // pit lane + grandstands aligned to the start straight, on its outer side
  const startAngle = Math.atan2(s0.dy, s0.dx);
  ctx.save();
  ctx.translate(s0.ax, s0.ay);
  ctx.rotate(startAngle);
  // pit lane strip behind the line, offset outside the track
  ctx.fillStyle = '#4a505c';
  ctx.fillRect(-330, -(TRACK_WIDTH / 2 + 96), 360, 34);
  ctx.strokeStyle = 'rgba(232,236,241,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-330, -(TRACK_WIDTH / 2 + 96), 360, 34);
  ctx.fillStyle = '#e8ecf1';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIT LANE', -150, -(TRACK_WIDTH / 2 + 74));
  // pit boxes
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = 'rgba(232,236,241,0.35)';
    ctx.strokeRect(-320 + i * 86, -(TRACK_WIDTH / 2 + 92), 74, 26);
  }
  // grandstands further out
  for (let i = 0; i < 3; i += 1) {
    const bx = -340 + i * 170;
    const by = -(TRACK_WIDTH / 2 + 190);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(bx + 5, by + 6, 150, 66);
    ctx.fillStyle = '#28303d';
    ctx.fillRect(bx, by, 150, 66);
    ctx.fillStyle = ['#e63946', '#ffcf3f', '#4361ee'][i];
    ctx.fillRect(bx, by, 150, 15);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 11; c += 1) ctx.fillRect(bx + 9 + c * 13, by + 24 + r * 14, 7.5, 7.5);
    }
  }
  ctx.restore();
  // tire walls on the gravel at a few corners: a short row of tires along the track
  for (const idx of [70, 150, 240, 330]) {
    const s = track.segments[idx % track.count];
    for (const side of [-1, 1]) {
      const tx = s.ax - s.dy * side * (TRACK_WIDTH / 2 + 58);
      const ty = s.ay + s.dx * side * (TRACK_WIDTH / 2 + 58);
      ctx.beginPath();
      ctx.ellipse(tx + 4, ty + 6, 36, 13, Math.atan2(s.dy, s.dx), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fill();
      for (let k = 0; k < 4; k += 1) {
        const along = (k - 1.5) * 16.5;
        const cx = tx + s.dx * along;
        const cy = ty + s.dy * along;
        ctx.beginPath();
        ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = k % 2 ? '#f4f6f8' : '#d7263d';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(18,22,30,0.55)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#22262e';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx - 2.6, cy - 2.6, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fill();
      }
    }
  }
  // trees and bushes in two sizes
  for (let i = 0; i < 52; i += 1) {
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    let nearTrack = false;
    for (let k = 0; k < track.count; k += 6) {
      const s = track.segments[k];
      if (Math.hypot(x - s.ax, y - s.ay) < TRACK_WIDTH / 2 + 70) { nearTrack = true; break; }
    }
    if (nearTrack) continue;
    const bush = rand() > 0.72;
    const r = bush ? 8 + rand() * 5 : 13 + rand() * 9;
    ctx.beginPath();
    ctx.arc(x + 4, y + 5, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = bush ? '#2f8f3e' : '#1e5c26';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = bush ? '#57b368' : '#2f8f3e';
    ctx.fill();
  }
  return layer;
}
