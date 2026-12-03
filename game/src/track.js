// Track centerline: closed Catmull-Rom loop, sampled for physics and drawing

const CONTROL = [
  [420, 900], [520, 520], [900, 330], [1350, 300], [1750, 420],
  [2050, 700], [2180, 1050], [1980, 1400], [1550, 1520], [1150, 1450],
  [820, 1500], [520, 1280],
];

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(samplesPerSpan = 36) {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < samplesPerSpan; s += 1) {
      points.push(catmullRomPoint(p0, p1, p2, p3, s / samplesPerSpan));
    }
  }
  const count = points.length;
  const segments = [];
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    segments.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], dx: dx / len, dy: dy / len, len, dist: length });
    length += len;
  }
  // curvature per sample from direction change, smoothed
  const curve = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const prev = segments[(i - 1 + count) % count];
    const next = segments[i];
    const dot = Math.max(-1, Math.min(1, prev.dx * next.dx + prev.dy * next.dy));
    curve[i] = Math.acos(dot);
  }
  for (let pass = 0; pass < 3; pass += 1) {
    const copy = Float32Array.from(curve);
    for (let i = 0; i < count; i += 1) {
      curve[i] = (copy[(i - 2 + count) % count] + copy[(i - 1 + count) % count] * 2 + copy[i] * 3 + copy[(i + 1) % count] * 2 + copy[(i + 2) % count]) / 9;
    }
  }
  return { points, segments, count, length, curve };
}

export function nearestOnTrack(track, x, y, hint = -1) {
  const { segments, count } = track;
  let best = Infinity;
  let bestIndex = 0;
  let bestT = 0;
  const test = (i) => {
    const s = segments[i];
    const px = x - s.ax;
    const py = y - s.ay;
    const t = Math.max(0, Math.min(1, (px * s.dx + py * s.dy) / s.len));
    const cx = s.ax + s.dx * s.len * t;
    const cy = s.ay + s.dy * s.len * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) {
      best = d;
      bestIndex = i;
      bestT = t;
    }
  };
  if (hint >= 0) {
    for (let k = -14; k <= 22; k += 1) test(((hint + k) % count + count) % count);
    if (best < 260) {
      const s = segments[bestIndex];
      return { index: bestIndex, dist: best, progress: s.dist + s.len * bestT, side: Math.sign((x - s.ax) * -s.dy + (y - s.ay) * s.dx) || 1, cx: s.ax + s.dx * s.len * bestT, cy: s.ay + s.dy * s.len * bestT };
    }
  }
  for (let i = 0; i < count; i += 1) test(i);
  const s = segments[bestIndex];
  return { index: bestIndex, dist: best, progress: s.dist + s.len * bestT, side: Math.sign((x - s.ax) * -s.dy + (y - s.ay) * s.dx) || 1, cx: s.ax + s.dx * s.len * bestT, cy: s.ay + s.dy * s.len * bestT };
}

export function pointAt(track, index, lateral = 0) {
  const i = ((Math.round(index) % track.count) + track.count) % track.count;
  const s = track.segments[i];
  return { x: s.ax - s.dy * lateral, y: s.ay + s.dx * lateral, angle: Math.atan2(s.dy, s.dx) };
}

export function startPose(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 6 + row * 7;
  const lateral = col === 0 ? -26 : 26;
  const p = pointAt(track, -back, lateral);
  return { x: p.x, y: p.y, angle: p.angle };
}
