// 原型的入口都打得开：原型首页、零件库、我的办公室上的每个链接，打开后不缺文件、不报错；办公室左边是早会、不显示「调一调」，
// 按 1～5 都到得了、都装得出来（2 是换到极简，左边铺上长河），整页不用往下滚。
// 起因（11-07）：方案从 临时/ 和 我的办公室/ 搬进 零件库，路径全换了；拍板 A、B、C 早先就因为删了共用文件打不开，没人发现。
// 先开预览（README），在仓库根目录运行：node 原型/零件/测试/入口.mjs；预览开在别的端口就前面写上 BASE=http://127.0.0.1:<端口>/
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8794/';
const browser = await chromium.launch({ channel: 'chrome' });
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const name = (u) => decodeURIComponent(new URL(u).pathname).replace(/^\//, '');
// 打开一页：记下报错和没拿到的文件（含 iframe 里的）；HEAD 不算（对比页用它探方案在不在，Chrome 拿到就记成「中断」）
async function visit(url, wait = 2500) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const bad = [];
  p.on('pageerror', (e) => bad.push(`报错：${e.message}`));
  p.on('response', (r) => { if (r.status() >= 400) bad.push(`缺 ${name(r.url())}（${r.status()}）`); });
  p.on('requestfailed', (r) => {
    if (r.method() !== 'HEAD' && !/favicon|打磨选择/.test(r.url())) bad.push(`没拿到 ${name(r.url())}`);
  });
  await p.goto(url, { timeout: 90000 }).catch((e) => bad.push(`打不开：${e.message}`));
  await p.waitForTimeout(wait);
  return { p, bad };
}
// 1. 三个入口页上的链接，挨个打开
const seen = new Set();
for (const home of ['index.html', '零件/index.html', '我的办公室/index.html']) {
  const { p, bad } = await visit(BASE + encodeURI(home), 800);
  check(!bad.length, `${home} 打得开`, bad.join('；'));
  const links = await p.$$eval('a[href]', (as) => as.map((a) => a.href.split('#')[0]));
  await p.close();
  for (const u of links) if (u.startsWith(BASE) && !seen.has(u)) seen.add(u);
}
const 排着 = [...seen];
const 挨个开 = async () => {
  for (let u = 排着.shift(); u; u = 排着.shift()) {
    const { p, bad } = await visit(u);
    await p.close();
    check(!bad.length, `${name(u)} 打得开、不报错`, bad.slice(0, 3).join('；'));
  }
};
await Promise.all(Array.from({ length: 6 }, 挨个开)); // 六页一起开：五六十个链接一个一个开要好几分钟
// 2. 我的办公室：早会铺满整窗、不显示「调一调」；五张标签都到得了；整页一屏放得下
{
  const { p, bad } = await visit(BASE + encodeURI('我的办公室/index.html'), 1500);
  await p.waitForSelector('#scene iframe', { timeout: 60000 }).catch(() => {}); // 电脑忙的时候，早会要过一会儿才装出来
  const f = p.frames().find((x) => x.url().includes(encodeURI('零件/进度/M/')));
  if (f) await f.waitForFunction(() => window.__m, null, { timeout: 60000 }).catch(() => {});
  const box = await p.$eval('#scene iframe', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height, iw: innerWidth, ih: innerHeight };
  });
  check(f && await f.evaluate(() => !!window.__m), '我的办公室：左边是早会（各组进度 M）');
  check(box.w === box.iw && box.h === box.ih, '我的办公室：早会和窗口一样大', `${box.w}×${box.h}，窗口 ${box.iw}×${box.ih}`);
  check(f && await f.evaluate(() => !document.querySelector('.polish')), '我的办公室：早会里不显示「调一调」');
  const 翻到 = [];
  for (const k of ['3', '4', '5']) {
    await p.keyboard.press(k);
    const 框 = await p.waitForSelector('.page.on.ready iframe', { timeout: 60000 }).catch(() => null);
    翻到.push(框 ? await 框.getAttribute('title') : '没装出来');
    await p.waitForTimeout(500); // 翻页那一下走完
  }
  check(翻到.join() === 'AI 用量,出问题了,定时任务', '我的办公室：按 3～5 翻到右边另外三页，都装得出来', 翻到.join('、'));
  await p.keyboard.press('1');
  const 回来 = await p.waitForFunction(() => !document.querySelector('.page.on'), null, { timeout: 5000 }).then(() => true, () => false);
  check(回来, '我的办公室：按 1 翻回「进行中」');
  await p.keyboard.press('2');
  const 河 = p.frameLocator('#scene iframe').frameLocator('iframe[title="每个项目走到哪了"]').locator('.lane').first();
  check(await 河.waitFor({ timeout: 60000 }).then(() => true, () => false), '我的办公室：按 2 换到极简，左边铺上长河');
  const 多出 = await p.evaluate(() => { const d = document.documentElement; return Math.max(d.scrollHeight - innerHeight, d.scrollWidth - innerWidth); });
  check(多出 <= 0, '我的办公室：一屏放得下，不用滚', `多出 ${多出}`);
  check(!bad.length, '我的办公室：不报错', bad.join('；'));
  await p.close();
}
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const nbad = res.filter((r) => !r[0]).length;
console.log(nbad ? `━━ ${nbad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(nbad ? 1 : 0);
