import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import '../app.js';

const core = globalThis.NetherPortalCore;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ============================================================================
// Zero-Dependency Deterministic Property-Based Testing Kernel (Mulberry32 + Shrinker)
// ============================================================================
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

const genInt = (lo, hi) => (rng) => lo + Math.floor(rng() * (hi - lo + 1));
const genPick = (arr) => (rng) => arr[Math.floor(rng() * arr.length)];

function shrinkInt(n) {
  const out = [];
  if (n === 0) return out;
  out.push(0);
  if (n < 0) out.push(-n);
  const half = Math.trunc(n / 2);
  if (half !== n && half !== 0) out.push(half);
  const step = n > 0 ? n - 1 : n + 1;
  if (step !== n && step !== half) out.push(step);
  return out;
}

function shrinkValue(val) {
  if (typeof val === 'number' && Number.isInteger(val)) return shrinkInt(val);
  if (Array.isArray(val)) {
    const out = [];
    if (val.length > 0) {
      out.push(val.slice(0, Math.floor(val.length / 2)));
      out.push(val.slice(1));
      out.push(val.slice(0, -1));
    }
    for (let i = 0; i < Math.min(val.length, 6); i++) {
      for (const s of shrinkValue(val[i])) {
        const copy = val.slice();
        copy[i] = s;
        out.push(copy);
      }
    }
    return out;
  }
  if (val && typeof val === 'object') {
    const out = [];
    for (const k of Object.keys(val)) {
      for (const s of shrinkValue(val[k])) {
        out.push({ ...val, [k]: s });
      }
    }
    return out;
  }
  return [];
}

function forall({ seed = 20261221, runs = 500, gen }, predicate) {
  const rng = mulberry32(seed);
  for (let i = 0; i < runs; i++) {
    let sample = gen(rng, i);
    try {
      predicate(sample);
    } catch (err) {
      // Deterministic greedy counterexample shrinker
      let shrunk = true;
      let steps = 0;
      let lastErr = err;
      while (shrunk && steps < 80) {
        shrunk = false;
        for (const cand of shrinkValue(sample)) {
          steps++;
          try {
            predicate(cand);
          } catch (candErr) {
            sample = cand;
            lastErr = candErr;
            shrunk = true;
            break;
          }
        }
      }
      throw new Error(`Property failed (seed=${seed}, run=${i}, shrunk=${JSON.stringify(sample)}): ${lastErr.message}`);
    }
  }
}

// Reference O(N) brute-force nearest-in-box oracle
function bruteForceNearest(xs, ys, zs, tx, ty, tz, r) {
  let bestIdx = -1;
  let bestD2 = Infinity;
  for (let j = 0; j < xs.length; j++) {
    const dx = xs[j] - tx;
    const dz = zs[j] - tz;
    if (Math.abs(dx) <= r && Math.abs(dz) <= r) {
      const dy = ys[j] - ty;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = j;
      }
    }
  }
  return { bestIdx, bestD2 };
}

// ============================================================================
// Property & Regression Test Suite
// ============================================================================

test('PBT Engine: counterexample shrinker minimizes failing inputs deterministically', () => {
  let caught = '';
  try {
    forall({ seed: 7, runs: 50, gen: genInt(10, 500) }, (n) => {
      assert.ok(n < 42, 'must be < 42');
    });
  } catch (e) {
    caught = e.message;
  }
  assert.match(caught, /shrunk=42/);
});

