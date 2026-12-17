// The herbarium: pressed specimens rendered once to card canvases,
// each grown from a seed word with its own Latin-ish name and field notes.
import { generatePlant, drawPlant } from './plant.js';
import { makeSpecimen } from './species.js';

const INITIAL_WORDS = ['aurora', 'basalt', 'cinder', 'dovetail', 'ephemera', 'fathom'];
const POOL = [
  'glacier', 'hollow', 'inkwell', 'jetty', 'kestrel', 'loom',
  'meridian', 'nectar', 'obsidian', 'quill', 'riven', 'sable',
];
const MAX_CARDS = 12;

const grid = document.getElementById('cards');
const gatherBtn = document.getElementById('gather-btn');

const entries = []; // { canvas, ctx, plant, g, animating }
let poolIdx = 0;
let cardCount = 0;
const observers = [];

function dots(n) {
  let html = '';
  for (let i = 0; i < 5; i++) {
    html += `<i class="${i < n ? 'on' : 'off'}">${i < n ? '●' : '○'}</i>`;
  }
  return html;
}

function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

function drawEntry(e, size) {
  const { canvas, ctx, plant, g } = e;
  const { w, h } = size || fitCanvas(canvas, ctx);

  // specimen sheet background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0c1117');
  bg.addColorStop(1, '#080b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // inner frame + corner ticks
  ctx.strokeStyle = 'rgba(239,231,214,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(9.5, 9.5, w - 19, h - 19);
  ctx.strokeStyle = 'rgba(230,180,92,0.55)';
  const tick = 9;
  const corners = [
    [9.5, 9.5, 1, 1],
    [w - 9.5, 9.5, -1, 1],
    [9.5, h - 9.5, 1, -1],
    [w - 9.5, h - 9.5, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * tick, cy);
    ctx.stroke();
  }

  // horizon line the specimen is mounted on
  const baseY = h * 0.86;
  ctx.strokeStyle = 'rgba(239,231,214,0.1)';
  ctx.beginPath();
  ctx.moveTo(14, baseY);
  ctx.lineTo(w - 14, baseY);
  ctx.stroke();

  // the plant, scaled to fit and centred on its bounding box
  const s = Math.min((w - 46) / plant.width, (baseY - 30) / plant.height, 1.5);
  drawPlant(ctx, plant, {
    x: w / 2 - plant.centerX * s,
    y: baseY,
    scale: s,
    g,
    t: 0,
    wind: 0,
  });

  // sheet number
  ctx.font = '600 9px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(239,231,214,0.4)';
  ctx.letterSpacing = '1.5px';
  ctx.fillText(`N. ${String(e.no).padStart(3, '0')}`, w - 18, 26);
  ctx.letterSpacing = '0px';
}

function makeCard(word) {
  cardCount++;
  const spec = makeSpecimen(word);
  const plant = generatePlant(word);
  const no = cardCount;

  const el = document.createElement('article');
  el.className = 'card reveal';
  el.style.setProperty('--d', `${(entries.length % 3) * 0.12}s`);
  el.innerHTML = `
    <div class="card__sheet">
      <canvas aria-label="Pressed specimen of ${spec.name}" role="img"></canvas>
      <span class="card__no">no. ${String(no).padStart(3, '0')}</span>
    </div>
    <div class="card__meta">
      <h3 class="binomial">${spec.name}</h3>
      <p class="card__row"><span>seed</span><b>${word}</b></p>
      <p class="card__row"><span>habitat</span><b>${spec.habitat}</b></p>
      <p class="card__row"><span>bloom</span><b>${spec.bloom}</b></p>
      <p class="card__row"><span>rarity</span><b class="dots">${dots(spec.rarity)}</b></p>
    </div>`;
  grid.appendChild(el);

  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const entry = { canvas, ctx, plant, g: 0, animating: false, no, visible: false, el };
  entries.push(entry);

  const io = new IntersectionObserver(
    (records) => {
      for (const rec of records) {
        if (rec.isIntersecting) {
          entry.visible = true;
          entry.animating = true;
          io.disconnect();
        }
      }
    },
    { threshold: 0.25 }
  );
  io.observe(el);
  observers.push(io);

  drawEntry(entry);
  return el;
}

export function init() {
  INITIAL_WORDS.forEach((w) => makeCard(w));
  gatherBtn.addEventListener('click', () => {
    if (poolIdx >= POOL.length) return;
    makeCard(POOL[poolIdx++]);
    if (poolIdx >= POOL.length) {
      gatherBtn.disabled = true;
      gatherBtn.textContent = 'The cabinet is full';
    }
  });
}

export function resize() {
  for (const e of entries) {
    if (e.g >= 1) drawEntry(e);
  }
}

export function frame(ts) {
  const t = ts / 1000;
  for (const e of entries) {
    if (!e.animating) continue;
    if (e.startT === undefined) e.startT = t;
    e.g = Math.min(1, (t - e.startT) / 1.7);
    drawEntry(e);
    if (e.g >= 1) e.animating = false;
  }
}
