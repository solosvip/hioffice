import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const errs = [];
const shot = (p, n) => p.screenshot({ path: `${S}/截图/面板2-${n}.png` });
const q = (p, f) => p.evaluate(f);
let p = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3000);
await q(p, () => { window.__office.crew.demo = false; });
await shot(p, '开场');
// 点「需要你」里的 Codex 1：镜头飞过去，气泡跟着它
await p.click('[data-sec="need"] .hit[data-name="Codex 1"]');
await p.waitForTimeout(9000);
await shot(p, '点需要你');
await p.click('#bubble [data-s="working"]'); await p.waitForTimeout(400);
console.log('换状态后', JSON.stringify(await q(p, () => ({
  need: [...document.querySelectorAll('[data-sec="need"] .hit')].map((e) => e.dataset.name),
  bubble: document.querySelector('#bubble .state')?.innerText,
  big: document.querySelector('.fl-big').innerText,
}))));
// 有人开始等你：顶上弹提醒
await q(p, () => { const c = window.__office.crew; c.setStatus(c.byName('Codex 2'), 'waiting'); });
await p.waitForTimeout(600);
await shot(p, '提醒');
console.log('提醒', await q(p, () => document.getElementById('notice').innerText.replace(/\s+/g, ' ')));
// 别的楼层的人「切过去」：气泡贴着那一行 + 提示还不能切
await p.click('[data-go][data-name="histyle-next-codex-3"]'); await p.waitForTimeout(600);
await shot(p, '切过去别层');
console.log('切过去', await q(p, () => ({ hint: document.getElementById('notice').innerText, bubble: document.querySelector('#bubble b')?.innerText })));
// 展开已完成，点 8F
await p.click('[data-sec="finished"] [data-fold]');
await p.click('[data-view="histyle-next"]'); await p.waitForTimeout(400);
console.log('8F', await q(p, () => document.querySelector('.fl-name').innerText + ' | ' + document.querySelector('.fl-big').innerText));
await shot(p, '8F');
await p.close();
p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3000);
await shot(p, '手机');
await p.tap('#sheetTabs [data-tab="floor"]'); await p.waitForTimeout(800);
await shot(p, '手机-本层');
await p.tap('[data-sec="floor"] [data-name="Claude 3"]'); await p.waitForTimeout(1500);
await shot(p, '手机-气泡');
console.log('errors', errs);
await browser.close();
