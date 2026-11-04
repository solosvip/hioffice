import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 }); await p.waitForTimeout(3500);
// 找个人，让他去休息区（一段长路），开他的气泡（不飞镜头）
const name = await p.evaluate(() => {
  const o = window.__office; o.crew.demo = false;
  const m = o.crew.members[1];
  o.crew.go(m, { spot: 'sofaR' });
  return m.name;
});
await p.waitForTimeout(1500);
await p.evaluate((n) => { const o = window.__office; const hud = o.crew; }, name);
// 用面板里本层那一行打开气泡（会飞镜头）——改用 3D 外的入口：hud.pick 不飞
await p.evaluate((n) => { window.__hudPick?.(n); }, name);
const opened = await p.evaluate((n) => {
  const row = [...document.querySelectorAll('.col-right .row')].find((r) => r.dataset.name === n);
  row.click(); return !document.getElementById('bubble').hidden;
}, name);
await p.waitForTimeout(2500);
const pos = () => p.evaluate((n) => { const m = window.__office.crew.byName(n); const q = m.f.root.position; return [+q.x.toFixed(2), +q.z.toFixed(2), !!m.hold]; }, name);
const gap = () => p.evaluate((n) => {
  const m = window.__office.crew.byName(n); const b = document.getElementById('bubble').getBoundingClientRect(); const g = m.f.badgeEl.getBoundingClientRect();
  return { 箭头尖到状态牌: +(g.top - (b.bottom + 7)).toFixed(1), 气泡中心: Math.round(b.left + b.width / 2), 状态牌中心: Math.round(g.left + g.width / 2), 层: getComputedStyle(document.getElementById('bubble')).zIndex };
}, name);
console.log('气泡开了', opened, JSON.stringify(await gap()));
const box = await p.locator('#bubble').boundingBox();
await p.mouse.move(box.x + box.width / 2, box.y + 30);
await p.waitForTimeout(800);
const a = await pos(); await p.waitForTimeout(3000); const b = await pos();
console.log('鼠标在气泡上', a, '3 秒后', b);
await p.screenshot({ path: `${S}/截图/气泡-停住.png` });
await p.mouse.move(5, 500);
for (let i = 1; i <= 6; i++) { await p.waitForTimeout(1000); console.log('移开', i, '秒', await pos(), await p.evaluate((n) => { const m = window.__office.crew.byName(n); return [m.leg?.type, m.legs.length, m.f.path?.length ?? 0, !!m.f.jump]; }, name)); }
// 再停住，然后点 ×，应当解除暂停
const box2 = await p.locator('#bubble').boundingBox();
if (box2) { await p.mouse.move(box2.x + box2.width / 2, box2.y + 30); await p.waitForTimeout(500); await p.click('#bubble .x'); }
await p.waitForTimeout(300);
console.log('点 × 之后', await pos());
console.log('errors', errs);
await browser.close();
