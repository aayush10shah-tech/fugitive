// Records the demo: the real app, timed to work/timeline.json, with cards drawn in the page.
// Needs the app served at BASE. Frames come from Chrome's screencast.
// Writes work/frames/*.jpg, work/frames.txt (ffmpeg concat list) and ../screenshots/*.png.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:8777/';
const tl = JSON.parse(readFileSync('work/timeline.json', 'utf8'));
const S = Object.fromEntries(tl.scenes.map((s) => [s.scene, s]));
const cards = JSON.parse(readFileSync('cards.json', 'utf8'));
const W = 1280, H = 720, DPR = 1.5;
rmSync('work/frames', { recursive: true, force: true });
mkdirSync('work/frames', { recursive: true }); mkdirSync('../screenshots', { recursive: true });

const b = await chromium.launch({ channel: 'chrome' });
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, colorScheme: 'light' });
const p = await c.newPage(), cdp = await c.newCDPSession(p), frames = [];
cdp.on('Page.screencastFrame', (f) => {
  const file = `frames/${String(frames.length).padStart(5, '0')}.jpg`;
  writeFileSync(`work/${file}`, Buffer.from(f.data, 'base64')); frames.push([f.metadata.timestamp, file]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(base); await p.waitForFunction(() => document.getElementById('status').textContent === '');
await p.addStyleTag({ content: `
  body { padding-bottom: 150px; }
  #cap { position: fixed; z-index: 30; left: 50%; bottom: 18px; transform: translateX(-50%); width: max-content; max-width: 1060px; background: #111; color: #fff; font: 600 23px/1.35 Schibsted, sans-serif; padding: 8px 20px; text-align: center; text-wrap: balance; }
  #cap:empty { display: none; }
  #card { position: fixed; inset: 0; z-index: 20; background: #fff; color: #111; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding: 40px 90px 110px; }
  #card h1 { font-size: 150px; } #card .sub { font-size: 42px; line-height: 1.25; max-width: 24em; } #card .by { font-size: 28px; }
  #card .crow { font-size: 40px; line-height: 1.25; opacity: 0; transition: opacity .35s; max-width: 26em; } #card .crow.on { opacity: 1; }
  .hl { outline: 4px solid #7a3fb0; outline-offset: 5px; }` });
const card = (html) => p.evaluate((h) => { document.getElementById('card')?.remove(); const d = document.createElement('div'); d.id = 'card'; d.innerHTML = h; document.body.append(d); }, html);
const drop = () => p.evaluate(() => document.getElementById('card')?.remove());
const rows = (items) => items.map((t) => `<div class="crow">${t}</div>`).join('');
const on = (i) => p.evaluate((k) => document.querySelectorAll('#card .crow')[k]?.classList.add('on'), i);
const click = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel);
const setX = (v) => p.evaluate((x) => { const y = document.getElementById('years'); y.value = x; y.dispatchEvent(new Event('input')); }, v);
const glide = (from, to, ms) => p.evaluate(([a, b, d]) => new Promise((ok) => { const t0 = performance.now(), y = document.getElementById('years'); const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / d)); y.value = a + (b - a) * k; y.dispatchEvent(new Event('input')); k < 1 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); }), [from, to, ms]);
const look = (sel) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); window.scrollTo({ top: scrollY + r.top - 20, behavior: 'smooth' }); }, sel);
const hl = (sel) => p.evaluate((q) => { document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl')); if (q) document.querySelector(q).classList.add('hl'); }, sel);
const shot = async (name) => {
  await p.evaluate(() => { document.getElementById('cap').style.visibility = 'hidden'; });
  await p.screenshot({ path: `../screenshots/${name}.png` });
  await p.evaluate(() => { document.getElementById('cap').style.visibility = ''; });
};
const caps = [];
for (const s of tl.scenes) for (const l of s.lines) {
  const parts = l.text.match(/[^.?!]+[.?!]+(\s|$)/g)?.map((x) => x.trim()) ?? [l.text], merged = [];
  for (const x of parts) (merged.length && (merged.at(-1) + x).length < 90) ? merged.push(merged.pop() + ' ' + x) : merged.push(x);
  const total = merged.join('').length; let t = l.start;
  for (const x of merged) { const d = (l.end - l.start) * x.length / total; caps.push({ a: t, z: t + d, x }); t += d; }
}
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'cap'; document.body.append(d); });

