// Runs the talk's demo steps on the live site.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.goto(process.env.BASE ?? 'https://aayush10shah-tech.github.io/fugitive/'); await p.waitForFunction(() => document.getElementById('status').textContent === '');
const big = () => p.textContent('#big');
await p.waitForTimeout(300); console.log('open:', await big());
await p.click('text=A felt-tip drawing'); await p.waitForTimeout(1500); console.log('felt:', await big());
await p.click('#play'); await p.waitForTimeout(4100); await p.click('#play'); await p.waitForTimeout(200); console.log('after Play 4.1 s:', await big());
await p.click('#lift'); await p.waitForTimeout(900);
const box = await p.locator('#grip').boundingBox(), y = box.y + box.height / 2; await p.mouse.move(box.x + 8, y); await p.mouse.down(); await p.mouse.move(box.x + 80, y); await p.mouse.up();
console.log('mat after dragging back:', await p.getAttribute('#grip', 'aria-valuenow'));
await p.click('#draw'); const r = await p.locator('#paper').boundingBox();
for (const [i, h] of [[0, .3], [6, .6]]) { await p.locator('#pens button').nth(i).click(); await p.mouse.move(r.x + 60, r.y + h * r.height); await p.mouse.down(); await p.mouse.move(r.x + r.width - 60, r.y + h * r.height + 40, { steps: 8 }); await p.mouse.up(); }
await p.click('#hangit'); await p.waitForTimeout(800); console.log('drawn:', await p.textContent('#title'), await p.locator('.row').count(), 'colours');
const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]); console.log('saved:', d.suggestedFilename());
console.log('errors:', errs.length ? errs : 'none'); await b.close();
