import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const errs = [];
// 电脑：点等我处理里的 Codex 1
let p = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(2500);
await p.evaluate(() => { window.__office.crew.demo = false; });
await p.click('[data-sec="waiting"] [data-name="Codex 1"]');
await p.waitForTimeout(6000);
await p.screenshot({ path: `${S}/截图/面板-点等你.png` });
// 卡片里把它改成在干活：等我处理里应该少一个、流水多一条
await p.click('#card [data-s="working"]');
await p.waitForTimeout(400);
console.log('desktop', JSON.stringify(await p.evaluate(() => ({
  waiting: [...document.querySelectorAll('[data-sec="waiting"] [data-name]')].map((e) => e.dataset.name),
  log0: document.querySelector('[data-sec="activity"] .log')?.innerText.replace(/\s+/g, ' '),
  cardState: document.querySelector('#card .state')?.innerText,
  stats: document.getElementById('stats').innerText.replace(/\s+/g, ' '),
}))));
// 点楼层 8F：右栏换成 8F 成员
await p.click('[data-view="papyrus-next"]');
await p.waitForTimeout(300);
console.log('floor', await p.evaluate(() => document.querySelector('[data-sec="members"] h2').innerText + ' | ' + document.getElementById('floorTitle').innerText + ' | ' + document.querySelectorAll('[data-sec="members"] [data-name]').length));
await p.click('#btnDebug'); await p.waitForTimeout(300);
await p.screenshot({ path: `${S}/截图/面板-8F和调试.png` });
await p.close();
// 手机
p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3000);
await p.screenshot({ path: `${S}/截图/面板-手机.png` });
await p.tap('#sheetTabs [data-tab="members"]'); await p.waitForTimeout(800);
await p.screenshot({ path: `${S}/截图/面板-手机-展开.png` });
await p.tap('[data-sec="members"] [data-name="Claude 3"]'); await p.waitForTimeout(6000);
await p.screenshot({ path: `${S}/截图/面板-手机-卡片.png` });
console.log('errors', errs);
await browser.close();
