import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
for (const [w, h, tag] of [[2040, 1300, '你的屏']]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3500);
  // 让一个人出错，弹提醒条
  await p.evaluate(() => { const c = window.__office.crew; c.demo = false; c.setStatus(c.members[1], 'error'); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const b = (q) => document.querySelector(q)?.getBoundingClientRect();
    const mid = (x) => x ? Math.round((x.left + x.right) / 2) : null;
    const L = b('.col-left'), R = b('.col-right');
    return { 中间区中线: Math.round((L.right + R.left) / 2), 顶部胶囊中线: mid(b('#stats')), 提醒条中线: mid(b('#notice')), 提醒条显示: !document.getElementById('notice').hidden,
      右栏第一块: document.querySelector('.col-right > .card-p')?.dataset.sec, 左栏第一块: document.querySelector('.col-left > .card-p')?.dataset.sec };
  });
  console.log(tag, JSON.stringify(r), 'errors', errs);
  if (tag !== '手机') {
    await p.click('[data-sec="locks"] .fold-h');
    await p.hover('[data-sec="locks"] .fold-h');
    await p.waitForTimeout(800);
  }
  await p.screenshot({ path: `${S}/截图/布局3-${tag}.png` });
  await p.close();
}
await browser.close();
