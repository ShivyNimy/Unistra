// Recursive branching plants: generation is pure math (testable in node),
// drawing is a growth-parameterised walk over the skeleton.
import { rngFrom } from './rng.js';

const DEG = Math.PI / 180;

const FLOWER_COLORS = [
  '#f4d58d', '#e9a8b4', '#cbb6ef', '#f6efe2',
  '#e8825f', '#9fd6c6', '#f0b429', '#d78fe0',
];

const FOLIAGE = [
  [70, 150], // green
  [45, 78],  // olive
  [150, 192], // teal
  [24, 46],  // autumn (rare)
];

export function generatePlant(seed) {
  const r = rngFrom('plant:' + seed);

  const maxDepth = r.int(4, 6);
  const trunkLen = r.range(95, 155);
  const spread = r.range(16, 42) * DEG;
  const lenRatio = r.range(0.6, 0.78);
  const trunkW = r.range(5.5, 9);
  const [h0, h1] = r.pick(FOLIAGE);
  const hue = r.range(h0, h1);
  const sat = r.range(28, 56);
  const light = r.range(40, 58);
  const leafAspect = r.range(0.34, 0.55);
  const flowerType = r.pick(['daisy', 'bell', 'cluster', 'spike']);
  const flowerColor = r.pick(FLOWER_COLORS);
  const flowerChance = r.range(0.55, 0.95);

  const bark = `hsl(${Math.round(hue * 0.35 + 20)}, ${Math.round(24 + sat * 0.2)}%, ${Math.round(light * 0.48)}%)`;

  const branches = [];
  const leaves = [];
  const flowers = [];
  let count = 0;
  let trunkKids = 2;
  let minX = 0;
  let maxX = 0;
  let minY = 0;

  const addLeaf = (x, y, angle, size, t0) => {
    leaves.push({
      x, y, angle, size,
      t0,
      color: `hsl(${Math.round(hue + r.range(-20, 20))}, ${Math.round(sat)}%, ${Math.round(light + r.range(-8, 10))}%)`,
      flip: r.chance(0.5),
    });
  };

  const grow = (x, y, angle, len, width, depth, t0) => {
    if (count >= 88 || depth > maxDepth || len < 12) return;

    const bend = r.range(-0.3, 0.3);
    const nPts = 5;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const cx = x + dx * len * 0.5 - dy * bend * len * 0.45;
    const cy = y + dy * len * 0.5 + dx * bend * len * 0.45;
    const ex = x + Math.cos(angle + bend) * len;
    const ey = y + Math.sin(angle + bend) * len;

    const pts = [];
    for (let i = 0; i <= nPts; i++) {
      const t = i / nPts;
      const u = 1 - t;
      const bx = u * u * x + 2 * u * t * cx + t * t * ex;
      const by = u * u * y + 2 * u * t * cy + t * t * ey;
      pts.push({ x: bx, y: by });
      if (bx < minX) minX = bx;
      if (bx > maxX) maxX = bx;
      if (by < minY) minY = by;
    }

    const dur = 0.26 + r.range(0, 0.1);
    branches.push({ pts, width, depth, t0, dur });
    count++;

    const endAngle = angle + bend;
    const tipX = pts[nPts].x;
    const tipY = pts[nPts].y;

    // leaves along the branch
    if (depth >= 1 && len > 26) {
      const nLeaf = r.int(1, 3);
      for (let i = 0; i < nLeaf; i++) {
        const t = r.range(0.35, 0.95);
        const fi = t * nPts;
        const i0 = Math.min(nPts - 1, Math.floor(fi));
        const f = fi - i0;
        const lx = pts[i0].x + (pts[i0 + 1].x - pts[i0].x) * f;
        const ly = pts[i0].y + (pts[i0 + 1].y - pts[i0].y) * f;
        const tang = angle + bend * t;
        const side = r.chance(0.5) ? 1 : -1;
        const la = tang + side * r.range(55, 115) * DEG;
        addLeaf(lx, ly, la, r.range(9, 17) * (0.75 + 0.35 * (1 - depth / maxDepth)), t0 + dur * (0.35 + t * 0.6));
      }
    }

    const done = depth >= maxDepth || len < 24 || count >= 86;
    if (done) {
      if (r.chance(flowerChance)) {
        flowers.push({
          x: tipX, y: tipY, angle: endAngle,
          type: flowerType, color: flowerColor,
          size: r.range(7, 13) * (1 - depth * 0.05),
          t0: t0 + dur * 0.9,
          petals: r.int(5, 8),
          n: r.int(3, 6),
        });
      } else if (depth >= 2) {
        addLeaf(tipX, tipY, endAngle + r.range(-0.9, 0.9), r.range(12, 20), t0 + dur * 0.85);
      }
      return;
    }

    const n = depth === 0 ? r.int(2, 3) : r.chance(0.7) ? 2 : 3;
    if (depth === 0) trunkKids = n;
    for (let i = 0; i < n; i++) {
      let off = n === 1
        ? r.range(-0.2, 0.2)
        : -spread + (2 * spread * i) / (n - 1) + r.range(-0.14, 0.14);
      if (depth === 0 && i === Math.floor(n / 2)) off *= 0.3; // keep a main axis-ish
      grow(
        tipX, tipY,
        endAngle + off,
        len * lenRatio * r.range(0.82, 1.12),
        Math.max(1.1, width * r.range(0.58, 0.74)),
        depth + 1,
        t0 + dur * r.range(0.55, 0.85)
      );
    }
  };

  grow(0, 0, -Math.PI / 2 + r.range(-0.08, 0.08), trunkLen, trunkW, 0, 0);

  // Normalise the growth timeline so everything finishes by g = 1.
  let maxEnd = 0.001;
  for (const b of branches) maxEnd = Math.max(maxEnd, b.t0 + b.dur);
  for (const b of branches) { b.t0 /= maxEnd; b.dur /= maxEnd; }
  for (const l of leaves) l.t0 /= maxEnd;
  for (const f of flowers) f.t0 /= maxEnd;

  const height = -minY + 34;
  const width = maxX - minX + 44;
  const centerX = (minX + maxX) / 2;

  return {
    branches, leaves, flowers, bark, width, height, centerX,
    leafAspect,
    stats: {
      depth: maxDepth,
      branches: branches.length,
      leaves: leaves.length,
      flowers: flowers.length,
      spread: Math.round(spread / DEG),
    },
    rule: trunkKids >= 3 ? 'F → F[+F]F[−F]F' : 'F → F[+F][−F]',
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (p) => p * p * (3 - 2 * p);

export function drawPlant(ctx, plant, opts) {
  const {
    x, y, scale = 1, g = 1, t = 0,
    wind = 1, phase = 0, sway = 5,
  } = opts;
  const gg = clamp01(g);
  if (gg <= 0.002) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const H = plant.height || 150;
  const off = (py) => {
    if (wind <= 0) return 0;
    const h = -py;
    if (h <= 0) return 0;
    const k = Math.min(1, h / H);
    return wind * sway * Math.pow(k, 1.6) * Math.sin(t * 1.15 + phase + h * 0.016);
  };
  const P = (p) => ({ x: p.x + off(p.y), y: p.y });

  // branches (one stroke each — the whole skeleton stays cheap to draw)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = plant.bark;
  for (const b of plant.branches) {
    const prog = (gg - b.t0) / b.dur;
    if (prog <= 0) continue;
    const p = clamp01(prog);
    const pts = b.pts;
    const nSeg = pts.length - 1;
    const reach = p * nSeg;
    let lastFull = Math.floor(reach);
    if (lastFull >= nSeg) lastFull = nSeg - 1;

    ctx.beginPath();
    const s0 = P(pts[0]);
    ctx.moveTo(s0.x, s0.y);
    for (let i = 0; i < lastFull; i++) {
      const s = P(pts[i + 1]);
      ctx.lineTo(s.x, s.y);
    }
    const frac = reach - lastFull;
    if (frac > 0 && lastFull < nSeg) {
      const a = pts[lastFull];
      const bpt = pts[lastFull + 1];
      const s = P({ x: a.x + (bpt.x - a.x) * frac, y: a.y + (bpt.y - a.y) * frac });
      ctx.lineTo(s.x, s.y);
    }
    ctx.lineWidth = b.width;
    ctx.stroke();
  }

  // leaves
  for (const lf of plant.leaves) {
    const p = ease(clamp01((gg - lf.t0) / 0.14));
    if (p <= 0) continue;
    const base = P(lf);
    ctx.save();
    ctx.translate(base.x, base.y);
    ctx.rotate(lf.angle + (1 - p) * 0.6 * (lf.flip ? -1 : 1));
    const h = lf.size * p;
    const w = lf.size * plant.leafAspect * p;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(h * 0.4, -w, h, 0);
    ctx.quadraticCurveTo(h * 0.4, w, 0, 0);
    ctx.fillStyle = lf.color;
    ctx.fill();
    if (lf.size > 11) {
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(h * 0.82, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // flowers
  for (const fl of plant.flowers) {
    const p = ease(clamp01((gg - fl.t0) / 0.16));
    if (p <= 0) continue;
    const c = P(fl);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(p, p);

    if (fl.type === 'daisy') {
      ctx.rotate(fl.angle * 0.25);
      const s = fl.size;
      ctx.fillStyle = fl.color;
      for (let i = 0; i < fl.petals; i++) {
        const a = (i / fl.petals) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(s * 0.55, 0, s * 0.5, s * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#f0b429';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(140,90,20,0.7)';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (fl.type === 'bell') {
      const s = fl.size;
      ctx.strokeStyle = plant.bark;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, s * 0.35);
      ctx.stroke();
      ctx.fillStyle = fl.color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(-s * 0.8, s * 0.5, -s * 0.7, s * 1.35, 0, s * 1.4);
      ctx.bezierCurveTo(s * 0.7, s * 1.35, s * 0.8, s * 0.5, 0, s * 0.3);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, s * 1.35, s * 0.5, s * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (fl.type === 'cluster') {
      const s = fl.size;
      ctx.fillStyle = fl.color;
      for (let i = 0; i < fl.n; i++) {
        const a = (i / fl.n) * Math.PI * 2 + fl.angle;
        const rr = s * 0.5 * (0.75 + 0.35 * ((i * 7) % 3) / 2);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f6efe2';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else { // spike
      const s = fl.size;
      ctx.rotate(fl.angle);
      ctx.fillStyle = fl.color;
      for (let i = 0; i < fl.n + 2; i++) {
        const d = i * s * 0.5;
        ctx.beginPath();
        ctx.arc(d, 0, Math.max(0.8, s * 0.3 * (1 - i * 0.1)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

// The seed sitting on the soil before anything grows.
export function drawSeed(ctx, x, y, t) {
  const pulse = 1 + 0.05 * Math.sin(t * 2.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,7,5,0.75)';
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.ellipse(0, -5.5, 5.5, 7.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,220,175,0.85)';
  ctx.beginPath();
  ctx.ellipse(-1.6, -7.6, 1.7, 2.6, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(1.5, -10);
  ctx.quadraticCurveTo(3.5, -5.5, 1.8, -1);
  ctx.stroke();
  ctx.restore();
}
