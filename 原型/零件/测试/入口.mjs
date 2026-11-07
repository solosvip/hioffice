// 原型的入口都打得开：原型首页、零件库、我的办公室上的每个链接，打开后不缺文件、不报错；办公室第一块嵌着进度、不显示「调一调」，鼠标在进度上滚轮能把页面往下滚。
// 起因（11-07）：方案从 临时/ 和 我的办公室/ 搬进 零件库，路径全换了；拍板 A、B、C 早先就因为删了共用文件打不开，没人发现。
// 先开预览（README），在仓库根目录运行：node 原型/零件/测试/入口.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const BASE = 'http://127.0.0.1:8794/';
const browser = await chromium.launch({ channel: 'chrome' });
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
// 打开一页：记下报错和没拿到的文件（含 iframe 里的）；HEAD 不算（对比页用它探方案在不在，Chrome 拿到就记成「中断」）
async function visit(url, wait = 2500) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const bad = [];
  p.on('pageerror', (e) => bad.push(`报错：${e.message}`));
  p.on('response', (r) => { if (r.status() >= 400) bad.push(`缺 ${decodeURIComponent(new URL(r.url()).pathname)}（${r.status()}）`); });
  p.on('requestfailed', (r) => { if (r.method() !== 'HEAD' && !/favicon|打磨选择/.test(r.url())) bad.push(`没拿到 ${decodeURIComponent(new URL(r.url()).pathname)}`); });
  await p.goto(url, { timeout: 90000 }).catch((e) => bad.push(`打不开：${e.message}`));
  await p.waitForTimeout(wait);
  return { p, bad };
}
const name = (u) => decodeURIComponent(new URL(u).pathname).replace(/^\//, '');
// 1. 三个入口页上的链接，挨个打开
const seen = new Set();
for (const home of ['index.html', '零件/index.html', '我的办公室/index.html']) {
  const { p, bad } = await visit(BASE + encodeURI(home), 800);
  check(!bad.length, `${home} 打得开`, bad.join('；'));
  const links = await p.$$eval('a[href]', (as) => as.map((a) => a.href.split('#')[0]));
  await p.close();
  for (const u of links) if (u.startsWith(BASE) && !seen.has(u)) seen.add(u);
}
for (const u of seen) {
  const { p, bad } = await visit(u);
  await p.close();
  check(!bad.length, `${name(u)} 打得开、不报错`, bad.slice(0, 3).join('；'));
}
// 2. 我的办公室：第一块是进度、占满一屏、不显示「调一调」；鼠标在进度上滚轮，页面往下滚
{
  const { p, bad } = await visit(BASE + encodeURI('我的办公室/index.html'), 1500);
  const f = p.frames().find((x) => x.url().includes(encodeURI('零件/进度/M/')));
  if (f) await f.waitForFunction(() => window.__m, null, { timeout: 60000 }).catch(() => {});
  const box = await p.$eval('.block.live', (e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, iw: innerWidth, ih: innerHeight }; });
  check(f && await f.evaluate(() => !!window.__m), '我的办公室：第一块嵌着各组进度（M）');
  check(Math.abs(box.w - box.iw) < 1 && Math.abs(box.h - box.ih) < 1, '我的办公室：进度和浏览器一样宽、占满一屏', `${box.w}×${box.h}，窗口 ${box.iw}×${box.ih}`);
  check(f && await f.evaluate(() => !document.querySelector('.polish')), '我的办公室：进度里不显示「调一调」');
  await p.mouse.move(400, 500);
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 300); await p.waitForTimeout(120); }
  await p.waitForTimeout(400);
  const y = await p.evaluate(() => scrollY);
  check(y > 200, '我的办公室：鼠标在进度的 3D 上滚轮，页面往下滚', `滚了 ${y}px`);
  const slots = await p.$$eval('.slot b', (bs) => bs.map((b) => b.textContent));
  check(slots.length === 8, '我的办公室：下面 8 块占位条都在', slots.join('、'));
  check(!bad.length, '我的办公室：不报错', bad.join('；'));
  await p.close();
}
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const nbad = res.filter((r) => !r[0]).length;
console.log(nbad ? `━━ ${nbad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(nbad ? 1 : 0);
