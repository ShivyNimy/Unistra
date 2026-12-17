// Boot: one animation loop, scroll wiring, the demo vitrine, sowing, planting.
import * as garden from './garden.js';
import * as herbarium from './herbarium.js';
import { generatePlant, drawPlant } from './plant.js';
import { makeSpecimen } from './species.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const bar = document.getElementById('progress-bar');
const countEl = document.getElementById('count');
const roomEl = document.getElementById('room');
const toastEl = document.getElementById('toast');
const toastName = toastEl.querySelector('.toast__name');
const toastSub = toastEl.querySelector('.toast__sub');

// ---------------------------------------------------------------- reveal
// set up first so content is never stuck invisible if the scene fails

const revealIO = new IntersectionObserver(
  (records) => {
    for (const rec of records) {
      if (rec.isIntersecting) {
        rec.target.classList.add('is-visible');
        revealIO.unobserve(rec.target);
      }
    }
  },
  { threshold: 0.15 }
);
function observeReveals() {
  document.querySelectorAll('.reveal').forEach((el) => {
    if (!el.dataset.observed) {
      el.dataset.observed = '1';
      revealIO.observe(el);
    }
  });
}
observeReveals();

// ---------------------------------------------------------------- scene

try {
  garden.init();
  herbarium.init();
} catch (err) {
  console.error('garden init failed:', err);
}
observeReveals(); // pick up herbarium cards

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? window.scrollY / max : 0;
  garden.setScroll(p);
  bar.style.transform = `scaleX(${p})`;
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  try {
    garden.resize();
    herbarium.resize();
    sizeDemo();
  } catch (err) {
    console.error(err);
  }
  onScroll();
});
onScroll();