test('P1: 8:1 floor division, negative-coord safety, round-trip bound & monotonicity', () => {
  // Explicit negative boundary regression checks (historical floor vs trunc bug)
  const negCases = [
    [-1, -1], [-7, -1], [-8, -1], [-9, -2], [-12, -2], [-16, -2], [-17, -3],
    [0, 0], [1, 0], [7, 0], [8, 1], [9, 1], [-30000000, -3750000], [30000000, 3750000],
  ];
  for (const [ow, expectedN] of negCases) {
    const r = core.convertCoords(ow, 64, ow, 'ow2n', 'java');
    assert.equal(r.outX, expectedN, `ow2n(${ow}) expected ${expectedN}`);
    assert.equal(r.outZ, expectedN);
  }

  forall({
    seed: 101,
    runs: 2000,
    gen: (rng) => {
      const edge = rng() < 0.15;
      const pickCoord = () => (edge
        ? genPick([-30000000, -29999984, -17, -16, -9, -8, -7, -1, 0, 1, 7, 8, 9, 16, 29999984, 30000000])(rng)
        : genInt(-30000000, 30000000)(rng));
      return { x: pickCoord(), y: genInt(-500, 500)(rng), z: pickCoord(), ed: genPick(['java', 'bedrock'])(rng) };
    },
  }, ({ x, y, z, ed }) => {
    const toN = core.convertCoords(x, y, z, 'ow2n', ed);
    assert.equal(toN.outX, Math.floor(x / 8));
    assert.equal(toN.outZ, Math.floor(z / 8));

    // Round-trip error strictly in [0, 7] per axis
    const back = core.convertCoords(toN.outX, toN.outY, toN.outZ, 'n2ow', ed);
    assert.ok(x - back.outX >= 0 && x - back.outX <= 7);
    assert.ok(z - back.outZ >= 0 && z - back.outZ <= 7);
    assert.ok(Math.hypot(x - back.outX, z - back.outZ) <= 7 * Math.SQRT2 + 1e-12);

    // Exact right-inverse for Nether coords within Overworld border
    const nx = Math.max(-3750000, Math.min(3750000, toN.outX));
    const nz = Math.max(-3750000, Math.min(3750000, toN.outZ));
    const ow = core.convertCoords(nx, 64, nz, 'n2ow', ed);
    const rt = core.convertCoords(ow.outX, 64, ow.outZ, 'ow2n', ed);
    assert.equal(rt.outX, nx);
    assert.equal(rt.outZ, nz);

    // Monotonicity
    const step = core.convertCoords(Math.min(core.MAX_COORD, x + 1), y, Math.min(core.MAX_COORD, z + 1), 'ow2n', ed);
    assert.ok(step.outX >= toN.outX && step.outZ >= toN.outZ);
  });
});

test('P2: Edition Y-clamping, Bedrock roof protection & Converter/Debugger/AutoFix consistency', () => {
  forall({
    seed: 202,
    runs: 1000,
    gen: (rng) => ({
      y: genInt(-1000, 1000)(rng),
      dir: genPick(['ow2n', 'n2ow'])(rng),
      ed: genPick(['java', 'bedrock'])(rng),
    }),
  }, ({ y, dir, ed }) => {
    const r = core.convertCoords(0, y, 0, dir, ed);
    if (dir === 'ow2n' && ed === 'bedrock') {
      assert.ok(r.outY >= 1 && r.outY <= 120, `Bedrock Nether Y must be in [1,120], got ${r.outY}`);
    } else if (dir === 'ow2n' && ed === 'java') {
      assert.ok(r.outY >= 1 && r.outY <= 255, `Java Nether Y must be in [1,255], got ${r.outY}`);
    } else {
      assert.ok(r.outY >= -60 && r.outY <= 319, `Overworld Y must be in [-60,319], got ${r.outY}`);
    }

    // Alert invariant
    const expectedAlert = ed === 'bedrock' && y >= 124 ? 'danger' : ed === 'java' && y >= 128 ? 'warn' : 'ok';
    assert.equal(r.alert, expectedAlert);

    // Idempotence of Y clamping
    assert.equal(core.clampNetherY(core.clampNetherY(y, ed), ed), core.clampNetherY(y, ed));
    assert.equal(core.clampOverworldY(core.clampOverworldY(y)), core.clampOverworldY(y));

    // Exact consistency across Converter, Debugger & AutoFix for Java Roof (Y=128+) vs Bedrock
    const idealN = core.convertCoords(800, y, -800, 'ow2n', ed);
    const fixed = core.autoFixPortals([{ name: 'Roof', ox: 800, oy: y, oz: -800, nx: 0, ny: 64, nz: 0 }], ed);
    assert.equal(fixed[0].ny, idealN.outY);
    const dbg = core.debugPortals(fixed, ed);
    assert.equal(dbg.entries[0].idealN.y, idealN.outY);
    assert.equal(dbg.entries[0].ownNDist, 0);
  });

  // Explicit regression for Bug #3B: Java Nether Roof portal at Y=128 stays at Y=128
  const roofHub = [{ name: 'Roof Hub', ox: 240, oy: 128, oz: 480, nx: 30, ny: 128, nz: 60 }];
  const dbgJava = core.debugPortals(roofHub, 'java');
  assert.equal(dbgJava.hasConflict, false);
  assert.equal(dbgJava.entries[0].idealN.y, 128);
  assert.equal(dbgJava.entries[0].ownNDist, 0);
  assert.equal(core.autoFixPortals(roofHub, 'java')[0].ny, 128);
  assert.equal(core.autoFixPortals(roofHub, 'bedrock')[0].ny, 120);
});

