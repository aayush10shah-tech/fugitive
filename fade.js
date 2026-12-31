// The fading model. No page code here, so the tests can run it in Node.
//
// Light doses: Canadian Conservation Institute, "Light, ultraviolet and infrared", Table 4.
// Dose in million lux-hours (Mlx h) for a just noticeable fade of ISO Blue Wool 1 to 8.
export const DOSE = {
  uv: [0.22, 0.6, 1.5, 3.5, 8, 20, 50, 120],
  noUv: [0.3, 1, 3, 10, 30, 100, 300, 1000],
};
// "Just noticeable" is step 4 of the ISO 105-A02 grey scale: a CIELAB difference of 1.7.
export const JUST_NOTICEABLE = 1.7;
export const HOURS_PER_YEAR = 3000; // the institute's figure: about 8 hours a day

// Which materials belong to which group: the same page, Table 3. Numbers are Blue Wool ratings.
export const GROUPS = {
  high: { wool: [1, 3], label: 'Fades fast' },
  medium: { wool: [4, 6], label: 'Fades slowly' },
  low: { wool: [7, 8], label: 'Fades very slowly' },
  none: { wool: null, label: 'Does not fade in light' },
};
export const MATERIALS = [
  { id: 'felt', name: 'Felt-tip pen', group: 'high' },
  { id: 'ball', name: 'Red or blue ballpoint', group: 'high' },
  { id: 'lake', name: 'Red lake (carmine, cochineal)', group: 'high' },
  { id: 'plant', name: 'Plant dye', group: 'high' },
  { id: 'cheap', name: 'Cheap ink or dye', group: 'high' },
  { id: 'photo', name: 'Colour photo print', group: 'high' },
  { id: 'madder', name: 'Alizarin or madder', group: 'medium' },
  { id: 'chrome', name: 'Cibachrome print', group: 'medium' },
  { id: 'astm1', name: 'Artist paint rated ASTM I', group: 'low' },
  { id: 'indigo', name: 'Indigo on wool', group: 'low' },
  { id: 'mineral', name: 'Mineral pigment', group: 'none' },
  { id: 'carbon', name: 'Carbon black ink', group: 'none' },
];
export const PLACES = [
  { id: 'museum', name: 'Dim museum room', lux: 50 },
  { id: 'gallery', name: 'Brighter gallery', lux: 150 },
  { id: 'office', name: 'Office', lux: 500 },
  { id: 'window', name: 'By a window', lux: 5000 },
  { id: 'daylight', name: 'Full daylight', lux: 30000 },
];

const dosesFor = (group, uvGlass) => {
  const wool = GROUPS[group].wool; if (!wool) return null;
  const t = uvGlass ? DOSE.noUv : DOSE.uv; return [t[wool[0] - 1], t[wool[1] - 1]];
};
/** Years until a change can first be noticed: [soonest, middle, latest], or null if it does not fade. */
export function firstChange(group, lux, uvGlass, hours = HOURS_PER_YEAR) {
  const d = dosesFor(group, uvGlass); if (!d) return null;
  const perYear = lux * hours / 1e6;
  return [d[0] / perYear, Math.sqrt(d[0] * d[1]) / perYear, d[1] / perYear];
}