function loop(ts) {
  try {
    garden.frame(ts);
    herbarium.frame(ts);
    demoFrame(ts);
  } catch (err) {
    console.error('frame error:', err);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------------------------------------------------------------- toast

let toastTimer = 0;
function toast(name, sub) {
  toastName.textContent = name;
  toastSub.textContent = sub || '';
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4200);
}

function updateCount() {
  countEl.textContent = garden.count();
  roomEl.textContent = garden.hasRoom() ? 'room enough' : 'the soil is full';
}
updateCount();

// ---------------------------------------------------------------- demo vitrine

const demoCanvas = document.getElementById('demo-canvas');
const demoCtx = demoCanvas.getContext('2d');
const demoName = document.getElementById('demo-name');
const rulesCode = document.getElementById('rules-code');
const statsEl = document.getElementById('stats');
const reseedBtn = document.getElementById('reseed-btn');

const DEMO_WORDS = [
  'whisperdown', 'saltmarsh', 'emberfall', 'quietus',
  'winterglass', 'marshlight', 'thistledown',
];
let demoIdx = 0;
let demoPlant = null;
let demoStart = 0;
let demoVisible = false;
let demoSize = { w: 1, h: 1 };

function sowDemo() {
  const word = DEMO_WORDS[demoIdx++ % DEMO_WORDS.length];
  demoPlant = generatePlant(word);
  const spec = makeSpecimen(word);
  demoName.textContent = spec.name;
  rulesCode.textContent = `${demoPlant.rule}\n∠ → ${demoPlant.stats.spread}° · depth ${demoPlant.stats.depth}`;
  const s = demoPlant.stats;
  statsEl.innerHTML = `
    <li><span>depth</span><b>${s.depth}</b></li>
    <li><span>branches</span><b>${s.branches}</b></li>
    <li><span>leaves</span><b>${s.leaves}</b></li>
    <li><span>flowers</span><b>${s.flowers}</b></li>
    <li><span>spread</span><b>${s.spread}°</b></li>
    <li><span>seed</span><b id="stat-seed">${word}</b></li>`;
  demoStart = performance.now() / 1000;
}

function sizeDemo() {
  const rect = demoCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  demoSize = {
    w: Math.max(1, Math.round(rect.width)),
    h: Math.max(1, Math.round(rect.height)),
  };
  demoCanvas.width = Math.round(demoSize.w * dpr);
  demoCanvas.height = Math.round(demoSize.h * dpr);
  demoCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawDemo(t) {
  const { w, h } = demoSize;
  demoCtx.clearRect(0, 0, w, h);

  // faint vitrine grid
  demoCtx.strokeStyle = 'rgba(239,231,214,0.05)';
  demoCtx.lineWidth = 1;
  for (let gx = 0; gx <= w; gx += Math.max(24, Math.round(w / 10))) {
    demoCtx.beginPath();
    demoCtx.moveTo(gx + 0.5, 0);
    demoCtx.lineTo(gx + 0.5, h);
    demoCtx.stroke();
  }
  for (let gy = 0; gy <= h; gy += Math.max(24, Math.round(h / 10))) {
    demoCtx.beginPath();
    demoCtx.moveTo(0, gy + 0.5);
    demoCtx.lineTo(w, gy + 0.5);
    demoCtx.stroke();
  }

  const baseY = h * 0.9;
  demoCtx.strokeStyle = 'rgba(239,231,214,0.16)';
  demoCtx.beginPath();
  demoCtx.moveTo(12, baseY);
  demoCtx.lineTo(w - 12, baseY);
  demoCtx.stroke();

  if (!demoPlant) return;
  const elapsed = t - demoStart;
  const g = reduced ? 1 : Math.min(1, elapsed / 2.1);
  const scale = Math.min((w - 44) / demoPlant.width, (baseY - 26) / demoPlant.height, 1.4);
  drawPlant(demoCtx, demoPlant, {
    x: w / 2 - demoPlant.centerX * scale,
    y: baseY,
    scale,
    g,
    t,
    wind: reduced ? 0 : 0.7,
    phase: 1.3,
  });
}

function demoFrame(ts) {
  if (!demoVisible) return;
  drawDemo(ts / 1000);
}

// size + seed BEFORE observing, so a mid-page reload can't get stuck hidden
sizeDemo();
sowDemo();
demoVisible = false;

const demoIO = new IntersectionObserver(
  (records) => {
    for (const rec of records) {
      if (rec.isIntersecting) {
        demoStart = performance.now() / 1000; // replay growth on view
        demoVisible = true;
        demoIO.disconnect();
      } else {
        demoVisible = false;
      }
    }
  },
  { threshold: 0.2 }
);
demoIO.observe(demoCanvas);

reseedBtn.addEventListener('click', () => {
  sowDemo();
  demoVisible = true;
});

// ---------------------------------------------------------------- sowing words

const sowForm = document.getElementById('sow-form');
const sowInput = document.getElementById('sow-input');
const sownBox = document.getElementById('sown');
const chips = document.getElementById('chips');

sowForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const word = sowInput.value.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 28);
  if (!word) return;
  const res = garden.sowWord(word);
  if (res === 'full') {
    toast('The soil is full', 'the garden can hold no more specimens');
    return;
  }
  const chip = document.createElement('li');
  chip.textContent = word;
  chips.appendChild(chip);
  sownBox.hidden = false;
  sowInput.value = '';
  toast(res.name, `grown from “${word}” · ${res.rarityWord}`);
  updateCount();
});

// ---------------------------------------------------------------- planting by click

const INTERACTIVE = 'a, button, input, textarea, select, label, .panel, .nav, .footer, .toast, .card';

function canPlantAt(target, clientY) {
  if (target && target.closest && target.closest(INTERACTIVE)) return false;
  return clientY > garden.getGroundY() - 34;
}

document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (!canPlantAt(e.target, e.clientY)) return;
  const res = garden.tryPlant(e.clientX, e.clientY);
  if (res === 'full') {
    toast('The soil is full', 'the garden can hold no more specimens');
    return;
  }
  if (res) {
    toast(res.name, `a volunteer · ${res.habitat}`);
    updateCount();
  }
});

document.addEventListener('pointermove', (e) => {
  document.body.classList.toggle('can-plant', canPlantAt(e.target, e.clientY));
}, { passive: true });