test('P3: Origin Euclidean distance exactness (no double-rounding or x8 error amplification)', () => {
  // Explicit regression checks for Bug #6 counterexamples
  const c1 = core.convertCoords(1, 64, 1, 'n2ow', 'java');
  assert.equal(c1.owDist, 11, 'n2ow(1,1) Overworld distance to (8,8) is round(sqrt(128)) = 11, not 8');
  assert.equal(c1.netherDist, 1);

  const c2 = core.convertCoords(2, 64, 3, 'ow2n', 'java');
  assert.equal(c2.netherDist, 0, 'ow2n(2,3) Nether distance is round(sqrt(13)/8) = 0, not 1');
  assert.equal(c2.owDist, 4);

  forall({
    seed: 303,
    runs: 1500,
    gen: (rng) => ({
      x: genInt(-30000000, 30000000)(rng),
      z: genInt(-30000000, 30000000)(rng),
      dir: genPick(['ow2n', 'n2ow'])(rng),
    }),
  }, ({ x, z, dir }) => {
    const r = core.convertCoords(x, 64, z, dir, 'java');
    const trueRaw = Math.hypot(x, z);
    const trueOw = dir === 'ow2n' ? trueRaw : trueRaw * 8;
    const trueN = dir === 'ow2n' ? trueRaw / 8 : trueRaw;
    assert.ok(Math.abs(r.owDist - trueOw) <= 0.5 + 1e-6);
    assert.ok(Math.abs(r.netherDist - trueN) <= 0.5 + 1e-6);
  });
});

test('P4: Spatial Hash Grid exact equivalence to brute-force oracle across all radii & clusters', () => {
  forall({
    seed: 404,
    runs: 250,
    gen: (rng) => {
      const n = genInt(0, 80)(rng);
      const radius = genPick([1, 3, 7, 16, 29, 128])(rng);
      const spread = rng() < 0.5 ? radius * 3 : 30000000;
      const xs = new Int32Array(n), ys = new Int32Array(n), zs = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        // Inject intentional duplicates & exact boundary offsets
        if (i > 0 && rng() < 0.2) {
          xs[i] = xs[i - 1] + genPick([-radius - 1, -radius, 0, radius, radius + 1])(rng);
          ys[i] = ys[i - 1] + genPick([-5, 0, 5])(rng);
          zs[i] = zs[i - 1] + genPick([-radius - 1, -radius, 0, radius, radius + 1])(rng);
          xs[i] = core.clamp(xs[i], -core.MAX_COORD, core.MAX_COORD);
          zs[i] = core.clamp(zs[i], -core.MAX_COORD, core.MAX_COORD);
        } else {
          xs[i] = genInt(-spread, spread)(rng);
          ys[i] = genInt(-60, 255)(rng);
          zs[i] = genInt(-spread, spread)(rng);
        }
      }
      const baseIdx = n > 0 ? genInt(0, n - 1)(rng) : 0;
      const tx = n > 0 && rng() < 0.7 ? core.clamp(xs[baseIdx] + genInt(-radius - 2, radius + 2)(rng), -core.MAX_COORD, core.MAX_COORD) : genInt(-spread, spread)(rng);
      const ty = genInt(-60, 255)(rng);
      const tz = n > 0 && rng() < 0.7 ? core.clamp(zs[baseIdx] + genInt(-radius - 2, radius + 2)(rng), -core.MAX_COORD, core.MAX_COORD) : genInt(-spread, spread)(rng);
      return { xs, ys, zs, tx, ty, tz, radius };
    },
  }, ({ xs, ys, zs, tx, ty, tz, radius }) => {
    const idx = core.buildSpatialIndex(xs, zs, radius);
    const got = core.querySpatialIndex(xs, ys, zs, tx, ty, tz, radius, idx);
    const direct = core.querySpatialIndex(xs, ys, zs, tx, ty, tz, radius, null);
    const exp = bruteForceNearest(xs, ys, zs, tx, ty, tz, radius);
    assert.deepEqual(got, exp);
    assert.deepEqual(direct, exp);
  });

  // Also verify debugPortals forceSpatial=true === forceSpatial=false
  forall({
    seed: 405,
    runs: 150,
    gen: (rng) => {
      const n = genInt(1, 35)(rng);
      const portals = [];
      for (let i = 0; i < n; i++) {
        const ox = genInt(-400, 400)(rng);
        const oy = genInt(-40, 200)(rng);
        const oz = genInt(-400, 400)(rng);
        portals.push({
          name: `P${i}`,
          ox, oy, oz,
          nx: Math.floor(ox / 8) + genInt(-20, 20)(rng),
          ny: genInt(1, 200)(rng),
          nz: Math.floor(oz / 8) + genInt(-20, 20)(rng),
        });
      }
      return { portals, ed: genPick(['java', 'bedrock'])(rng) };
    },
  }, ({ portals, ed }) => {
    const a = core.debugPortals(portals, ed, { forceSpatial: true });
    const b = core.debugPortals(portals, ed, { forceSpatial: false });
    assert.deepEqual(a, b);
  });
});

