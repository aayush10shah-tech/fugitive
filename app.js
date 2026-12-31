import * as F from './fade.js';
const $ = (id) => document.getElementById(id), W = 760;
const HISTORY = 2027 - 1889; // years since the Chicago painting was made
const DAY = 1 / 365.25, MAX = 200, SPAN = Math.log(MAX / DAY);
const toX = (y) => Math.min(1, Math.max(0, Math.log(y / DAY) / SPAN)), toYears = (x) => DAY * Math.exp(x * SPAN);

// One picture at a time: { name, w, h, start (bytes), parts: [{ colour, material, rate }], draw(shares, out) }
let pic = null, year = 0, place = 'gallery', frame = 0, playing = 0;
const cssOf = (l) => `rgb(${l.map(F.toByte).join(' ')})`;
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lux = () => F.PLACES.find((p) => p.id === place).lux;
const hours = () => F.HOURS_PER_YEAR * ($('rest').checked ? 0.25 : 1);
const group = (part) => F.MATERIALS.find((m) => m.id === part.material).group;
const when = (part, o = {}) => F.firstChange(o.group ?? group(part), o.lux ?? lux(), o.uv ?? $('uv').checked, o.hours ?? hours());
const range = (t) => { if (!t) return 'does not fade in light'; const a = F.yearsInWords(t[0]), b = F.yearsInWords(t[2]); return a === b ? a : `${a} to ${b}`; };
const own = (part, o) => { const t = when(part, o); return t ? t[0] * (t[2] / t[0]) ** (part.pos ?? 0.5) : null; }; // where in its range this colour sits
const shares = () => pic.parts.map((p) => year === 0 ? 1 : F.left(p.rate, year, own(p)));

