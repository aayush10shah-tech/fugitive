import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../fade.js';

// Canadian Conservation Institute, Table 3: years to a just noticeable fade, [low, medium, high] sensitivity.
const D = 1 / 365.25, W = 7 * D, M = 1 / 12;
const TABLE3 = { 50: [[300, 7000], [20, 700], [1.5, 20]], 150: [[100, 2000], [7, 200], [0.5, 7]], 500: [[30, 700], [2, 70], [1 / 7, 2]], 5000: [[3, 70], [2 * M, 7], [5 * D, 2 * M]], 30000: [[0.5, 10], [2 * W, 1], [1 * D, 2 * W]] };
test('times match all 30 published figures, within the rounding of that table', () => {
  let n = 0, worst = 1;
  for (const [lux, rows] of Object.entries(TABLE3)) ['low', 'medium', 'high'].forEach((g, i) => {
    const mine = [F.firstChange(g, +lux, false)[0], F.firstChange(g, +lux, true)[2]]; // soonest with UV, latest without
    mine.forEach((v, k) => { const r = Math.max(v / rows[i][k], rows[i][k] / v); worst = Math.max(worst, r); n++; assert.ok(r < 1.7, `${lux} lux ${g}: ${v} against ${rows[i][k]}`); });
  });
  assert.equal(n, 30); console.log('worst ratio', worst.toFixed(2));
});
const pens = { red: [230, 40, 50], blue: [30, 90, 200], pink: [240, 110, 170], yellow: [250, 215, 40], green: [30, 150, 80], purple: [120, 60, 160] };
test('the change at one dose is 1.7 by construction', () => {
  for (const c of Object.values(pens)) { const l = c.map(F.toLinear), r = F.rate(l), now = l.map((v) => F.unKs(F.ks(v) * Math.exp(-r))); assert.ok(Math.abs(F.deltaE(F.lab(l), F.lab(now)) - 1.7) < 0.01); }
});
test('not fitted: how much colour is left at 30 and 100 doses', () => {
  // The institute says "almost total" fading takes 30 doses at the least, and probably 100 for many colours.
  for (const [name, c] of Object.entries(pens)) {
    const l = c.map(F.toLinear), r = F.rate(l), white = F.lab([1, 1, 1]), full = F.deltaE(F.lab(l), white);
    const at = (x) => F.deltaE(F.lab(l.map((v) => F.unKs(F.ks(v) * Math.exp(-r * x)))), white) / full;
    console.log(name.padEnd(7), 'left at 30:', (100 * at(30)).toFixed(0) + '%', ' at 100:', (100 * at(100)).toFixed(0) + '%');
    assert.ok(at(100) < 0.35 && at(30) < 0.8);
  }
});
const image = (list) => { const p = new Uint8ClampedArray(4 * 400 * list.length); list.forEach((c, k) => { for (let i = 0; i < 400; i++) p.set([...c, 255], 4 * (400 * k + i)); }); return p; };
test('a picture that has not faded comes back unchanged', () => {
  const p = image([...Object.values(pens), [255, 255, 255], [12, 12, 14]]), cs = F.palette(p).map((x) => x.colour), m = F.unmix(p, cs);
  assert.deepEqual(F.fadePicture(p, m, cs, cs.map(() => 1), new Uint8ClampedArray(p.length)), p);
});
test('the palette finds each pen and leaves out the paper', () => {
  const p = image([pens.red, pens.blue, pens.yellow, [255, 255, 255], [255, 255, 255]]), cs = F.palette(p);
  assert.equal(cs.length, 3);
  for (const k of ['red', 'blue', 'yellow']) assert.ok(cs.some((c) => F.deltaE(F.lab(c.colour), F.lab(pens[k].map(F.toLinear))) < 1));
});
test('light and heavy strokes of one pen count as one colour', () => {
  const l = pens.blue.map(F.toLinear), thin = l.map((v) => F.toByte(F.unKs(0.5 * F.ks(v)))), cs = F.palette(image([pens.blue, pens.blue, thin, pens.yellow]));
  assert.equal(cs.length, 2);
});
test('when the pink goes, a violet made of pink and blue turns blue', () => {
  const a = pens.pink.map(F.toLinear), b = pens.blue.map(F.toLinear), mixed = a.map((v, j) => F.toByte(F.unKs(0.7 * F.ks(v) + 0.5 * F.ks(b[j])))), p = image([mixed]);
  const out = F.fadePicture(p, F.unmix(p, [a, b]), [a, b], [0, 1], new Uint8ClampedArray(p.length)), want = b.map((v) => F.toByte(F.unKs(0.5 * F.ks(v))));
  want.forEach((v, j) => assert.ok(Math.abs(out[j] - v) <= 4, `${[...out.slice(0, 3)]} against ${want}`));
});
test('UV glass always buys time, and colours that do not fade say so', () => {
  for (const g of ['high', 'medium', 'low']) assert.ok(F.firstChange(g, 500, true)[1] > F.firstChange(g, 500, false)[1]);
  assert.equal(F.firstChange('none', 30000, false), null); assert.equal(F.yearsInWords(null), 'never');
  assert.equal(F.yearsInWords(5 / 365.25), '5 days'); assert.equal(F.yearsInWords(0.17), '2 months'); assert.equal(F.yearsInWords(20), '20 years');
});