test('P5 & P6: Out-of-range unlinked detection, return-trip hijacks, AutoFix optimality & idempotence', () => {
  // Bug #3A: Out-of-range single portal must NOT report OK
  const farPortal = [{ name: 'Lost', ox: 0, oy: 64, oz: 0, nx: 100, ny: 64, nz: 100 }];
  const resFar = core.debugPortals(farPortal, 'java');
  assert.equal(resFar.hasConflict, true);
  assert.equal(resFar.ok.length, 0);
  assert.ok(resFar.issues.some((it) => it.type === 'unlinked' && it.dir === 'ow2n'));
  assert.ok(resFar.issues.some((it) => it.type === 'return_unlinked' && it.dir === 'n2ow'));

  // Bug #9: Default preset Villager Hall return-trip hijack caught & fixed by AutoFix
  const defaults = [
    { name: 'Main Base', ox: 0, oy: 64, oz: 0, nx: 0, ny: 64, nz: 0 },
    { name: 'Villager Hall', ox: 120, oy: 64, oz: -80, nx: 4, ny: 64, nz: -2 },
    { name: 'End Stronghold', ox: 1440, oy: 32, oz: -960, nx: 180, ny: 32, nz: -120 },
  ];
  const resDef = core.debugPortals(defaults, 'java');
  assert.equal(resDef.hasConflict, true);
  assert.ok(resDef.issues.some((it) => it.type === 'return_hijack' && it.name === 'Villager Hall' && it.hijackerName === 'Main Base'));
  const fixedDef = core.autoFixPortals(defaults, 'java');
  assert.equal(core.debugPortals(fixedDef, 'java').hasConflict, false);

  // Duplicate Nether coordinates ALWAYS report conflict
  const dup = [
    { name: 'A', ox: 0, oy: 64, oz: 0, nx: 0, ny: 64, nz: 0 },
    { name: 'B', ox: 4, oy: 64, oz: 4, nx: 0, ny: 64, nz: 0 },
  ];
  assert.equal(core.debugPortals(dup, 'java').hasConflict, true);

  // Property: AutoFix optimality (zero forward dist, zero forward conflicts on distinct idealN) & idempotence
  forall({
    seed: 505,
    runs: 300,
    gen: (rng) => {
      const n = genInt(1, 20)(rng);
      const ed = genPick(['java', 'bedrock'])(rng);
      const portals = [];
      for (let i = 0; i < n; i++) {
        // Space portals by at least 24 OW blocks so all idealN and return trips are strictly separable
        const ox = i * 40 + genInt(0, 15)(rng) - 200;
        const oy = genInt(1, ed === 'bedrock' ? 120 : 255)(rng);
        const oz = (i % 5) * 40 + genInt(0, 15)(rng) - 100;
        portals.push({ name: `Base_${i}`, ox, oy, oz, nx: genInt(-50, 50)(rng), ny: genInt(1, 200)(rng), nz: genInt(-50, 50)(rng) });
      }
      return { portals, ed };
    },
  }, ({ portals, ed }) => {
    const fixed1 = core.autoFixPortals(portals, ed);
    const fixed2 = core.autoFixPortals(fixed1, ed);
    assert.deepEqual(fixed2, fixed1, 'autoFixPortals must be idempotent');

    const dbg = core.debugPortals(fixed1, ed);
    assert.equal(dbg.hasConflict, false, 'Well-separated auto-fixed portals must have zero conflicts both ways');
    for (const entry of dbg.entries) {
      assert.equal(entry.ownNDist, 0);
      assert.equal(entry.nBestIdx, entry.idx);
      assert.equal(entry.owBestIdx, entry.idx);
      assert.ok(entry.ownOwDist <= 7 * Math.SQRT2 + 1e-9);
    }
  });
});