// ---- pictures ----
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not open ${src}`)); i.src = src; });
function bytesOf(img, w = W) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.min(w / iw, 900 / ih), c = canvasOf(Math.max(1, Math.round(iw * s)), Math.max(1, Math.round(ih * s)));
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}
async function bedroom() {
  const [a, b] = await Promise.all([load('pictures/bedroom.jpg'), load('pictures/lake.png')]);
  const today = bytesOf(a), map = bytesOf(b), lake = [0.80, 0.16, 0.42], K = lake.map(F.ks), lut = Float32Array.from({ length: 256 }, (_, i) => F.ks(F.toLinear(i))), n = today.width * today.height;
  const draw = ([share], out) => { // today's paint, plus whatever red lake is left
    for (let i = 0; i < n; i++) { const o = 4 * i, m = 0.34 * share * map.data[o] / 255; out[o + 3] = 255; for (let j = 0; j < 3; j++) out[o + j] = m < 1e-4 ? today.data[o + j] : F.toByte(F.unKs(lut[today.data[o + j]] + m * K[j])); }
    return out;
  };
  const start = draw([1], new Uint8ClampedArray(4 * n));
  // The rate is set on the wall colour as a whole: violet turning blue is the change people see.
  const spot = [0, 1, 2].map((j) => { let s = 0, w = 0; for (let i = 0; i < n; i += 7) { const m = map.data[4 * i]; s += m * F.toLinear(today.data[4 * i + j]); w += m; } return s / w; });
  const wall = (s) => spot.map((v, j) => F.unKs(F.ks(v) + 0.34 * s * K[j])), whole = F.lab(wall(1)); let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; F.deltaE(whole, F.lab(wall(m))) > F.JUST_NOTICEABLE ? lo = m : hi = m; }
  return { id: 'bedroom', title: 'Vincent van Gogh, The Bedroom, 1889', w: today.width, h: today.height, start, draw, parts: [{ colour: wall(1), end: spot, material: 'lake', rate: -Math.log(hi), label: 'Red lake in the walls' }, { colour: [0.42, 0.2, 0.03], material: 'mineral', rate: 0, label: 'The other paints, kept steady here' }] };
}
function fromImage(data, title, id, material = 'felt') {
  const found = F.palette(data.data), colours = found.map((c) => c.colour), mix = F.unmix(data.data, colours);
  return { id, title, w: data.width, h: data.height, start: data.data, draw: (s, out) => F.fadePicture(data.data, mix, colours, s, out), parts: colours.map((colour) => ({ colour, material, rate: F.rate(colour) })) };
}

// ---- felt tips ----
const PENS = [['Pink', '#e8549b'], ['Red', '#df3038'], ['Orange', '#f08a24'], ['Yellow', '#f7d32e'], ['Green', '#2f9e58'], ['Light blue', '#58b4e5'], ['Blue', '#2b57c4'], ['Purple', '#7a3fb0']];
function sample() { // a drawing made of pen strokes, always the same one
  const c = canvasOf(W, 570), x = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, 570); x.lineCap = 'round'; x.lineJoin = 'round'; x.globalCompositeOperation = 'multiply';
  const ink = Object.fromEntries(PENS), path = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
  const fill = (pts, pen, angle = 0.5, gap = 9) => { // go back and forth with the pen, inside the shape
    const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, R = Math.hypot(Math.max(...X) - cx, Math.max(...Y) - cy) + 12;
    x.save(); path(pts); x.clip(); x.translate(cx, cy); x.rotate(angle); x.strokeStyle = ink[pen]; x.lineWidth = gap + 3.5; x.globalAlpha = 0.8; 
    for (let y = -R, k = 0; y < R; y += gap, k++) { x.beginPath(); const d = k % 2 ? 1 : -1, e = R + 8; x.moveTo(d * e, y + r() * 3); x.quadraticCurveTo(0, y + (r() - 0.5) * 5, -d * e, y + r() * 3); x.stroke(); } x.restore();
    x.strokeStyle = ink[pen]; x.lineWidth = 4; path(pts); x.stroke();
  };
  const blob = (cx, cy, a, b, n = 26, wob = 0.05) => Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI, k = 1 + (r() - 0.5) * wob; return [cx + a * k * Math.cos(t), cy + b * k * Math.sin(t)]; });
  fill([[0, 0], [W, 0], [W, 300], [560, 262], [380, 300], [190, 250], [0, 292]], 'Light blue', 0.06, 13);
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; path(blob(628, 92, 62, 60)); x.fill(); path([[250, 232], [470, 232], [470, 420], [250, 420]]); x.fill(); path([[222, 236], [360, 118], [498, 236]]); x.fill(); path(blob(120, 210, 86, 92)); x.fill(); path([[104, 270], [138, 270], [142, 420], [100, 420]]); x.fill(); x.globalCompositeOperation = 'multiply';
  fill(blob(628, 92, 52, 50), 'Yellow', 0.8);
  x.strokeStyle = ink.Yellow; x.lineWidth = 9; for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * Math.PI; x.beginPath(); x.moveTo(628 + 70 * Math.cos(t), 92 + 70 * Math.sin(t)); x.lineTo(628 + 92 * Math.cos(t), 92 + 92 * Math.sin(t)); x.stroke(); }
  fill([[0, 300], [190, 258], [250, 276], [250, 420], [470, 420], [470, 286], [560, 270], [W, 308], [W, 570], [0, 570]], 'Green', -0.25, 12);
  fill([[256, 238], [464, 238], [464, 416], [256, 416]], 'Red', 1.45); fill([[226, 234], [360, 122], [494, 234]], 'Purple', 0.25);
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; path([[334, 316], [388, 316], [388, 416], [334, 416]]); x.fill(); for (const a of [276, 410]) { path([[a, 276], [a + 38, 276], [a + 38, 314], [a, 314]]); x.fill(); } x.globalCompositeOperation = 'multiply';
  fill([[338, 320], [384, 320], [384, 414], [338, 414]], 'Blue', 1.5); for (const a of [279, 413]) fill([[a, 279], [a + 32, 279], [a + 32, 311], [a, 311]], 'Yellow', 0.3);
  fill([[106, 262], [134, 262], [138, 418], [102, 418]], 'Orange', 1.5); fill(blob(120, 206, 78, 84), 'Pink', -0.6, 10);
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 15; i++) { const a = 34 + i * 49 + r() * 18, b = 462 + r() * 76, pen = ['Pink', 'Purple', 'Orange', 'Red'][i % 4]; x.fillStyle = '#fff'; path(blob(a, b, 21, 21)); x.fill(); x.fillStyle = ink[pen]; for (let k = 0; k < 5; k++) { const t = k / 5 * 2 * Math.PI + r(); path(blob(a + 10 * Math.cos(t), b + 10 * Math.sin(t), 7.5, 7.5, 12)); x.fill(); } x.fillStyle = ink.Yellow; path(blob(a, b, 6, 6, 12)); x.fill(); }
  return x.getImageData(0, 0, W, 570);
}

// ---- showing ----
const nowC = $('now'), thenC = $('then'); let buffer = null;
function show(p, at = 0) {
  pic = p; for (const c of [nowC, thenC]) { c.width = p.w; c.height = p.h; }
  $('pic').style.setProperty('--edge', p.id === 'bedroom' ? '55%' : '26%'); // on the Bedroom the edge falls on bare wall, where violet meets blue
  thenC.getContext('2d').putImageData(new ImageData(p.start, p.w, p.h), 0, 0); buffer = new ImageData(p.w, p.h);
  $('title').textContent = p.title; rows(); setYear(at);
}
const setYear = (y) => { year = y; $('years').value = y === 0 ? 0 : Math.round(1000 * toX(y)); paint(); };
function paint() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }
function draw() {
  const s = shares(); pic.draw(s, buffer.data); nowC.getContext('2d').putImageData(buffer, 0, 0);
  const words = F.yearsInWords(year), x = year === 0 ? 0 : toX(year);
  $('rows').style.setProperty('--x', `${100 * x}%`); $('years').setAttribute('aria-valuetext', year === 0 ? 'New' : words);
  $('big').textContent = year === 0 ? (pic.id === 'bedroom' ? 'As Van Gogh painted it' : 'New') : pic.id === 'bedroom' && Math.abs(year - HISTORY) < 2 ? '138 years later: today' : `After ${words}`;
  [...document.querySelectorAll('.row i')].forEach((e, i) => { const p = pic.parts[i]; const now = p.end ? p.end.map((v, j) => F.unKs(F.ks(v) + s[i] * (F.ks(p.colour[j]) - F.ks(v)))) : p.colour.map((v) => F.unKs(F.ks(v) * s[i])); e.style.setProperty('--n', cssOf(now)); });
  const gone = pic.parts.filter((p, i) => { const t = own(p); return t && year >= t; }).length, can = pic.parts.filter((p) => when(p)).length;
  $('say').textContent = pic.id === 'bedroom' ? (year === 0 ? 'He wrote that the walls were pale violet.' : s[0] > 0.5 ? 'The red in the walls is going, and blue is what stays.' : off > 0.5 ? 'On the right, the red has gone from the walls. On the left is a guess at how they looked before.' : 'The red has gone from the walls. Slide the mat off to see what they were.')
    : year === 0 ? 'Press Play, or drag the years.' : gone === 0 ? 'No visible change yet.' : gone === can ? (Math.max(...s.filter((_, i) => when(pic.parts[i]))) < 0.05 ? 'Almost all the colour that can fade has gone.' : 'Every colour that can fade has visibly changed.') : `${gone} of ${can} colours have visibly changed.`;
}
function rows() {
  $('rows').innerHTML = pic.parts.map((p, i) => `<div class="row"><div class="who"><i class="was" style="--c:${cssOf(p.colour)};--n:${cssOf(p.colour)}"></i>${p.label ? `<span>${p.label}</span>` : `<select data-i="${i}" aria-label="What colour ${i + 1} is made of">${Object.entries(F.GROUPS).map(([g, v]) => `<optgroup label="${v.label}">${F.MATERIALS.filter((m) => m.group === g).map((m) => `<option value="${m.id}"${m.id === p.material ? ' selected' : ''}>${m.name}</option>`).join('')}</optgroup>`).join('')}</select>`}</div><div class="track" style="--c:${cssOf(p.colour)}"><b></b><input type="range" min="0" max="100" value="${Math.round(100 * (p.pos ?? 0.5))}" data-pos="${i}" aria-label="Where in its range colour ${i + 1} first changes"><u></u></div></div>`).join('');
  bars();
}
function bars() {
  document.querySelectorAll('.track').forEach((el, i) => { const t = when(pic.parts[i]), b = el.querySelector('b'), z = t ? toX(t[2]) : 0; b.hidden = !t; const m = el.querySelector('input'); m.hidden = !t; m.setAttribute('aria-valuetext', F.yearsInWords(own(pic.parts[i]))); el.querySelector('u').textContent = !t && pic.parts[i].label ? 'not changed here' : range(t); el.style.setProperty('--a', `${t ? 100 * toX(t[0]) : 0}%`); el.style.setProperty('--z', `${100 * z}%`); const u = el.querySelector('u'); el.classList.toggle('flip', !!t && el.clientWidth * (1 - z) < u.offsetWidth + 10); });
  ways(); paint();
}
function ways() {
  const fading = pic.parts.filter((p) => when(p)); if (!fading.length) { $('ways').innerHTML = '<p>Nothing in this picture fades in light.</p>'; return; }
  const first = fading.reduce((a, b) => own(b) < own(a) ? b : a), list = [];
  const next = [...F.PLACES].reverse().find((p) => p.lux < lux());
  if (next) list.push([`Move it: ${next.name.toLowerCase()}, ${next.lux.toLocaleString('en-US')} lux`, when(first, { lux: next.lux }), () => { document.querySelector(`[name=l][value=${next.id}]`).click(); }]);
  if (!$('uv').checked) list.push(['Put UV-filtering glass in the frame', when(first, { uv: true }), () => $('uv').click()]);
  if (!$('rest').checked) list.push(['Show it 3 months a year and store it in the dark', when(first, { hours: F.HOURS_PER_YEAR / 4 }), () => $('rest').click()]);
  if (pic.id !== 'bedroom' && group(first) !== 'low') list.push(['Remake it with artist paint rated ASTM I', when(first, { group: 'low' }), () => { pic.parts.forEach((p) => { if (group(p) !== 'none') p.material = 'astm1'; }); rows(); }]);
  $('ways').innerHTML = `<p>The first colour to go shows it after ${range(when(first))}. What would change that:</p>` + list.map(([t, v], i) => `<div><span>${t}</span><strong>${range(v)}</strong><button class="line" data-w="${i}">Try it</button></div>`).join('');
  $('ways').querySelectorAll('button').forEach((b) => { b.onclick = () => { list[b.dataset.w][2](); }; });
}

// ---- the mat ----
let off = 0; const mat = $('mat');
function setMat(v, glide = false) { off = Math.min(1, Math.max(0, v)); mat.classList.toggle('glide', glide); mat.style.setProperty('--off', off); mat.dataset.off = off > 0.97 ? 1 : 0; $('grip').setAttribute('aria-valuenow', Math.round(100 * off)); $('grip').setAttribute('aria-valuetext', off > 0.5 ? 'Lifted: the part it protected is showing' : 'Covering the left side'); $('lift').textContent = off > 0.5 ? 'Put the mat back' : 'Slide the mat off'; if (pic) paint(); }
$('lift').onclick = () => setMat(off > 0.5 ? 0 : 1, true);
$('grip').onpointerdown = (e) => { e.preventDefault(); const w = mat.offsetWidth, x0 = e.clientX, o0 = off, g = $('grip'); g.setPointerCapture(e.pointerId); g.onpointermove = (m) => setMat(o0 - (m.clientX - x0) / w); g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; }; };
$('grip').onkeydown = (e) => { const d = { ArrowLeft: 0.1, ArrowRight: -0.1, Home: 1, End: -1 }[e.key]; if (d) { e.preventDefault(); setMat(off + d); } };

// ---- light and time ----
function light() { place = document.querySelector('[name=l]:checked').value; $('wall').dataset.place = place; const g = Math.round(104 + 134 * Math.log(lux() / 50) / Math.log(600)); $('wall').style.setProperty('--wall', `rgb(${g} ${g} ${g})`); bars(); }
$('places').insertAdjacentHTML('beforeend', F.PLACES.map((p) => `<label><input type="radio" name="l" value="${p.id}"${p.id === place ? ' checked' : ''}><span>${p.name}</span><em>${p.lux.toLocaleString('en-US')} lux</em></label>`).join(''));
$('places').onchange = light; $('uv').onchange = $('rest').onchange = bars;
$('rows').onchange = (e) => { if (e.target.dataset.i) { pic.parts[e.target.dataset.i].material = e.target.value; bars(); } };
$('rows').oninput = (e) => { if (e.target.dataset.pos) { const p = pic.parts[e.target.dataset.pos]; p.pos = e.target.value / 100; e.target.setAttribute('aria-valuetext', F.yearsInWords(own(p))); ways(); paint(); } };
$('ticks').innerHTML = [['1 day', DAY], ['1 week', 7 * DAY], ['1 month', 1 / 12], ['1 year', 1], ['10 years', 10], ['200 years', 200]].map(([t, y]) => `<span style="left:${100 * toX(y)}%">${t}</span>`).join('');
const stop = () => { cancelAnimationFrame(playing); playing = 0; $('play').textContent = 'Play'; };
$('years').oninput = (e) => { stop(); const v = +e.target.value; year = v === 0 ? 0 : toYears(v / 1000); paint(); };
$('play').onclick = () => {
  if (playing) return stop(); $('play').textContent = 'Stop';
  const from = year === 0 || year >= MAX * 0.98 ? 0 : toX(year), limit = pic.id === 'bedroom' && year < HISTORY - 1 ? toX(HISTORY) : 1, t0 = performance.now();
  const step = (t) => { const x = Math.min(limit, from + (t - t0) / 9000); setYear(x === limit && limit < 1 ? HISTORY : toYears(x)); if (x >= limit) stop(); else playing = requestAnimationFrame(step); }; playing = requestAnimationFrame(step);
};

// ---- choosing, drawing, opening ----
const busy = async (word, fn) => { $('status').textContent = word; await new Promise((r) => setTimeout(r, 30)); try { await fn(); $('status').textContent = ''; } catch (e) { $('status').textContent = e.message; } };
const setPlace = (id) => { document.querySelector(`[name=l][value=${id}]`).checked = true; light(); };
const pick = (id) => busy('Loading', async () => { stop(); closeEasel(); if (id === 'bedroom') { show(await bedroom(), HISTORY); setPlace('gallery'); setMat(1); } else { const p = fromImage(sample(), 'A drawing in felt-tip pens', 'felt'); p.parts.forEach((q, i) => { q.pos = [0.62, 0.35, 0.1, 0.9, 0.5, 0.25, 0.75][i % 7]; }); show(p, 0); setPlace('window'); setMat(0); } });
document.querySelectorAll('[name=p]').forEach((r) => { r.onclick = () => pick(r.value); });
const none = () => document.querySelectorAll('[name=p]').forEach((r) => { r.checked = false; });
$('file').onchange = (e) => { const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f); busy('Finding the colours', async () => { let i; try { i = await load(url); } catch { throw new Error('That file did not open as a picture. Try a JPG or PNG.'); } finally { URL.revokeObjectURL(url); } stop(); closeEasel(); none(); const p = fromImage(bytesOf(i), 'Your picture', 'own'); if (!p.parts.length) throw new Error('No colours found: this picture looks blank.'); show(p, 0); setPlace('window'); setMat(0); }); e.target.value = ''; };

const paper = $('paper'), px = paper.getContext('2d', { willReadFrequently: true }); let pen = 0, strokes = [];
$('pens').innerHTML = PENS.map(([n, c], i) => `<button role="radio" aria-checked="${i === 0}" aria-label="${n}" style="--c:${c}"></button>`).join('');
[...$('pens').children].forEach((b, i) => { b.onclick = () => { pen = i; [...$('pens').children].forEach((o, k) => o.setAttribute('aria-checked', k === i)); }; });
function redraw() { px.globalCompositeOperation = 'source-over'; px.fillStyle = '#fff'; px.fillRect(0, 0, paper.width, paper.height); px.globalCompositeOperation = 'multiply'; px.lineCap = px.lineJoin = 'round'; px.lineWidth = 15; for (const s of strokes) { px.strokeStyle = PENS[s.pen][1]; px.beginPath(); s.pts.forEach(([a, b], i) => i ? px.lineTo(a, b) : px.moveTo(a, b)); if (s.pts.length === 1) px.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]); px.stroke(); } $('hangit').disabled = !strokes.length; }
const spot = (e) => { const r = paper.getBoundingClientRect(); return [(e.clientX - r.left) * paper.width / r.width, (e.clientY - r.top) * paper.height / r.height]; };
paper.onpointerdown = (e) => { paper.setPointerCapture(e.pointerId); strokes.push({ pen, pts: [spot(e)] }); redraw(); paper.onpointermove = (m) => { strokes.at(-1).pts.push(spot(m)); redraw(); }; };
paper.onpointerup = paper.onpointercancel = () => { paper.onpointermove = null; };
function closeEasel() { $('easel').hidden = true; $('hang').hidden = false; }
$('draw').onclick = () => { stop(); $('easel').hidden = false; $('hang').hidden = true; redraw(); };
$('undo').onclick = () => { strokes.pop(); redraw(); }; $('blank').onclick = () => { strokes = []; redraw(); }; $('cancel').onclick = closeEasel;
$('hangit').onclick = () => busy('Hanging it', () => { closeEasel(); none(); show(fromImage(px.getImageData(0, 0, paper.width, paper.height), 'Your felt-tip drawing', 'drawn'), 0); setPlace('window'); setMat(0); });

$('save').onclick = () => {
  const g = 30, c = canvasOf(2 * pic.w + 3 * g, pic.h + 2 * g + 54), x = c.getContext('2d'), where = F.PLACES.find((p) => p.id === place);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(thenC, g, g); x.drawImage(nowC, pic.w + 2 * g, g); x.fillStyle = '#1b1b1b'; x.font = '600 24px Schibsted, sans-serif';
  x.fillText('New', g, pic.h + g + 38); x.fillText(`${year === 0 ? 'New' : `After ${F.yearsInWords(year)}`}, ${where.name.toLowerCase()} (an estimate)`, pic.w + 2 * g, pic.h + g + 38);
  c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'fugitive-before-and-after.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
};
let wide = innerWidth; addEventListener('resize', () => { if (pic && innerWidth !== wide) { wide = innerWidth; bars(); } });
pick('bedroom');
