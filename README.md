# The Impossible Garden

A unique, dependency-free website: a **digital herbarium of plants that never existed**.
Everything you see is grown procedurally in the browser from a single seed word —
no images, no frameworks, just canvas, maths, and a little botany.

## What it does

- **A living garden scene** — a fixed full-screen canvas that moves from dusk to deep
  night to dawn as you scroll, with hills, stars, a setting moon, fireflies and soil.
- **Scroll-driven growth** — nine specimens sprout from seeds and grow branch by branch
  as you move down the page (scroll back up and they retreat).
- **Click the soil** — plant a volunteer specimen anywhere on the ground (up to 19 plots).
- **Sow a word** — type a word and it becomes a deterministic seed: the *same word always
  grows the same plant*, with its own Latin-ish binomial, habitat and rarity.
- **A Grammar of Growth** — an interactive L-system vitrine: watch a rewriting rule
  (`F → F[+F]F[−F]F`) build a plant in real time, with its stats.
- **The Herbarium** — pressed specimen cards, each mounted, numbered and annotated,
  with a cabinet you can keep gathering from.

## Run it

Any static file server works (ES modules need `http://`, not `file://`):

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

or

```bash
npm start        # same thing, if you have Node + Python
```

## Structure

```
index.html          page structure & copy
css/styles.css      dark botanical editorial styling
js/rng.js           deterministic hashing + seeded RNG (cyrb123 + mulberry32)
js/species.js       binomials, habitats, bloom times, rarity
js/plant.js         recursive branch generation + growth-parameterised renderer
js/garden.js        the full-screen scene (sky, hills, soil, fireflies, planting)
js/herbarium.js     specimen cards rendered to canvas
js/main.js          boot, scroll, demo vitrine, sowing, toasts
```

Zero dependencies, zero build step, no network requests at runtime.
Respects `prefers-reduced-motion`.