test('P7: Ice Highway geometry, norm inequality, symmetry, material conservation & static table match', () => {
  // Verify exact agreement with original app.js (72.73 m/s Blue Ice, 40 m/s Packed Ice)
  const tableRows = [
    [800, 100, '1.4 sec', '2.5 sec', 50, 1],
    [1600, 200, '2.7 sec', '5.0 sec', 100, 2],
    [4000, 500, '6.9 sec', '12.5 sec', 250, 4],
    [8000, 1000, '13.7 sec', '25.0 sec', 500, 8],
    [24000, 3000, '41.2 sec', '1 min 15 sec', 1500, 24],
    [100000, 12500, '2 min 52 sec', '5 min 13 sec', 6250, 98],
  ];
  for (const [ow, nDist, blueTxt, packedTxt, ice, stacks] of tableRows) {
    const r = core.calcHighway(0, 0, ow, 0, 'alt');
    assert.equal(r.nManhattan, nDist);
    assert.equal(core.fmtTime(r.blueSec), blueTxt);
    assert.equal(core.fmtTime(r.packedSec), packedTxt);
    assert.equal(r.iceBlocks, ice);
    assert.equal(r.stacks, stacks);
  }

  forall({
    seed: 707,
    runs: 1500,
    gen: (rng) => ({
      x1: genInt(-30000000, 30000000)(rng),
      z1: genInt(-30000000, 30000000)(rng),
      x2: genInt(-30000000, 30000000)(rng),
      z2: genInt(-30000000, 30000000)(rng),
    }),
  }, ({ x1, z1, x2, z2 }) => {
    const alt = core.calcHighway(x1, z1, x2, z2, 'alt');
    const solid = core.calcHighway(x1, z1, x2, z2, 'solid');
    const rev = core.calcHighway(x2, z2, x1, z1, 'alt');

    // Symmetry
    assert.equal(alt.owEuclid, rev.owEuclid);
    assert.equal(alt.nManhattan, rev.nManhattan);
    assert.equal(alt.nEuclid, rev.nEuclid);
    assert.equal(alt.iceBlocks, rev.iceBlocks);
    assert.equal(alt.stacks, rev.stacks);
    assert.equal(alt.blueSec, rev.blueSec);
    assert.equal(alt.packedSec, rev.packedSec);
    assert.equal(alt.elytraSec, rev.elytraSec);

    // Norm bounds: nEuclid <= nManhattan <= sqrt(2) * nEuclid
    assert.ok(alt.nEuclid <= alt.nManhattan + 1e-9);
    assert.ok(alt.nManhattan <= Math.SQRT2 * alt.nEuclid + 1e-6);

    // Ice conservation & stack bounds
    assert.equal(solid.iceBlocks, alt.nManhattan);
    assert.equal(alt.iceBlocks, Math.ceil(alt.nManhattan / 2));
    assert.ok(alt.iceBlocks <= solid.iceBlocks);
    assert.ok(2 * alt.iceBlocks - solid.iceBlocks >= 0 && 2 * alt.iceBlocks - solid.iceBlocks <= 1);
    if (alt.iceBlocks === 0) {
      assert.equal(alt.stacks, 0);
      assert.equal(alt.shulkers, 0);
    } else {
      assert.ok(64 * (alt.stacks - 1) < alt.iceBlocks && alt.iceBlocks <= 64 * alt.stacks);
    }

    // Travel speed ordering: Blue Ice strictly faster than Packed Ice for non-zero distance
    if (alt.nManhattan > 0) assert.ok(alt.blueSec < alt.packedSec);
    else assert.equal(alt.blueSec, 0);

    // Zero-distance identity
    const zero = core.calcHighway(x1, z1, x1, z1, 'alt');
    assert.equal(zero.nManhattan, 0);
    assert.equal(zero.iceBlocks, 0);
    assert.equal(zero.stacks, 0);
    assert.equal(zero.blueSec, 0);
  });
});

