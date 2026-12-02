import { mulberry32, range, choose } from './rng.js';

const TRACKS = [
  { name: 'Harbour Loop', width: 26, waterSide: 1, seed: 110, points: [[-155,-75],[-117,-126],[-47,-142],[29,-123],[96,-150],[152,-104],[174,-37],[150,32],[167,96],[116,143],[48,129],[-5,151],[-79,123],[-145,110],[-177,49],[-148,-5]] },
  { name: 'Crane Yard Run', width: 22, waterSide: -1, seed: 221, points: [[-156,-84],[-97,-137],[-39,-112],[5,-144],[66,-116],[135,-139],[162,-84],[124,-33],[162,17],[118,54],[151,107],[91,137],[38,105],[-7,143],[-76,117],[-127,137],[-166,81],[-133,30],[-168,-18],[-106,-43]] },
  { name: 'Lighthouse Bend', width: 31, waterSide: 1, seed: 337, points: [[-170,-80],[-130,-132],[-53,-148],[36,-140],[127,-118],[177,-62],[174,10],[133,81],[76,126],[0,145],[-77,133],[-145,100],[-177,43],[-163,-17]] },
];

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const wrap = (n, size) => (n % size + size) % size;

function sampleCurve(points) {
  const result = [];
  const steps = 24;
  for (let i = 0; i < points.length; i++) {
    const p0 = points[(i - 1 + points.length) % points.length];
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const p3 = points[(i + 2) % points.length];
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const t2 = t * t, t3 = t2 * t;
      const at = (key) => 0.5 * ((2 * p1[key]) + (-p0[key] + p2[key]) * t + (2*p0[key]-5*p1[key]+4*p2[key]-p3[key])*t2 + (-p0[key]+3*p1[key]-3*p2[key]+p3[key])*t3);
      result.push({ x: at('x'), y: at('y') });
    }
  }
  let length = 0;
  for (let i = 0; i < result.length; i++) {
    const prev = result[(i - 1 + result.length) % result.length];
    const next = result[(i + 1) % result.length];
    const tangent = Math.atan2(next.y - prev.y, next.x - prev.x);
    result[i].tangent = tangent;
    result[i].nx = -Math.sin(tangent);
    result[i].ny = Math.cos(tangent);
    if (i) length += Math.hypot(result[i].x - result[i - 1].x, result[i].y - result[i - 1].y);
    result[i].distance = length;
  }
  const closing = Math.hypot(result[0].x-result.at(-1).x, result[0].y-result.at(-1).y);
  length += closing;
  for (let i = 0; i < result.length; i++) {
    const before = result[(i - 1 + result.length) % result.length].tangent;
    const after = result[(i + 1) % result.length].tangent;
    let turn = after - before;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    result[i].curvature = turn / Math.max(1, length / result.length * 2);
  }
  return { samples: result, length };
}

