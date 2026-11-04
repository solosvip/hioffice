// 人物卡片：换状态的小圆点平时藏着，打开「调试」才出现、关掉又藏起来；尖角和卡片是同一块玻璃；内容一条左边线、上下留白一样
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html'); await p.waitForTimeout(3000);
// 从右栏本层那一行打开一个人的卡片
await p.evaluate(() => {
  window.__office.crew.demo = false;
  const n = window.__office.crew.members[1].name;
  [...document.querySelectorAll('.col-right .row')].find((r) => r.dataset.name === n).click();
});
await p.waitForTimeout(1500);
const dots = () => p.evaluate(() => { const d = document.querySelector('#bubble .dbg'); return d ? getComputedStyle(d).display !== 'none' : null; });
const results = [];
results.push(['卡片开着', await p.evaluate(() => !document.getElementById('bubble').hidden), '']);
results.push(['平时不显示换状态的圆点', (await dots()) === false, String(await dots())]);
await p.click('#btnDebug'); await p.waitForTimeout(300);
results.push(['打开调试后圆点出现', (await dots()) === true, String(await dots())]);
await p.screenshot({ path: `${S}/截图/卡片-调试开.png` });
await p.click('#btnDebug'); await p.waitForTimeout(300);
results.push(['关掉调试后圆点又藏起来', (await dots()) === false, String(await dots())]);
// 尖角和卡片是同一块玻璃：玻璃层按含尖角的轮廓裁出来，比卡片本身高出一个尖角
const shape = await p.evaluate(() => {
  const el = document.getElementById('bubble'), g = getComputedStyle(el, '::before');
  return { 裁形: g.clipPath.slice(0, 12), 玻璃高: parseFloat(g.height), 卡片高: el.offsetHeight };
});
results.push(['尖角和卡片是同一块玻璃', shape.裁形.startsWith('path(') && shape.玻璃高 > shape.卡片高, JSON.stringify(shape)]);
// 所有内容靠同一条左边线：名字、小字、状态、在做什么、按钮的左边对齐
const lefts = await p.evaluate(() => ['.name b', '.sub', '.state .dot', '.doing', '.go'].map((q) => Math.round(document.querySelector(`#bubble ${q}`).getBoundingClientRect().left)));
results.push(['内容靠同一条左边线', new Set(lefts).size === 1, JSON.stringify(lefts)]);
// 上下留白一样：卡片顶到名字顶、按钮底到卡片底
const pads = await p.evaluate(() => {
  const b = document.getElementById('bubble').getBoundingClientRect();
  const top = document.querySelector('#bubble .name').getBoundingClientRect().top - b.top;
  const btn = [...document.querySelectorAll('#bubble .go, #bubble .ghost-s')].at(-1).getBoundingClientRect();
  return [Math.round(top), Math.round(b.bottom - btn.bottom)];
});
results.push(['上下留白一样', Math.abs(pads[0] - pads[1]) <= 1, JSON.stringify(pads)]);
await p.screenshot({ path: `${S}/截图/卡片-平时.png` });
{ const b = await p.locator('#bubble').boundingBox(); await p.screenshot({ path: `${S}/截图/卡片-近看.png`, clip: { x: b.x - 30, y: b.y - 20, width: b.width + 60, height: b.height + 70 } }); }
results.push(['没有报错', errors.length === 0, errors.join(' | ')]);
for (const [n, ok, v] of results) console.log(`${ok ? '通过' : '失败'}  ${n}  ${v}`);
await browser.close();
process.exit(results.every((r) => r[1]) ? 0 : 1);