test('P8: fmtTime canonical bounds, 60-sec rollover fix & locale safety', () => {
  // Explicit regression checks for Bug #2 counterexamples
  assert.equal(core.fmtTime(119.6), '2 min 0 sec');
  assert.equal(core.fmtTime(59.96), '1 min 0 sec');
  assert.equal(core.fmtTime(59.94), '59.9 sec');
  assert.equal(core.fmtTime(-5), '0.0 sec');
  assert.equal(core.fmtTime(NaN), '0.0 sec');
  assert.equal(core.fmtTime(Infinity), '0.0 sec');
  assert.equal(core.fmtTime(-0), '0.0 sec');

  const locales = Object.values(core.I18N);
  forall({
    seed: 808,
    runs: 2000,
    gen: (rng) => ({
      s: rng() < 0.25
        ? genPick([-100, -0.001, -0, 0, 59.949, 59.95, 59.99, 60, 119.5, 119.6, 179.9, 3599.6, NaN, Infinity, -Infinity])(rng)
        : rng() * 50000,
      loc: genPick(locales)(rng),
    }),
  }, ({ s, loc }) => {
    const out = core.fmtTime(s, loc);
    assert.ok(!out.includes('NaN') && !out.includes('Infinity') && !out.includes('-'), `Bad fmtTime(${s}): ${out}`);
    const nums = out.match(/\d+(?:\.\d+)?/g).map(Number);
    if (nums.length === 1) {
      assert.ok(nums[0] >= 0 && nums[0] <= 59.9 + 1e-9, `Seconds-only out of range for ${s}: ${out}`);
    } else {
      assert.equal(nums.length, 2);
      assert.ok(Number.isInteger(nums[0]) && nums[0] >= 1, `Minutes must be integer >= 1 for ${s}: ${out}`);
      assert.ok(Number.isInteger(nums[1]) && nums[1] >= 0 && nums[1] <= 59, `Seconds rollover bug for ${s}: ${out}`);
    }
  });
});

