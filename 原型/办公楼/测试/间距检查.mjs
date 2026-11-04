import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
for (const [w, h, tag] of [[1440, 860, '电脑'], [390, 844, '手机']]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => {
    const b = (q) => document.querySelector(q)?.getBoundingClientRect();
    const t = b('#hudTop .title'), c = [...document.querySelectorAll('.col-left > .card-p')].map((e) => e.getBoundingClientRect()).filter((x) => x.height);
    const R = document.querySelector('.col-right > .card-p')?.getBoundingClientRect();
    return { 标题底: t.bottom, 左栏第一张顶: c[0]?.top, 卡片间距: c[1] ? c[1].top - c[0].bottom : null, 右栏顶: R?.top, topH: getComputedStyle(document.documentElement).getPropertyValue('--top-h') };
  });
  console.log(tag, JSON.stringify(r), 'errors', errs);
  await p.screenshot({ path: `${S}/截图/间距-${tag}.png` });
  if (tag === '电脑') {
    // 拉近看幕墙顶部
    await p.evaluate(() => { const o = window.__office; o.crew.demo = false; o.focusOn({ x: 1.5, y: 2.4, z: -4.2 }); });
    await p.waitForTimeout(12000);
    await p.screenshot({ path: `${S}/截图/幕墙顶.png` });
  }
  await p.close();
}
await browser.close();