let t0 = 0;
const at = async (t) => { const w = t0 + t * 1000 - performance.now(); if (w > 0) await p.waitForTimeout(w); };
const line = (scene, i) => S[scene].lines[i].start;
await card('<h1>Fugitive</h1><div class="sub">Watch your art fade before it does.</div><div class="by">Aayush Shah</div>');
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * DPR, maxHeight: H * DPR });
await p.waitForTimeout(400);
t0 = performance.now(); const wall0 = Date.now() / 1000;
await p.evaluate((list) => {
  const el = document.getElementById('cap'), s = performance.now();
  setInterval(() => { const t = (performance.now() - s) / 1000, k = list.find((q) => t >= q.a && t < q.z + 0.15), x = k ? k.x : ''; if (el.textContent !== x) el.textContent = x; }, 60);
}, caps);

await at(S.gogh.start - 0.1); await click('#lift'); await setX(0); await p.waitForTimeout(100); await drop();
await at(line('gogh', 0) + 1.6); await glide(560, 967, 3200); await p.waitForTimeout(200); await setX(967);
await at(line('gogh', 1) + 2.2); await click('#lift');                 // the covered strip is still violet
await at(line('gogh', 1) + 4); await shot('01-bedroom');

await at(S.problem.start); await card(rows(cards.problem));
for (let i = 0; i < 2; i++) { await at(line('problem', i)); await on(i); }
await click('[name=p][value=felt]');

await at(S.felt.start); await drop();
await at(line('felt', 1)); await glide(0, 470, 5600);
await at(line('felt', 2) + 2.4); await click('#lift'); await p.waitForTimeout(900); await shot('02-felt-tip');

await at(S.bars.start); await look('#time'); await hl('.row:nth-child(4) .track');
await at(line('bars', 0) + 5.4); for (let v = 90; v >= 10; v -= 5) { await p.evaluate((x) => { const e = document.querySelector('[data-pos="3"]'); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(70); }
await shot('03-timeline');

await at(S.help.start); await hl(''); await look('#help');
await at(line('help', 0) + 1); await hl('#ways div:nth-of-type(2)'); await shot('04-make-it-last');
await at(line('help', 1)); await hl('#ways div:nth-of-type(1)');
await at(line('help', 1) + 2.2); await hl(''); await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await p.waitForTimeout(500); await click('[name=l][value=office]');

await at(S.draw.start); await click('#draw');
const box = await p.locator('#paper').boundingBox(), P = (x, y) => [box.x + x * box.width, box.y + y * box.height];
const stroke = async (k, pts) => { await p.evaluate((i) => document.getElementById('pens').children[i].click(), k); await p.mouse.move(...P(...pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...P(...q)); await p.mouse.up(); };
const ring = (cx, cy, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => [cx + r * 0.75 * Math.cos(i / n * 6.283), cy + r * Math.sin(i / n * 6.283)]);
await stroke(4, [[.5, .95], [.49, .8], [.51, .65], [.5, .52]]);
for (let i = 0; i < 6; i++) await stroke([0, 7][i % 2], ring(.5 + .13 * Math.cos(i * 1.047), .34 + .17 * Math.sin(i * 1.047), .085, 10));
await stroke(3, ring(.5, .34, .045, 8)); await stroke(5, [[.08, .12], [.2, .08], [.3, .13]]); await stroke(5, [[.7, .1], [.82, .06], [.93, .11]]);
await shot('05-draw');
await at(line('draw', 0) + 4.1); await click('#hangit'); await p.waitForTimeout(350); await glide(200, 480, 1300);

await at(S.how.start); await card(rows(cards.how));
for (let i = 0; i < 2; i++) { await at(line('how', i)); await on(i); }
await at(S.end.start); await card(rows(cards.end));
for (let i = 0; i < 3; i++) { await at(line('end', i)); await on(i); }
await at(tl.duration + 0.6); await cdp.send('Page.stopScreencast');

const end = wall0 + tl.duration + 0.6, keep = frames.filter((f, i) => i === frames.length - 1 || frames[i + 1][0] > wall0);
let list = '';
keep.forEach(([t, file], i) => { const a = i ? Math.max(t, wall0) : wall0, z = i + 1 < keep.length ? keep[i + 1][0] : end; if (z > a) list += `file '${file}'\nduration ${(z - a).toFixed(4)}\n`; });
writeFileSync('work/frames.txt', list + `file '${keep.at(-1)[1]}'\n`);
console.log('frames', frames.length, 'kept', keep.length);
if (end - keep.at(-1)[0] > 4) { console.error('The picture froze', (end - keep.at(-1)[0]).toFixed(1), 's before the end. Record again.'); process.exit(1); }
await b.close();