test('P9: XSS escaping, Unicode, zero -0 hygiene, URL query state & extreme finite safety', () => {
  // XSS escaping safety
  const payloads = [
    '<img src=x onerror=alert(1)>',
    '<script>alert("xss")</script>',
    `"'><svg/onload=alert(1)>`,
    'A & B < C > D',
    '日本語ネザー門 🟣',
    '',
    null,
    undefined,
  ];
  for (const p of payloads) {
    const esc = core.escapeHtml(p);
    assert.ok(!/[<>"']/.test(esc), `Unescaped HTML char in ${esc}`);
    assert.ok(!/&(?!amp;|lt;|gt;|quot;|#39;)/.test(esc), `Unescaped & in ${esc}`);
  }

  // Zero -0 hygiene across all numeric entrypoints
  for (const negZeroLike of [-0, '-0', -0.5, '-0.1', -0.9999]) {
    assert.ok(!Object.is(core.toInt(negZeroLike), -0));
    const c1 = core.convertCoords(negZeroLike, 64, negZeroLike, 'ow2n', 'java');
    const c2 = core.convertCoords(negZeroLike, 64, negZeroLike, 'n2ow', 'java');
    for (const v of [c1.inX, c1.inZ, c1.outX, c1.outZ, c2.inX, c2.inZ, c2.outX, c2.outZ]) {
      assert.ok(!Object.is(v, -0), 'Negative zero leaked!');
    }
  }

  // Bug #7 & #8: parseQueryState total safety + extreme values never produce Infinity/NaN
  for (const qs of ['', '?mode=invalid', '?mode=<script>', '?dir=evil&ed=xbox', '?x=1e308&y=-1e308&z=NaN', '?x=Infinity&y=abc']) {
    const st = core.parseQueryState(qs);
    assert.ok(['convert', 'debug', 'highway'].includes(st.mode));
    assert.ok(['ow2n', 'n2ow'].includes(st.dir));
    assert.ok(['java', 'bedrock'].includes(st.edition));
    for (const k of ['x', 'y', 'z']) {
      if (st[k] !== null) {
        assert.ok(Number.isInteger(st[k]) && Math.abs(st[k]) <= core.MAX_COORD && !Object.is(st[k], -0));
      }
    }
  }

  // Extreme non-finite inputs to convertCoords & calcHighway never produce NaN/Infinity
  for (const bad of [NaN, Infinity, -Infinity, 1e308, -1e308, '', 'abc', null, undefined, {}]) {
    const c = core.convertCoords(bad, bad, bad, 'n2ow', 'java');
    assert.ok(Number.isFinite(c.outX) && Number.isFinite(c.outY) && Number.isFinite(c.outZ));
    assert.ok(!c.tp.includes('Infinity') && !c.tp.includes('NaN'));
    const h = core.calcHighway(bad, bad, bad, bad, 'alt');
    assert.ok(Number.isFinite(h.nManhattan) && Number.isFinite(h.iceBlocks) && Number.isFinite(h.blueSec));
  }

  // fmtInt matches toLocaleString('en-US') across edge and random integers
  forall({
    seed: 909,
    runs: 1000,
    gen: (rng) => (rng() < 0.2
      ? genPick([-30000000, -1000000, -1005, -1000, -999, -1, 0, 1, 999, 1000, 1005, 1050, 100000, 30000000])(rng)
      : genInt(-30000000, 30000000)(rng)),
  }, (n) => {
    assert.equal(core.fmtInt(n), n.toLocaleString('en-US'));
  });
});

test('P10: Browser DOM execution (XSS-immune rendering, invalid ?mode guard, guide page) & all-19-HTML integrity', () => {
  // Minimal DOM stub to execute real browser bootstrap in app.js
  function createMockDom({ lang = 'en', search = '', includeCalc = true } = {}) {
    class MockClassList {
      constructor() { this.set = new Set(); }
      toggle(cls, force) { if (force === undefined) { if (this.set.has(cls)) this.set.delete(cls); else this.set.add(cls); } else if (force) this.set.add(cls); else this.set.delete(cls); }
      contains(cls) { return this.set.has(cls); }
    }
    class MockNode {
      constructor(tag, id = '') {
        this.tagName = tag.toUpperCase();
        this.id = id;
        this.dataset = {};
        this.attrs = {};
        this.style = { cssText: '' };
        this.className = '';
        this.classList = new MockClassList();
        this.children = [];
        this.listeners = {};
        this.value = '';
        this._text = '';
      }
      set textContent(v) { this._text = String(v); this.children = []; }
      get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text; }
      set innerHTML(_) { throw new Error('XSS VIOLATION: production DOM code must not assign innerHTML!'); }
      setAttribute(k, v) { this.attrs[k] = String(v); }
      getAttribute(k) { return this.attrs[k] ?? null; }
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); }
      appendChild(child) {
        if (child.tagName === '#FRAGMENT') this.children.push(...child.children);
        else this.children.push(child);
        return child;
      }
      replaceChildren(...nodes) { this.children = []; for (const n of nodes) this.appendChild(n); }
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
      dispatch(ev, payload) { for (const fn of this.listeners[ev] || []) fn(payload); }
      closest() { return null; }
    }

    const byId = new Map();
    const addEl = (id, tag = 'div', val = '') => {
      const n = new MockNode(tag, id);
      n.value = val;
      byId.set(id, n);
      return n;
    };
    if (includeCalc) {
      for (const id of [
        'panelConvert', 'panelDebug', 'panelHighway',
        'resKicker', 'resMain', 'resSub', 'convAlert',
        'statWindow', 'statExact', 'statTp', 'statDist', 'copyBtn', 'shareBtn', 'toast',
        'portalList', 'addPortalBtn', 'autoFixBtn', 'debugResults',
        'hwMain', 'hwSub', 'hwBlueTime', 'hwPackedTime', 'hwIceCount', 'hwElytraTime',
      ]) addEl(id);
      addEl('inX', 'input', '800'); addEl('inY', 'input', '64'); addEl('inZ', 'input', '-1200');
      addEl('hwX1', 'input', '0'); addEl('hwZ1', 'input', '0'); addEl('hwX2', 'input', '8000'); addEl('hwZ2', 'input', '0');
    }

    const docListeners = {};
    const document = {
      documentElement: { lang },
      getElementById: (id) => byId.get(id) || null,
      querySelectorAll: () => [],
      createElement: (tag) => new MockNode(tag),
      createDocumentFragment: () => new MockNode('#FRAGMENT'),
      createTextNode: (txt) => { const t = new MockNode('#TEXT'); t._text = String(txt); return t; },
      addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
    };
    const window = { gtag: () => {}, location: { href: `https://example.com/minecraft-nether-portal-calculator/${search}`, pathname: '/minecraft-nether-portal-calculator/', search } };
    return { window, document, byId, docListeners };
  }

  const appSource = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  // 10a. Invalid ?mode=invalid does NOT hide all 3 panels; falls back to convert
  const domInvalid = createMockDom({ lang: 'zh-CN', search: '?mode=invalid&x=-12&y=128&z=8&ed=bedrock' });
  vm.runInNewContext(appSource, { window: domInvalid.window, document: domInvalid.document, location: domInvalid.window.location, URL, URLSearchParams, setTimeout, navigator: {} });
  assert.equal(domInvalid.byId.get('panelConvert').classList.contains('hidden'), false, 'Fallback panelConvert must be visible');
  assert.equal(domInvalid.byId.get('panelDebug').classList.contains('hidden'), true);
  assert.equal(domInvalid.byId.get('resMain').textContent, 'X: -2   Y: 120   Z: 1');
  assert.match(domInvalid.byId.get('convAlert').className, /alert-danger/);

  // 10b. XSS injection via portal name in debug mode: zero innerHTML, textContent safely stores payload
  const domXss = createMockDom({ lang: 'en', search: '?mode=debug' });
  vm.runInNewContext(appSource, { window: domXss.window, document: domXss.document, location: domXss.window.location, URL, URLSearchParams, setTimeout, navigator: {} });
  const portalList = domXss.byId.get('portalList');
  const firstInput = portalList.children[0].children[0];
  firstInput.value = '<img src=x onerror=alert(1)>';
  portalList.dispatch('input', { target: firstInput });
  const debugOut = domXss.byId.get('debugResults');
  // Every rendered node must be div/strong/br/#TEXT — NEVER an injected <img> or <script> element!
  const walkTags = (node) => [node.tagName, ...node.children.flatMap(walkTags)];
  const tags = walkTags(debugOut);
  assert.ok(!tags.includes('IMG') && !tags.includes('SCRIPT'), `Injected tag found: ${tags}`);
  assert.ok(debugOut.textContent.includes('<img src=x onerror=alert(1)>'), 'Payload preserved as safe plain text');

  // 10c. Static guide page (no #panelConvert) boots GA4 cleanly without throwing
  const domGuide = createMockDom({ includeCalc: false });
  vm.runInNewContext(appSource, { window: domGuide.window, document: domGuide.document, location: domGuide.window.location, URL, URLSearchParams, setTimeout, navigator: {} });
  assert.equal(domGuide.window.__matrixGaBound, true);

  // 10d. Verify all 19 HTML files preserve SEO/i18n/ads/links and contain zero duplicated inline blocks
  const htmlFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) htmlFiles.push(full);
    }
  };
  walk(ROOT);
  assert.equal(htmlFiles.length, 19, 'All 19 SEO/i18n/verification HTML pages must be preserved');
  for (const file of htmlFiles) {
    const rel = path.relative(ROOT, file);
    if (rel.startsWith('google')) continue;
    const html = fs.readFileSync(file, 'utf8');
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    assert.ok(h1 && h1[1].trim().length > 5 && !/loading/i.test(h1[1]), `Static H1 missing or loading in ${rel}`);
    assert.ok(html.includes('G-F8TZXJ3XPX'), `GA4 gtag missing in ${rel}`);
    assert.ok(html.includes('bauval.org'), `Ad slot script missing in ${rel}`);
    assert.ok(!/<style data-matrix-css="1">/i.test(html), `Duplicated inline matrix CSS still present in ${rel}`);
    assert.ok(!/<script data-matrix-ga="1">\s*\(function/i.test(html), `Duplicated inline matrix GA still present in ${rel}`);
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(?:https?:|#|mailto:)/.test(ref)) continue;
      const target = path.resolve(path.dirname(file), ref.split(/[?#]/)[0]);
      assert.ok(fs.existsSync(target), `Broken relative asset link in ${rel}: ${ref}`);
    }
  }
});
