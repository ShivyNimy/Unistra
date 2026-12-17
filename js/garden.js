// The garden: a fixed full-screen scene that shifts from dusk to dawn
// while plants grow with your scroll (or on click / by sowing a word).
import { rngFrom } from './rng.js';
import { generatePlant, drawPlant, drawSeed } from './plant.js';
import { makeSpecimen } from './species.js';

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d', { alpha: false });

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR_CAP = 1.6;
const MAX_PLANTS = 19;
const SOIL_BAND = 34;

const INITIAL = [
  { word: 'first-light', x: 0.50, hero: true },
  { word: 'rootstock',   x: 0.10, far: true },
  { word: 'nightshade',  x: 0.22 },
  { word: 'glasswort',   x: 0.33, far: true },
  { word: 'slowriver',   x: 0.42 },
  { word: 'tinwhistle',  x: 0.63, far: true },
  { word: 'paperkite',   x: 0.74 },
  { word: 'lanternfly',  x: 0.86, far: true },
  { word: 'coldfoot',    x: 0.94 },
];

const CLICK_WORDS = [
  'emberfall', 'quietus', 'winterglass', 'marshlight', 'thistledown',
  'riverbend', 'candlewick', 'mothsong', 'bramblehead', 'snowdrift',
  'pondglass', 'featherfall', 'hushpenny', 'larkspur', 'windrow',
];

const SKY_KEYS = [
  { t: 0.00, top: [17, 23, 42],  bot: [56, 47, 74]  }, // dusk
  { t: 0.45, top: [4, 7, 13],    bot: [11, 16, 26]  }, // deep night
  { t: 1.00, top: [26, 21, 45],  bot: [96, 58, 62]  }, // dawn
];

const HILL_LAYERS = [
  { base: 0.795, amp: 58, f: [0.0035, 0.0091, 0.017],  o: [0.4, 2.1, 4.4], color: 'rgb(15,20,33)',  par: 14 },
  { base: 0.822, amp: 40, f: [0.0052, 0.0125, 0.021],  o: [1.9, 5.2, 0.7], color: 'rgb(10,14,24)',  par: 26 },
  { base: 0.843, amp: 24, f: [0.0075, 0.016, 0.028],  o: [3.3, 0.9, 2.6], color: 'rgb(6,9,14)',    par: 44 },
];

let W = 0;
let H = 0;
let DPR = 1;
let groundY = 0;
let scrollP = 0;
let lastTs = 0;
let sceneTime = 0;

let soil = null;
let grainPattern = null;
let glowMoon = null;
let glowFly = null;
let vignette = null;
let stars = [];
let flies = [];
let clickWordIdx = 0;
let visitorCount = 0;

const plants = [];

// ---------------------------------------------------------------- helpers

const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => t * t * (3 - 2 * t);

function skyAt(p) {
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (p >= SKY_KEYS[i].t && p <= SKY_KEYS[i + 1].t) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  }
  const t = b.t === a.t ? 0 : (p - a.t) / (b.t - a.t);
  return [
    [lerp(a.top[0], b.top[0], t), lerp(a.top[1], b.top[1], t), lerp(a.top[2], b.top[2], t)],
    [lerp(a.bot[0], b.bot[0], t), lerp(a.bot[1], b.bot[1], t), lerp(a.bot[2], b.bot[2], t)],
  ];
}

function makeGlow(r, g, b) {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const cc = c.getContext('2d');
  const rg = cc.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  rg.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
  rg.addColorStop(0.28, `rgba(${r},${g},${b},0.32)`);
  rg.addColorStop(1, `rgba(${r},${g},${b},0)`);
  cc.fillStyle = rg;
  cc.fillRect(0, 0, s, s);
  return c;
}

function buildStars() {
  const r = rngFrom('stars');
  stars = Array.from({ length: 150 }, () => ({
    x: r.next(),
    y: r.next() * 0.74,
    s: r.range(0.6, 1.9),
    ph: r.range(0, 6.28),
    sp: r.range(0.4, 1.5),
  }));
}

function buildFlies() {
  const r = rngFrom('flies');
  flies = Array.from({ length: 26 }, () => ({
    x: r.next(),
    base: r.range(0.6, 0.815),
    amp: r.range(6, 26),
    ph: r.range(0, 6.28),
    sp: r.range(0.45, 1.15),
    size: r.range(13, 27),
    vx: r.range(-0.01, 0.01),
  }));
}