// ---- colour ----
export const toLinear = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
export const toByte = (l) => Math.round(255 * Math.min(1, Math.max(0, l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)));
const f = (t) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
export function lab([r, g, b]) { // linear sRGB to CIELAB, D65
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = f(0.2126729 * r + 0.7151522 * g + 0.0721750 * b), z = f((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// Kubelka-Munk, one constant: the usual model for dyed paper and cloth. The amount of
// colourant is proportional to K/S, so fading a dye means shrinking its K/S.
const FLOOR = 0.012;
export const ks = (R) => { R = Math.max(FLOOR, Math.min(1, R)); return (1 - R) ** 2 / (2 * R); };
export const unKs = (k) => 1 + k - Math.sqrt(k * k + 2 * k);

/** How fast a colour goes: the share left after x "just noticeable" doses is exp(-rate * x).
 *  The rate is set so that the change at x = 1 is exactly 1.7. Nothing else is fitted. */
export function rate(colour) {
  const k = colour.map(ks), start = lab(colour);
  const change = (left) => deltaE(start, lab(k.map((v) => unKs(v * left))));
  if (change(0) <= JUST_NOTICEABLE) return 3; // too pale to change more than that
  let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; change(m) > JUST_NOTICEABLE ? lo = m : hi = m; }
  return -Math.log(hi);
}
export const left = (r, years, middle) => middle === null ? 1 : Math.exp(-r * years / middle);

// ---- pictures ----
/** Finds up to `max` main colours (linear RGB) in RGBA bytes, ignoring bare paper. */
export function palette(px, max = 7) {
  // Light and heavy strokes of one ink share a direction in K/S, so they count as one colour.
  const alike = (p, q) => { const a = p.map(ks), b = q.map(ks), d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return d / Math.hypot(...a) / Math.hypot(...b) > 0.985; };
  const n = px.length / 4, step = Math.max(1, Math.floor(n / 9000)), pts = [], white = lab([1, 1, 1]);
  for (let i = 0; i < n; i += step) { const c = [0, 1, 2].map((j) => toLinear(px[4 * i + j])); pts.push({ c, l: lab(c) }); }
  let mid = [pts[0].l]; // start from points far apart, so small bright areas are found too
  while (mid.length < 14) { let best = null, far = -1; for (const p of pts) { const d = Math.min(...mid.map((m) => deltaE(m, p.l))); if (d > far) { far = d; best = p; } } if (far < 12) break; mid.push(best.l); }
  let groups = [];
  for (let it = 0; it < 12; it++) {
    groups = mid.map(() => ({ n: 0, c: [0, 0, 0], l: [0, 0, 0] }));
    for (const p of pts) { let b = 0, bd = 1e9; mid.forEach((m, i) => { const d = deltaE(m, p.l); if (d < bd) { bd = d; b = i; } }); const g = groups[b]; g.n++; for (let j = 0; j < 3; j++) { g.c[j] += p.c[j]; g.l[j] += p.l[j]; } }
    mid = groups.map((g, i) => g.n ? g.l.map((v) => v / g.n) : mid[i]);
  }
  const out = [];
  groups.map((g, i) => ({ n: g.n / pts.length, l: mid[i], c: g.c.map((v) => v / Math.max(1, g.n)) })).filter((g) => g.n > 0.004 && deltaE(g.l, white) > 11).sort((a, b) => b.n - a.n)
    .forEach((g) => { if (out.length < max && out.every((o) => deltaE(o.l, g.l) > 15 && !alike(o.c, g.c))) out.push(g); });
  return out.map((g) => ({ colour: g.c, area: g.n }));
}

/** Splits every pixel between the one or two colours that explain it best.
 *  Returns, per pixel, two colour numbers and their amounts. */
export function unmix(px, colours) {
  const n = px.length / 4, A = colours.map((c) => c.map(ks)), idx = new Uint8Array(2 * n), amt = new Float32Array(2 * n), lut = Float32Array.from({ length: 256 }, (_, i) => ks(toLinear(i)));
  if (!A.length) return { idx, amt };
  const w = new Float64Array(3);
  for (let i = 0; i < n; i++) {
    const v = [lut[px[4 * i]], lut[px[4 * i + 1]], lut[px[4 * i + 2]]];
    for (let j = 0; j < 3; j++) w[j] = 1 / (v[j] + 0.05) ** 2; // compare in proportion, so dark areas do not decide everything
    let best = Infinity, bi = 0, bj = 0, bx = 0, by = 0;
    const dot = (p, q) => w[0] * p[0] * q[0] + w[1] * p[1] * q[1] + w[2] * p[2] * q[2];
    const vv = dot(v, v), av = A.map((a) => dot(a, v)), aa = A.map((a) => dot(a, a));
    for (let a = 0; a < A.length; a++) {
      const x = av[a] / aa[a], e = vv - x * av[a]; if (e + 0.02 < best) { best = e + 0.0; bi = a; bj = a; bx = x; by = 0; }
      for (let b = a + 1; b < A.length; b++) {
        const ab = dot(A[a], A[b]), det = aa[a] * aa[b] - ab * ab; if (det < 1e-9) continue;
        const p = (av[a] * aa[b] - av[b] * ab) / det, q = (av[b] * aa[a] - av[a] * ab) / det; if (p <= 0 || q <= 0) continue;
        const e2 = vv - p * av[a] - q * av[b] + 0.02; if (e2 < best) { best = e2; bi = a; bj = b; bx = p; by = q; }
      }
    }
    idx[2 * i] = bi; idx[2 * i + 1] = bj; amt[2 * i] = bx; amt[2 * i + 1] = by;
  }
  return { idx, amt };
}

const TABLE = (() => { // K/S to sRGB byte, by table, because this runs for every pixel of every frame
  const N = 8192, t = new Uint8ClampedArray(N + 1); for (let i = 0; i <= N; i++) { const s = i / N; t[i] = toByte(unKs(s / (1 - s + 1e-9))); } return { N, t };
})();
const byteFor = (k) => TABLE.t[Math.round(TABLE.N * k / (1 + k))];

/** Writes the faded picture into `out`. `share[i]` is how much of colour i is left.
 *  With nothing faded, the picture comes back unchanged. */
export function fadePicture(px, mix, colours, share, out) {
  const A = colours.map((c) => c.map(ks)), n = px.length / 4, lut = Float32Array.from({ length: 256 }, (_, i) => ks(toLinear(i)));
  for (let i = 0; i < n; i++) {
    const o = 4 * i, a = mix.idx[2 * i], b = mix.idx[2 * i + 1], x = mix.amt[2 * i], y = mix.amt[2 * i + 1];
    out[o + 3] = 255;
    if (!A.length || (share[a] === 1 && (y === 0 || share[b] === 1))) { out[o] = px[o]; out[o + 1] = px[o + 1]; out[o + 2] = px[o + 2]; continue; }
    for (let j = 0; j < 3; j++) {
      const p = x * A[a][j], q = y * A[b][j], total = p + q;
      const keep = total > 1e-6 ? (p * share[a] + q * share[b]) / total : share[a];
      out[o + j] = byteFor(lut[px[o + j]] * keep);
    }
  }
  return out;
}

export function yearsInWords(y) {
  if (y === null) return 'never';
  const d = y * 365.25, r = (v) => v < 10 ? Math.round(v) : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 50) * 50, s = (n, u) => `${n.toLocaleString('en-US')} ${u}${n === 1 ? '' : 's'}`;
  if (d < 1.5) return '1 day'; if (d < 11) return s(Math.round(d), 'day'); if (d < 45) return s(Math.round(d / 7), 'week');
  if (d < 700) return s(Math.round(d / 30.4), 'month'); return s(r(y), 'year');
}
