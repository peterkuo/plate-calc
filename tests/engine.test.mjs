import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Engine = createRequire(import.meta.url)('../engine.js');

test('default 100 kg on 20 kg bar loads 25 + 15 kg per side exactly', () => {
  const res = Engine.calculateLoad(100, 20, 0, Engine.clonePlates('kg'));
  assert.equal(res.exact, true);
  assert.equal(res.actual, 100);
  assert.equal(res.perSideWeight, 40);
  assert.deepEqual(res.plates.map(p => [p.w, p.count]), [[25, 1], [15, 1]]);
});

test('fractional kg and lb loads avoid floating-point drift', () => {
  const kg = Engine.calculateLoad(102.5, 20, 0, Engine.clonePlates('kg'));
  assert.equal(kg.exact, true);
  assert.equal(kg.perSideWeight, 41.25);
  assert.deepEqual(kg.plates.map(p => [p.w, p.count]), [[25, 1], [15, 1], [1.25, 1]]);

  const lb = Engine.calculateLoad(315, 45, 0, Engine.clonePlates('lb'));
  assert.equal(lb.exact, true);
  assert.equal(lb.perSideWeight, 135);
  assert.deepEqual(lb.plates.map(p => [p.w, p.count]), [[45, 3]]);
});

test('collars subtract from target properly', () => {
  const res = Engine.calculateLoad(145, 20, 2.5, Engine.clonePlates('kg'));
  assert.equal(res.exact, true);
  assert.equal(res.collarPair, 5);
  assert.equal(res.perSideWeight, 60);
  assert.deepEqual(res.plates.map(p => [p.w, p.count]), [[25, 2], [10, 1]]);
});

test('DP fallback solves exact combination when greedy fails under custom inventory', () => {
  // Per side needed: 30 kg. Greedy picks 25 and gets stuck (no 5 kg); DP finds 20 + 10!
  const inv = [
    { w: 25, pairs: 2, enabled: true, color: '#b83a34', rim: '#8f2823', text: '#fff', h: 1, t: 24 },
    { w: 20, pairs: 2, enabled: true, color: '#2b5b84', rim: '#1d4261', text: '#fff', h: 1, t: 21 },
    { w: 10, pairs: 2, enabled: true, color: '#2f6f4e', rim: '#205138', text: '#fff', h: 0.78, t: 17 }
  ];
  const res = Engine.calculateLoad(80, 20, 0, inv);
  assert.equal(res.exact, true);
  assert.equal(res.actual, 80);
  assert.deepEqual(res.plates.map(p => [p.w, p.count]), [[20, 1], [10, 1]]);
});

test('below-bar and non-exact inventory report nearest loadable safely', () => {
  const below = Engine.calculateLoad(10, 20, 0, Engine.clonePlates('kg'));
  assert.equal(below.belowMin, true);
  assert.equal(below.actual, 20);
  assert.equal(below.plates.length, 0);

  const nonExact = Engine.calculateLoad(101, 20, 0, Engine.clonePlates('kg'));
  assert.equal(nonExact.exact, false);
  assert.equal(nonExact.actual, 100);
  assert.equal(nonExact.delta, -1);
  assert.equal(nonExact.nearestAbove, 102.5);
});

test('unit conversion, warm-up ramp, and reverse calc work consistently', () => {
  assert.equal(Engine.convertWeight(100, 'kg', 'lb'), 220.5);
  assert.equal(Engine.convertWeight(225, 'lb', 'kg'), 102.1);

  const ramp = Engine.generateWarmups(140, 20, 0, Engine.clonePlates('kg'), 'kg');
  assert.ok(ramp.length >= 4);
  assert.equal(ramp[0].weight, 20);
  assert.equal(ramp.at(-1).weight, 140);
  assert.ok(ramp.every(r => r.load.exact));

  const rev = Engine.reverseSummary([20, 10, 2.5], 20, 2.5, Engine.clonePlates('kg'));
  assert.equal(rev.perSideWeight, 32.5);
  assert.equal(rev.actual, 90);
});

test('hash codec and state sanitizer reject invalid or malicious values', () => {
  const hash = Engine.encodeHash({ unit: 'lb', target: 225, barWeight: 45, collarEach: 2.5 });
  assert.deepEqual(Engine.parseHash(hash), { unit: 'lb', target: 225, barWeight: 45, barId: 'men', collarEach: 2.5 });
  assert.equal(Engine.parseHash('#u=stone&w=-999&b=NaN'), null);

  const healed = Engine.sanitizeState({ unit: 'kg', target: -50, barWeight: 999, plates: { kg: 'corrupt' }, reverseStack: ['x', 20] });
  assert.equal(healed.unit, 'kg');
  assert.equal(healed.target, 100);
  assert.equal(healed.barWeight, 20);
  assert.ok(healed.plates.kg.length >= 6);
  assert.deepEqual(healed.reverseStack, [20]);
});