function buildSoil() {
  const sh = Math.max(70, H - groundY + 20);
  soil = document.createElement('canvas');
  soil.width = Math.max(1, Math.round(W * DPR));
  soil.height = Math.max(1, Math.round(sh * DPR));
  const c = soil.getContext('2d');
  c.scale(DPR, DPR);

  const g = c.createLinearGradient(0, 0, 0, sh);
  g.addColorStop(0, '#181209');
  g.addColorStop(0.3, '#110d08');
  g.addColorStop(1, '#070505');
  c.fillStyle = g;
  c.fillRect(0, 14, W, sh - 14); // keep the top strip clear so grass reads above the line

  const r = rngFrom('soil' + Math.round(W));
  const speckles = Math.round(W * 0.85);
  for (let i = 0; i < speckles; i++) {
    const x = r.range(0, W);
    const y = r.range(16, sh);
    c.fillStyle = `rgba(${r.int(120, 200)},${r.int(95, 150)},${r.int(60, 110)},${r.range(0.04, 0.13)})`;
    c.beginPath();
    c.arc(x, y, r.range(0.4, 1.6), 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < Math.round(W / 55); i++) {
    const x = r.range(0, W);
    const y = r.range(22, sh - 6);
    const rr = r.range(2, 5.5);
    c.fillStyle = 'rgba(88,82,72,0.2)';
    c.beginPath();
    c.ellipse(x, y, rr, rr * 0.7, r.range(0, 3), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(30,26,20,0.35)';
    c.lineWidth = 1;
    c.stroke();
  }

  // grass along the surface
  const tufts = Math.round(W / 9);
  for (let i = 0; i < tufts; i++) {
    const x = r.range(-4, W + 4);
    const h = r.range(5, 16);
    const lean = r.range(-3.5, 3.5);
    c.strokeStyle = `hsla(${r.range(68, 108)}, ${r.range(25, 46)}%, ${r.range(22, 40)}%, ${r.range(0.5, 0.95)})`;
    c.lineWidth = r.range(0.8, 1.8);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, 15);
    c.quadraticCurveTo(x + lean * 0.4, 15 - h * 0.6, x + lean, 15 - h);
    c.stroke();
  }
  c.strokeStyle = 'rgba(226,196,140,0.13)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 15.5);
  c.lineTo(W, 15.5);
  c.stroke();
}

function buildGrain() {
  const s = 140;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const cc = c.getContext('2d');
  const img = cc.createImageData(s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 90 + Math.random() * 165;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 15;
  }
  cc.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(c, 'repeat');
}

function buildVignette() {
  vignette = ctx.createRadialGradient(
    W / 2, H * 0.48, Math.min(W, H) * 0.22,
    W / 2, H * 0.48, Math.max(W, H) * 0.78
  );
  vignette.addColorStop(0, 'rgba(3,5,9,0)');
  vignette.addColorStop(1, 'rgba(3,5,9,0.55)');
}

// ---------------------------------------------------------------- plants

function freeSlot(xFrac) {
  let x = xFrac;
  for (let tries = 0; tries < 10; tries++) {
    const clash = plants.some((p) => Math.abs(p.xFrac - x) < 0.07);
    if (!clash) return clamp01(x);
    x += xFrac < 0.5 ? 0.065 : -0.065;
    if (x < 0.05 || x > 0.95) x = 0.08 + Math.random() * 0.84;
  }
  return clamp01(x);
}

function addPlant(xFrac, word) {
  if (plants.length >= MAX_PLANTS) return 'full';
  const spec = makeSpecimen(word);
  const plant = generatePlant(word);
  const r = rngFrom('place:' + word + plants.length);
  plants.push({
    plant,
    spec,
    xFrac: freeSlot(xFrac),
    yOffset: 0,
    scale: r.range(0.85, 1.12),
    mode: 'time',
    born: sceneTime,
    phase: r.range(0, 6.28),
    label: { text: spec.name, until: sceneTime + 5.5 },
  });
  return spec;
}

function seedGarden() {
  const r = rngFrom('garden-layout');
  INITIAL.forEach((cfg, i) => {
    const plant = generatePlant(cfg.word);
    const jitter = r.range(-0.06, 0.06);
    plants.push({
      plant,
      spec: makeSpecimen(cfg.word),
      xFrac: cfg.x + (cfg.hero ? 0 : jitter),
      yOffset: cfg.far ? r.range(-16, -8) : 0,
      scale: cfg.hero ? 1.15 : cfg.far ? r.range(0.74, 0.86) : r.range(0.94, 1.1),
      mode: 'scroll',
      hero: !!cfg.hero,
      start: cfg.hero ? 0 : 0.06 + (i - 1) * 0.085,
      span: cfg.hero ? 0.14 : 0.13,
      phase: r.range(0, 6.28),
      label: null,
    });
  });
}

// ---------------------------------------------------------------- drawing

function drawSky(p) {
  const [top, bot] = skyAt(p);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgb(top));
  g.addColorStop(1, rgb(bot));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawStars(p, t) {
  const a = clamp01((p - 0.1) / 0.25) * (1 - clamp01((p - 0.72) / 0.2));
  if (a <= 0.01) return;
  for (const s of stars) {
    const tw = reduced ? 0.8 : 0.6 + 0.4 * Math.sin(t * s.sp + s.ph);
    ctx.globalAlpha = a * tw * 0.9;
    ctx.fillStyle = '#e9edf7';
    ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function drawMoon(p) {
  const fade = 1 - clamp01((p - 0.8) / 0.2) * 0.75;
  if (fade <= 0.02) return;
  const mx = W * (0.76 - 0.2 * p);
  const my = H * (0.16 + 0.1 * p);
  const r = Math.max(24, Math.min(46, Math.min(W, H) * 0.05));
  ctx.globalAlpha = fade;
  ctx.drawImage(glowMoon, mx - r * 4, my - r * 4, r * 8, r * 8);
  ctx.fillStyle = '#f3ead2';
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,14,24,0.16)';
  ctx.beginPath();
  ctx.arc(mx + r * 0.34, my - r * 0.22, r * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,168,140,0.35)';
  ctx.beginPath();
  ctx.arc(mx - r * 0.3, my + r * 0.25, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + r * 0.1, my - r * 0.4, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawHills(p) {
  const off = -110;
  const span = W + 220;
  for (const L of HILL_LAYERS) {
    const dx = -p * L.par;
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.moveTo(off + dx, H);
    for (let x = off; x <= off + span; x += 16) {
      const y = H * L.base
        - L.amp * (
          0.55 * Math.sin(x * L.f[0] + L.o[0]) +
          0.30 * Math.sin(x * L.f[1] + L.o[1]) +
          0.15 * Math.sin(x * L.f[2] + L.o[2])
        );
      ctx.lineTo(x + dx, y);
    }
    ctx.lineTo(off + span + dx, H);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFireflies(p, t, dt, night) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of flies) {
    if (!reduced) {
      f.x += f.vx * dt;
      if (f.x > 1.04) f.x = -0.04;
      if (f.x < -0.04) f.x = 1.04;
    }
    const x = f.x * W;
    const y = H * f.base + Math.sin(t * f.sp + f.ph) * f.amp;
    const pulse = reduced ? 0.7 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.3 + f.ph * 2));
    ctx.globalAlpha = (0.14 + 0.4 * pulse) * night;
    const s = f.size * (0.85 + 0.3 * pulse);
    ctx.drawImage(glowFly, x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPlants(t, p, dt) {
  const wind = reduced ? 0 : 1;
  for (const pl of plants) {
    let g;
    if (pl.mode === 'scroll') {
      g = clamp01((p - pl.start) / pl.span);
    } else {
      g = clamp01((t - pl.born) / 3.2);
    }
    const x = pl.xFrac * W;
    const y = groundY + pl.yOffset + 4;

    if (g <= 0.003) {
      // only the hero plot shows its seed before the first scroll
      if (pl.mode === 'time' || pl.hero) drawSeed(ctx, x, y - 1, t);
    } else {
      drawPlant(ctx, pl.plant, {
        x, y, scale: pl.scale, g, t,
        wind, phase: pl.phase,
      });
    }

    if (pl.label && t < pl.label.until && g > 0.2) {
      const a = Math.min(1, (pl.label.until - t) / 1.1) * Math.min(1, (t - (pl.label.until - 5.5)) / 0.4);
      if (a > 0.01) {
        const ly = y - pl.plant.height * pl.scale - 26;
        ctx.globalAlpha = a;
        ctx.font = 'italic 16px "Iowan Old Style", Palatino, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#efe7d6';
        ctx.shadowColor = 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = 8;
        ctx.fillText(pl.label.text, x, ly);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(230,180,92,${0.75 * a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, ly + 8);
        ctx.lineTo(x, ly + 18);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function draw(t) {
  const p = scrollP;
  const night = 0.35 + 0.65 * clamp01((p - 0.1) / 0.3) * (1 - clamp01((p - 0.75) / 0.25));

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawSky(p);
  drawStars(p, t);
  drawMoon(p);
  drawHills(p);

  if (soil) {
    ctx.drawImage(soil, 0, groundY - 15, W, soil.height / DPR);
  }

  drawPlants(t, p, lastDt);
  drawFireflies(p, t, lastDt, night);

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  if (grainPattern) {
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, W, H);
  }
}

let lastDt = 0.016;

// ---------------------------------------------------------------- public API

export function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  groundY = Math.round(H * 0.84);
  buildSoil();
  buildGrain();
  buildVignette();
}

export function init() {
  glowMoon = makeGlow(244, 236, 214);
  glowFly = makeGlow(214, 232, 140);
  buildStars();
  buildFlies();
  seedGarden();
  resize();
}

export function frame(ts) {
  const t = ts / 1000;
  const dt = lastTs ? Math.min(0.05, t - lastTs) : 0.016;
  lastTs = t;
  lastDt = dt;
  sceneTime = t;
  draw(t);
}

export function setScroll(p) {
  scrollP = clamp01(p);
}

export function getGroundY() {
  return groundY;
}

export function count() {
  return plants.length;
}

export function hasRoom() {
  return plants.length < MAX_PLANTS;
}

export function tryPlant(px, py) {
  if (py < groundY - SOIL_BAND) return null;
  if (plants.length >= MAX_PLANTS) return 'full';
  const word = CLICK_WORDS[clickWordIdx++ % CLICK_WORDS.length] + (clickWordIdx > CLICK_WORDS.length ? '-' + (++visitorCount) : '');
  return addPlant(px / W, word);
}

export function sowWord(rawWord) {
  if (plants.length >= MAX_PLANTS) return 'full';
  const x = 0.08 + Math.random() * 0.84;
  return addPlant(x, rawWord);
}
