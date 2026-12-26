'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PlateEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  const SCALE = 1000; // milli-units (grams for kg, 0.001 lb for lb)
  const KG_TO_LB = 2.20462262185;
  const MAX_TARGET = { kg: 1000, lb: 2200 };
  const MAX_BAR = { kg: 100, lb: 220 };
  const MAX_COLLAR = { kg: 25, lb: 55 };
  const MAX_PAIRS = 20;
  const MAX_PLATES_PER_SIDE = 16;

  // Colors inspired by IPF/IWF competition calibration plates, slightly muted for calm contrast.
  const DEFAULT_PLATES = {
    kg: [
      { w: 25, pairs: 6, enabled: true, color: '#b83a34', rim: '#8f2823', text: '#fffdf9', h: 1.00, t: 24 },
      { w: 20, pairs: 6, enabled: true, color: '#2b5b84', rim: '#1d4261', text: '#fffdf9', h: 1.00, t: 21 },
      { w: 15, pairs: 4, enabled: true, color: '#d09b1c', rim: '#9e730e', text: '#1d2226', h: 0.90, t: 19 },
      { w: 10, pairs: 4, enabled: true, color: '#2f6f4e', rim: '#205138', text: '#fffdf9', h: 0.78, t: 17 },
      { w: 5, pairs: 4, enabled: true, color: '#ebe9e1', rim: '#b5b1a5', text: '#252a2e', h: 0.62, t: 14 },
      { w: 2.5, pairs: 4, enabled: true, color: '#33393f', rim: '#1c2024', text: '#fffdf9', h: 0.50, t: 12 },
      { w: 1.25, pairs: 2, enabled: true, color: '#78828c', rim: '#565f68', text: '#fffdf9', h: 0.40, t: 10 },
      { w: 0.5, pairs: 2, enabled: false, color: '#b0b6bc', rim: '#80878e', text: '#1f2428', h: 0.34, t: 8 }
    ],
    lb: [
      { w: 55, pairs: 4, enabled: false, color: '#b83a34', rim: '#8f2823', text: '#fffdf9', h: 1.00, t: 24 },
      { w: 45, pairs: 6, enabled: true, color: '#2b5b84', rim: '#1d4261', text: '#fffdf9', h: 1.00, t: 22 },
      { w: 35, pairs: 4, enabled: true, color: '#d09b1c', rim: '#9e730e', text: '#1d2226', h: 0.89, t: 19 },
      { w: 25, pairs: 4, enabled: true, color: '#2f6f4e', rim: '#205138', text: '#fffdf9', h: 0.78, t: 17 },
      { w: 15, pairs: 4, enabled: false, color: '#3b4248', rim: '#23282c', text: '#fffdf9', h: 0.68, t: 15 },
      { w: 10, pairs: 4, enabled: true, color: '#ebe9e1', rim: '#b5b1a5', text: '#252a2e', h: 0.58, t: 13 },
      { w: 5, pairs: 4, enabled: true, color: '#33393f', rim: '#1c2024', text: '#fffdf9', h: 0.48, t: 11 },
      { w: 2.5, pairs: 2, enabled: true, color: '#78828c', rim: '#565f68', text: '#fffdf9', h: 0.39, t: 9 },
      { w: 1.25, pairs: 2, enabled: false, color: '#b0b6bc', rim: '#80878e', text: '#1f2428', h: 0.34, t: 8 }
    ]
  };

  const BAR_PRESETS = {
    kg: [
      { id: 'men', w: 20, key: 'barMen' },
      { id: 'women', w: 15, key: 'barWomen' },
      { id: 'tech', w: 10, key: 'barTech' },
      { id: 'ez', w: 7.5, key: 'barEz' }
    ],
    lb: [
      { id: 'men', w: 45, key: 'barMen' },
      { id: 'women', w: 35, key: 'barWomen' },
      { id: 'tech', w: 15, key: 'barTech' },
      { id: 'ez', w: 25, key: 'barEz' }
    ]
  };

  const COLLAR_PRESETS = {
    kg: [0, 2.5], // per collar (0 or 2.5 kg each = 5 kg pair IPF competition collar)
    lb: [0, 2.5, 5] // per collar (0, 5 lb pair, 10 lb pair)
  };

  const QUICK_STEPS = {
    kg: [2.5, 5, 10, 20],
    lb: [5, 10, 25, 45]
  };

  const toMilli = w => Math.round(Number(w) * SCALE);
  const fromMilli = m => m / SCALE;

  function formatWeight(w) {
    const n = Number(w);
    if (!Number.isFinite(n)) return '0';
    const rounded = Math.round(n * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/(\.\d*?[1-9])0+$/, '$1');
  }

  function convertWeight(w, fromUnit, toUnit) {
    const n = Number(w);
    if (!Number.isFinite(n) || fromUnit === toUnit) return n;
    const raw = fromUnit === 'kg' ? n * KG_TO_LB : n / KG_TO_LB;
    return Math.round(raw * 10) / 10;
  }

  function clonePlates(unit) {
    return DEFAULT_PLATES[unit].map(p => ({ ...p }));
  }

  function createDefaultState() {
    return {
      schemaVersion: 1,
      unit: 'kg',
      target: 100,
      barId: 'men',
      barWeight: 20,
      collarEach: 0,
      step: 2.5,
      tab: 'warmup',
      plates: {
        kg: clonePlates('kg'),
        lb: clonePlates('lb')
      },
      reverseStack: [] // array of plate weights (per side)
    };
  }

  function getActivePlates(inventory) {
    return (Array.isArray(inventory) ? inventory : [])
      .filter(p => p && p.enabled && Number(p.w) > 0 && Number.isInteger(p.pairs) && p.pairs > 0)
      .map(p => ({ ...p, m: toMilli(p.w) }))
      .sort((a, b) => b.m - a.m);
  }

  function countPlates(combo) {
    let total = 0;
    for (const c of combo) total += c.count;
    return total;
  }

  function comboMilli(combo) {
    let total = 0;
    for (const c of combo) total += c.m * c.count;
    return total;
  }

  function greedySolve(sideMilli, active) {
    let rem = sideMilli;
    const combo = [];
    for (const p of active) {
      if (rem <= 0) break;
      const take = Math.min(p.pairs, Math.floor(rem / p.m));
      if (take > 0) {
        combo.push({ w: p.w, m: p.m, count: take, color: p.color, rim: p.rim, text: p.text, h: p.h, t: p.t });
        rem -= take * p.m;
      }
    }
    return { combo, rem };
  }

  // Bounded DP/DFS fallback when greedy leaves a remainder due to finite inventory or disabled plate sizes.
  function boundedSolve(sideMilli, active) {
    const greedy = greedySolve(sideMilli, active);
    if (greedy.rem === 0) return { combo: greedy.combo, loadedSideMilli: sideMilli, exact: true };

    // Use GCD scaling so DP table stays compact.
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    let g = sideMilli;
    for (const p of active) g = gcd(g, p.m);
    if (g <= 0) return { combo: greedy.combo, loadedSideMilli: sideMilli - greedy.rem, exact: false };

    const target = Math.floor(sideMilli / g);
    const maxFeasible = active.reduce((s, p) => s + Math.floor(p.m / g) * p.pairs, 0);
    if (target > 4000 || maxFeasible === 0) {
      return { combo: greedy.combo, loadedSideMilli: sideMilli - greedy.rem, exact: false };
    }

    // Track minimum number of plates for each reachable sum up to target (and slightly above for nearest-above).
    const limit = Math.min(maxFeasible, target + Math.max(...active.map(p => Math.floor(p.m / g))));
    const INF = 1e9;
    const dp = new Int32Array(limit + 1);
    dp.fill(INF);
    dp[0] = 0;
    const choice = new Array(limit + 1).fill(null);

    // Binary-split bounded knapsack for speed and exact optimality (minimum plate count).
    for (let i = 0; i < active.length; i++) {
      const p = active[i];
      const w = Math.floor(p.m / g);
      if (w <= 0) continue;
      let remPairs = p.pairs;
      for (let k = 1; remPairs > 0; k <<= 1) {
        const bundle = Math.min(k, remPairs);
        remPairs -= bundle;
        const bw = w * bundle;
        for (let s = limit; s >= bw; s--) {
          const cand = dp[s - bw] + bundle;
          if (cand < dp[s]) {
            dp[s] = cand;
            choice[s] = { prev: s - bw, idx: i, qty: bundle };
          }
        }
      }
    }

    function reconstruct(sumIdx) {
      const counts = new Map();
      let cur = sumIdx;
      while (cur > 0 && choice[cur]) {
        const step = choice[cur];
        counts.set(step.idx, (counts.get(step.idx) || 0) + step.qty);
        cur = step.prev;
      }
      const combo = [];
      for (let i = 0; i < active.length; i++) {
        const cnt = counts.get(i);
        if (cnt > 0) {
          const p = active[i];
          combo.push({ w: p.w, m: p.m, count: cnt, color: p.color, rim: p.rim, text: p.text, h: p.h, t: p.t });
        }
      }
      return combo;
    }

    if (target <= limit && dp[target] < INF) {
      return { combo: reconstruct(target), loadedSideMilli: sideMilli, exact: true };
    }

    let bestBelow = 0;
    for (let s = Math.min(target, limit); s >= 0; s--) {
      if (dp[s] < INF) { bestBelow = s; break; }
    }
    let bestAbove = null;
    for (let s = target + 1; s <= limit; s++) {
      if (dp[s] < INF) { bestAbove = s; break; }
    }

    const belowCombo = reconstruct(bestBelow);
    return {
      combo: belowCombo,
      loadedSideMilli: bestBelow * g,
      exact: false,
      nearestAboveSideMilli: bestAbove !== null ? bestAbove * g : null
    };
  }

  function calculateLoad(targetWeight, barWeight, collarEach, inventory) {
    const safeTarget = Math.max(0, Number(targetWeight) || 0);
    const safeBar = Math.max(0, Number(barWeight) || 0);
    const safeCollar = Math.max(0, Number(collarEach) || 0);

    const targetMilli = toMilli(safeTarget);
    const barMilli = toMilli(safeBar);
    const collarPairMilli = toMilli(safeCollar) * 2;
    const minMilli = barMilli + collarPairMilli;

    const active = getActivePlates(inventory);
    const plateTotalMaxMilli = active.reduce((s, p) => s + p.m * p.pairs * 2, 0);
    const maxMilli = minMilli + plateTotalMaxMilli;

    if (targetMilli <= minMilli) {
      return {
        exact: targetMilli === minMilli,
        belowMin: targetMilli < minMilli,
        aboveMax: false,
        target: fromMilli(targetMilli),
        actual: fromMilli(minMilli),
        delta: fromMilli(minMilli - targetMilli),
        bar: fromMilli(barMilli),
        collarPair: fromMilli(collarPairMilli),
        perSideWeight: 0,
        plates: [],
        plateCountPerSide: 0,
        overSleeve: false,
        nearestBelow: null,
        nearestAbove: targetMilli < minMilli ? fromMilli(minMilli) : null,
        minLoadable: fromMilli(minMilli),
        maxLoadable: fromMilli(maxMilli)
      };
    }

    const desiredSideMilli = Math.round((targetMilli - minMilli) / 2);
    // Notice: if (targetMilli - minMilli) is odd in milli-units, still solve closest integer side.
    const rawResult = boundedSolve(desiredSideMilli, active);
    const actualMilli = minMilli + rawResult.loadedSideMilli * 2;
    const exact = actualMilli === targetMilli && rawResult.exact;
    const plateCountPerSide = countPlates(rawResult.combo);

    let nearestAbove = null;
    if (!exact && typeof rawResult.nearestAboveSideMilli === 'number') {
      nearestAbove = fromMilli(minMilli + rawResult.nearestAboveSideMilli * 2);
    }

    return {
      exact,
      belowMin: false,
      aboveMax: targetMilli > maxMilli,
      target: fromMilli(targetMilli),
      actual: fromMilli(actualMilli),
      delta: fromMilli(actualMilli - targetMilli),
      bar: fromMilli(barMilli),
      collarPair: fromMilli(collarPairMilli),
      perSideWeight: fromMilli(rawResult.loadedSideMilli),
      plates: rawResult.combo,
      plateCountPerSide,
      overSleeve: plateCountPerSide > MAX_PLATES_PER_SIDE,
      nearestBelow: !exact ? fromMilli(actualMilli) : null,
      nearestAbove,
      minLoadable: fromMilli(minMilli),
      maxLoadable: fromMilli(maxMilli)
    };
  }

  function smallestIncrement(inventory, unit) {
    const active = getActivePlates(inventory);
    if (!active.length) return unit === 'kg' ? 2.5 : 5;
    return fromMilli(active[active.length - 1].m * 2);
  }

  function generateWarmups(workingWeight, barWeight, collarEach, inventory, unit) {
    const work = Math.max(0, Number(workingWeight) || 0);
    const minLoad = (Number(barWeight) || 0) + (Number(collarEach) || 0) * 2;
    const inc = smallestIncrement(inventory, unit);
    const roundToInc = val => {
      if (inc <= 0) return minLoad;
      const steps = Math.round((val - minLoad) / inc);
      return Math.max(minLoad, minLoad + steps * inc);
    };

    const workLoad = calculateLoad(work, barWeight, collarEach, inventory);
    if (work <= minLoad + 0.001) {
      return [{ label: '100%', pct: 100, reps: 'Work', weight: workLoad.actual, load: workLoad, isWork: true }];
    }

    const span = work - minLoad;
    const template = (unit === 'kg' ? span >= 60 : span >= 135)
      ? [
          { pct: 0, reps: '× 10', isBar: true },
          { pct: 0.45, reps: '× 5' },
          { pct: 0.65, reps: '× 3' },
          { pct: 0.80, reps: '× 2' },
          { pct: 0.90, reps: '× 1' },
          { pct: 1, reps: 'Work', isWork: true }
        ]
      : [
          { pct: 0, reps: '× 10', isBar: true },
          { pct: 0.50, reps: '× 5' },
          { pct: 0.72, reps: '× 3' },
          { pct: 0.86, reps: '× 2' },
          { pct: 1, reps: 'Work', isWork: true }
        ];

    const seen = new Set();
    const rows = [];
    for (const step of template) {
      let targetW;
      if (step.isBar) targetW = minLoad;
      else if (step.isWork) targetW = work;
      else targetW = roundToInc(work * step.pct);

      const load = calculateLoad(targetW, barWeight, collarEach, inventory);
      const key = toMilli(load.actual);
      if (seen.has(key) && !step.isWork) continue;
      if (step.isWork) {
        // Ensure working set always stays at the end cleanly.
        const existingIdx = rows.findIndex(r => toMilli(r.weight) === key);
        if (existingIdx !== -1) rows.splice(existingIdx, 1);
      }
      seen.add(key);
      const actualPct = work > 0 ? Math.round((load.actual / work) * 100) : 100;
      rows.push({
        label: step.isBar ? 'Bar' : actualPct + '%',
        pct: actualPct,
        reps: step.reps,
        weight: load.actual,
        load,
        isBar: Boolean(step.isBar),
        isWork: Boolean(step.isWork)
      });
    }
    rows.sort((a, b) => a.weight - b.weight);
    return rows;
  }

  function reverseSummary(stackWeights, barWeight, collarEach, inventory) {
    const map = new Map();
    for (const p of inventory || []) map.set(toMilli(p.w), p);
    let sideMilli = 0;
    const expanded = [];
    const grouped = new Map();
    for (const w of stackWeights || []) {
      const m = toMilli(w);
      if (m <= 0) continue;
      sideMilli += m;
      const spec = map.get(m) || { w, color: '#6b727a', rim: '#4b5158', text: '#fffdf9', h: 0.65, t: 14 };
      expanded.push({ w: fromMilli(m), m, count: 1, color: spec.color, rim: spec.rim, text: spec.text, h: spec.h, t: spec.t });
      grouped.set(m, (grouped.get(m) || 0) + 1);
    }
    const barMilli = toMilli(Math.max(0, Number(barWeight) || 0));
    const collarPairMilli = toMilli(Math.max(0, Number(collarEach) || 0)) * 2;
    const actualMilli = barMilli + collarPairMilli + sideMilli * 2;
    const plates = [...grouped.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([m, count]) => {
        const spec = map.get(m) || { w: fromMilli(m), color: '#6b727a', rim: '#4b5158', text: '#fffdf9', h: 0.65, t: 14 };
        return { w: fromMilli(m), m, count, color: spec.color, rim: spec.rim, text: spec.text, h: spec.h, t: spec.t };
      });
    return {
      bar: fromMilli(barMilli),
      collarPair: fromMilli(collarPairMilli),
      perSideWeight: fromMilli(sideMilli),
      actual: fromMilli(actualMilli),
      plates,
      ordered: expanded
    };
  }

  function encodeHash(state) {
    const params = new URLSearchParams();
    params.set('u', state.unit);
    params.set('w', formatWeight(state.target));
    params.set('b', formatWeight(state.barWeight));
    if (state.collarEach > 0) params.set('c', formatWeight(state.collarEach));
    return '#' + params.toString();
  }

  function parseHash(hashStr) {
    if (typeof hashStr !== 'string' || hashStr.length < 2) return null;
    const clean = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
    if (!clean || !clean.includes('=')) return null;
    const params = new URLSearchParams(clean);
    const out = {};
    const u = params.get('u');
    if (u === 'kg' || u === 'lb') out.unit = u;
    const unitForBounds = out.unit || 'kg';
    const w = Number(params.get('w'));
    if (params.has('w') && Number.isFinite(w) && w >= 0 && w <= MAX_TARGET[unitForBounds]) {
      out.target = Math.round(w * 100) / 100;
    }
    const b = Number(params.get('b'));
    if (params.has('b') && Number.isFinite(b) && b >= 0 && b <= MAX_BAR[unitForBounds]) {
      out.barWeight = Math.round(b * 100) / 100;
      const preset = BAR_PRESETS[unitForBounds].find(p => Math.abs(p.w - out.barWeight) < 0.001);
      out.barId = preset ? preset.id : 'custom';
    }
    const c = Number(params.get('c'));
    if (params.has('c') && Number.isFinite(c) && c >= 0 && c <= MAX_COLLAR[unitForBounds]) {
      out.collarEach = Math.round(c * 100) / 100;
    }
    return Object.keys(out).length ? out : null;
  }

  function sanitizeInventory(rawList, unit) {
    const defaults = clonePlates(unit);
    if (!Array.isArray(rawList) || !rawList.length) return defaults;
    const clean = [];
    const seen = new Set();
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const w = Number(item.w);
      if (!Number.isFinite(w) || w <= 0 || w > MAX_BAR[unit] * 2) continue;
      const m = toMilli(w);
      if (seen.has(m)) continue;
      seen.add(m);
      const def = defaults.find(d => toMilli(d.w) === m);
      const pairs = Number.isInteger(item.pairs) ? Math.max(0, Math.min(MAX_PAIRS, item.pairs)) : (def ? def.pairs : 2);
      const color = typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : (def ? def.color : '#68737c');
      const rim = typeof item.rim === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.rim) ? item.rim : (def ? def.rim : '#475058');
      const text = typeof item.text === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.text) ? item.text : (def ? def.text : '#fffdf9');
      const h = Number.isFinite(item.h) ? Math.max(0.32, Math.min(1, item.h)) : (def ? def.h : 0.56);
      const t = Number.isFinite(item.t) ? Math.max(8, Math.min(26, item.t)) : (def ? def.t : 13);
      clean.push({
        w: fromMilli(m),
        pairs,
        enabled: typeof item.enabled === 'boolean' ? item.enabled : (def ? def.enabled : true),
        color, rim, text, h, t
      });
    }
    clean.sort((a, b) => b.w - a.w);
    return clean.length ? clean : defaults;
  }

  function sanitizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    const unit = raw.unit === 'lb' ? 'lb' : 'kg';
    base.unit = unit;
    if (Number.isFinite(raw.target) && raw.target >= 0 && raw.target <= MAX_TARGET[unit]) {
      base.target = Math.round(raw.target * 100) / 100;
    } else {
      base.target = unit === 'kg' ? 100 : 225;
    }
    if (raw.plates && typeof raw.plates === 'object') {
      base.plates.kg = sanitizeInventory(raw.plates.kg, 'kg');
      base.plates.lb = sanitizeInventory(raw.plates.lb, 'lb');
    }
    if (Number.isFinite(raw.barWeight) && raw.barWeight >= 0 && raw.barWeight <= MAX_BAR[unit]) {
      base.barWeight = Math.round(raw.barWeight * 100) / 100;
    } else {
      base.barWeight = unit === 'kg' ? 20 : 45;
    }
    const preset = BAR_PRESETS[unit].find(p => Math.abs(p.w - base.barWeight) < 0.001);
    base.barId = preset ? preset.id : 'custom';
    if (Number.isFinite(raw.collarEach) && raw.collarEach >= 0 && raw.collarEach <= MAX_COLLAR[unit]) {
      base.collarEach = Math.round(raw.collarEach * 100) / 100;
    }
    if (Number.isFinite(raw.step) && raw.step > 0 && raw.step <= 50) {
      base.step = raw.step;
    } else {
      base.step = unit === 'kg' ? 2.5 : 5;
    }
    if (['warmup', 'reverse', 'inventory'].includes(raw.tab)) base.tab = raw.tab;
    if (Array.isArray(raw.reverseStack)) {
      base.reverseStack = raw.reverseStack
        .map(Number)
        .filter(n => Number.isFinite(n) && n > 0 && n <= MAX_BAR[unit] * 2)
        .slice(0, MAX_PLATES_PER_SIDE * 2);
    }
    return base;
  }

  return {
    SCALE,
    KG_TO_LB,
    MAX_TARGET,
    MAX_BAR,
    MAX_COLLAR,
    MAX_PAIRS,
    MAX_PLATES_PER_SIDE,
    DEFAULT_PLATES,
    BAR_PRESETS,
    COLLAR_PRESETS,
    QUICK_STEPS,
    toMilli,
    fromMilli,
    formatWeight,
    convertWeight,
    clonePlates,
    createDefaultState,
    calculateLoad,
    smallestIncrement,
    generateWarmups,
    reverseSummary,
    encodeHash,
    parseHash,
    sanitizeInventory,
    sanitizeState
  };
});
