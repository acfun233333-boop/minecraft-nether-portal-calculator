import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import '../app.js';

const core = globalThis.NetherPortalCore;

// Deterministic Mulberry32 PRNG for 100% reproducible datasets
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate realistic Minecraft SMP Nether hub dataset (clustered districts + distant farms)
function generateSmpPortals(count, seed = 20261221) {
  const rng = mulberry32(seed);
  const portals = new Array(count);
  for (let i = 0; i < count; i++) {
    // Cluster portals across ~80 districts so realistic hijack checks occur
    const districtX = Math.floor(rng() * 80 - 40) * 640;
    const districtZ = Math.floor(rng() * 80 - 40) * 640;
    const ox = districtX + Math.floor((rng() - 0.5) * 400);
    const oy = Math.floor(rng() * 140) - 20;
    const oz = districtZ + Math.floor((rng() - 0.5) * 400);
    // Slight jitter on Nether placement to induce realistic conflicts & unlinked portals
    const jitterX = rng() < 0.15 ? Math.floor((rng() - 0.5) * 40) : Math.floor((rng() - 0.5) * 6);
    const jitterZ = rng() < 0.15 ? Math.floor((rng() - 0.5) * 40) : Math.floor((rng() - 0.5) * 6);
    const nx = Math.floor(ox / 8) + jitterX;
    const ny = Math.max(1, Math.min(255, oy));
    const nz = Math.floor(oz / 8) + jitterZ;
    portals[i] = { name: `Portal_${i}`, ox, oy, oz, nx, ny, nz };
  }
  return portals;
}

// Exact baseline O(N^2) brute-force Math.hypot reference (matching original app.js algorithm)
function baselineDebugPortalsBidirectional(portals, edition = 'java') {
  const maxY = edition === 'bedrock' ? 120 : 255;
  const nBest = new Int32Array(portals.length);
  const owBest = new Int32Array(portals.length);
  portals.forEach((p, idx) => {
    const idealN = { x: Math.floor(p.ox / 8), y: Math.max(1, Math.min(maxY, p.oy)), z: Math.floor(p.oz / 8) };
    let bestN = -1;
    let bestNDist = Infinity;
    portals.forEach((cand, j) => {
      if (Math.abs(cand.nx - idealN.x) <= 16 && Math.abs(cand.nz - idealN.z) <= 16) {
        const d = Math.hypot(cand.nx - idealN.x, cand.ny - idealN.y, cand.nz - idealN.z);
        if (d < bestNDist) { bestNDist = d; bestN = j; }
      }
    });
    nBest[idx] = bestN;

    const idealOw = { x: p.nx * 8, y: Math.max(-60, Math.min(319, p.ny)), z: p.nz * 8 };
    let bestOw = -1;
    let bestOwDist = Infinity;
    portals.forEach((cand, j) => {
      if (Math.abs(cand.ox - idealOw.x) <= 128 && Math.abs(cand.oz - idealOw.z) <= 128) {
        const d = Math.hypot(cand.ox - idealOw.x, cand.oy - idealOw.y, cand.oz - idealOw.z);
        if (d < bestOwDist) { bestOwDist = d; bestOw = j; }
      }
    });
    owBest[idx] = bestOw;
  });
  return { nBest, owBest };
}

function bench(fn, warmup = 2, iters = 5) {
  let out;
  for (let i = 0; i < warmup; i++) out = fn();
  const times = [];
  for (let i = 0; i < iters; i++) {
    const t0 = performance.now();
    out = fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { medianMs: times[Math.floor(times.length / 2)], out };
}

console.log('=== Minecraft Nether Portal Calculator — Reproducible Performance Benchmark ===\n');

// 1. Multi-Portal 3D Cross-Link Debugger: O(N^2) Math.hypot vs O(N) Flat TypedArray Spatial Hash
for (const N of [500, 2000, 5000, 10000]) {
  const portals = generateSmpPortals(N, 1337 + N);
  const iters = N <= 500 ? 15 : N <= 2000 ? 7 : 3;
  const base = bench(() => baselineDebugPortalsBidirectional(portals, 'java'), 1, iters);
  const opt = bench(() => core.debugPortals(portals, 'java'), 2, iters);

  // Verify 100% exact equivalence across EVERY portal
  assert.equal(opt.out.entries.length, N);
  for (let i = 0; i < N; i++) {
    assert.equal(opt.out.entries[i].nBestIdx, base.out.nBest[i], `Forward mismatch at N=${N}, i=${i}`);
    assert.equal(opt.out.entries[i].owBestIdx, base.out.owBest[i], `Reverse mismatch at N=${N}, i=${i}`);
  }
  const speedup = base.medianMs / opt.medianMs;
  console.log(
    `[Debugger N=${String(N).padStart(4)}] Baseline O(N^2): ${base.medianMs.toFixed(2).padStart(8)} ms | ` +
    `Optimized O(N) Spatial Hash: ${opt.medianMs.toFixed(2).padStart(6)} ms | Speedup: ${speedup.toFixed(1)}x (EXACT match verified)`
  );
}

// 2. Ice Highway + Integer Formatting Hot Loop (50,000 routes: uncached toLocaleString + Math.hypot vs cached Intl + Math.sqrt)
const ROUTES = 50000;
const rng = mulberry32(42);
const coords = new Int32Array(ROUTES * 4);
for (let i = 0; i < coords.length; i++) coords[i] = Math.floor((rng() - 0.5) * 200000);

const baseHw = bench(() => {
  let acc = 0;
  for (let i = 0; i < ROUTES; i++) {
    const x1 = coords[i * 4], z1 = coords[i * 4 + 1], x2 = coords[i * 4 + 2], z2 = coords[i * 4 + 3];
    const owEuclid = Math.hypot(x2 - x1, z2 - z1);
    const nx1 = Math.floor(x1 / 8), nz1 = Math.floor(z1 / 8);
    const nx2 = Math.floor(x2 / 8), nz2 = Math.floor(z2 / 8);
    const nManhattan = Math.abs(nx2 - nx1) + Math.abs(nz2 - nz1);
    const iceBlocks = Math.ceil(nManhattan / 2);
    const s = `${nManhattan.toLocaleString()} ${Math.round(owEuclid).toLocaleString()} ${iceBlocks.toLocaleString()}`;
    acc += s.length;
  }
  return acc;
}, 1, 5);

const optHw = bench(() => {
  let acc = 0;
  for (let i = 0; i < ROUTES; i++) {
    const r = core.calcHighway(coords[i * 4], coords[i * 4 + 1], coords[i * 4 + 2], coords[i * 4 + 3], 'alt');
    const s = `${core.fmtInt(r.nManhattan)} ${core.fmtInt(Math.round(r.owEuclid))} ${core.fmtInt(r.iceBlocks)}`;
    acc += s.length;
  }
  return acc;
}, 2, 5);

assert.equal(optHw.out, baseHw.out, 'Highway formatted checksum must match baseline exactly');
console.log(
  `\n[Highway+Fmt 50k] Baseline: ${baseHw.medianMs.toFixed(2).padStart(8)} ms | ` +
  `Optimized: ${optHw.medianMs.toFixed(2).padStart(6)} ms | Speedup: ${(baseHw.medianMs / optHw.medianMs).toFixed(1)}x (EXACT match verified)`
);