export function createTrack(trackIndex = 0, seed = 7) {
  const source = TRACKS[trackIndex % TRACKS.length];
  const { samples, length } = sampleCurve(source.points.map(([x, y]) => ({ x, y })));
  const rng = mulberry32((seed ^ source.seed) >>> 0);
  const track = { ...source, points: source.points.map(([x,y]) => ({x,y})), samples, length, trackIndex, decorations: [], puddles: [], pads: [], gates: Array.from({ length: 8 }, (_, gate) => Math.floor(gate * samples.length / 8)) };
  const sidePoint = (sample, side, offset, along = 0) => {
    const tangentX = Math.cos(sample.tangent), tangentY = Math.sin(sample.tangent);
    return { x: sample.x + sample.nx * side * offset + tangentX * along, y: sample.y + sample.ny * side * offset + tangentY * along };
  };
  for (let i = 0; i < 4; i++) track.pads.push(Math.floor((i + 0.5) * samples.length / 4));
  for (let i = 0; i < 10; i++) {
    const index = Math.floor((i + 0.23) * samples.length / 10) % samples.length;
    track.puddles.push({ index, lateral: range(rng, -source.width * 0.32, source.width * 0.32), radius: range(rng, 4.5, 8) });
  }
  const names = ['PIER 9', 'SALT & DIESEL', 'HOT NOODLES', 'BLUE GULL', 'TIDE / TIME'];
  const colors = ['#ff775f', '#e8b860', '#63e1dc', '#bb86ed'];
  const occupied = [];
  for (let i = 0; i < 300; i++) {
    const index = Math.floor(rng() * samples.length);
    const sample = samples[index];
    const side = rng() < 0.5 ? -1 : 1;
    const offset = source.width / 2 + range(rng, 17, 76);
    const pos = sidePoint(sample, side, offset, range(rng, -8, 8));
    let closest = Infinity;
    for (let check = 0; check < samples.length; check += 1) {
      const dx = samples[check].x - pos.x, dy = samples[check].y - pos.y;
      const distance = dx * dx + dy * dy;
      if (distance < closest) closest = distance;
    }
    if (closest < (source.width / 2 + 12) ** 2) continue;
    const kindRoll = rng();
    const decoration = kindRoll < 0.66
      ? { kind: 'container', ...pos, w: range(rng, 14, 27), h: range(rng, 9, 16), angle: sample.tangent + (rng()-0.5)*0.3, color: choose(rng, colors), ribs: 3 + Math.floor(rng()*4) }
      : kindRoll < 0.83
        ? { kind: 'lamp', ...pos, angle: sample.tangent, color: '#ffd19a' }
        : { kind: 'sign', ...pos, angle: sample.tangent, text: choose(rng, names), color: choose(rng, colors) };
    const separation = decoration.kind === 'container' ? 18 : 26;
    if (occupied.some((other) => dist2(other, decoration) < separation ** 2)) continue;
    occupied.push(decoration);
    track.decorations.push(decoration);
  }
  track.warehouses = [
    { x: -241, y: -160, w: 70, h: 36, angle: 0.14 }, { x: 210, y: 168, w: 82, h: 34, angle: -0.17 },
    { x: 225, y: -166, w: 57, h: 30, angle: 0.1 },
  ];
  track.cranes = [ {x:-208,y:-86,scale:1.1}, {x:204,y:65,scale:0.93}, {x:45,y:-198,scale:0.8} ];
  track.lighthouse = trackIndex === 2 ? { x: 209, y: -149 } : null;
  track.nearest = (position, hint = null) => {
    let bestIndex = 0, bestDistance = Infinity;
    const n = samples.length;
    if (hint == null || !Number.isFinite(hint)) {
      for (let i = 0; i < n; i++) { const d = dist2(position, samples[i]); if (d < bestDistance) { bestDistance = d; bestIndex = i; } }
    } else {
      const radius = Math.max(18, Math.floor(n * 0.22));
      for (let step = -radius; step <= radius; step += 4) {
        const i = wrap(Math.round(hint) + step, n);
        const d = dist2(position, samples[i]);
        if (d < bestDistance) { bestDistance = d; bestIndex = i; }
      }
      const coarseIndex = bestIndex;
      for (let step = -4; step <= 4; step += 1) {
        const i = wrap(coarseIndex + step, n);
        const d = dist2(position, samples[i]);
        if (d < bestDistance) { bestDistance = d; bestIndex = i; }
      }
      if (bestDistance > 90 ** 2) return track.nearest(position, null);
    }
    const sample = samples[bestIndex];
    const alongVectorX = Math.cos(sample.tangent), alongVectorY = Math.sin(sample.tangent);
    const dx = position.x - sample.x, dy = position.y - sample.y;
    const lateral = dx * sample.nx + dy * sample.ny;
    const fine = Math.max(-4, Math.min(4, dx * alongVectorX + dy * alongVectorY));
    return { index: bestIndex, sample, distance: Math.sqrt(bestDistance), lateral, along: sample.distance + fine };
  };
  track.progress = (nearest, lap) => lap * length + nearest.along;
  track.pointAt = (distance, lateral = 0) => {
    const target = (distance % length + length) % length;
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (samples[mid].distance < target) lo = mid + 1; else hi = mid; }
    const sample = samples[lo];
    return { x: sample.x + sample.nx * lateral, y: sample.y + sample.ny * lateral, tangent: sample.tangent, index: lo, sample };
  };
  track.pointOnSide = sidePoint;
  return track;
}

export function startGrid(track, slot) {
  const lane = slot % 2 === 0 ? -1 : 1;
  const row = Math.floor(slot / 2);
  return track.pointAt(track.length - 13 - row * 11, lane * track.width * 0.19);
}
