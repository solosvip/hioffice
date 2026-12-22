import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(4000);
await p.evaluate(() => { window.__office.crew.demo = false; });
const info = () => p.evaluate(() => {
  const t = (q) => [...document.querySelectorAll(q)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());
  const tops = ['#hudTop .title', '#stats', '.live-pill'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().top));
  return { 顶边: tops, 统计: t('#stats .stat'), 在等你: t('[data-sec="need"] .need b'), 计划条: t('.plan-bar')[0], 本层: t('.fl-sub span') };
});
console.log(JSON.stringify(await info(), null, 1));
await p.screenshot({ path: `${S}/截图/计划-0.png`, timeout: 180000 });
await p.click('.plan-bar');
await p.waitForTimeout(1200);
console.log('展开', await p.evaluate(() => ({ 项: [...document.querySelectorAll('.pl-item')].map((li) => `${li.dataset.s}${li.dataset.open === 'true' ? '·开' : ''} ${li.querySelector('.pl-title').textContent}`), 等你: [...document.querySelectorAll('.pl-ask b')].map((b) => b.textContent) })));
await p.screenshot({ path: `${S}/截图/计划-1展开.png`, timeout: 180000 });
// 从计划里点「查看」→ 主控
await p.click('.pl-ask:has(b:text-is("主控")) .go');
await p.waitForTimeout(2500);
console.log('对话框', await p.evaluate(() => ({ 谁: document.querySelector('#ask .who b').textContent, 位置: document.querySelector('.ask-crumb').textContent.replace(/\s+/g, ' ').trim(), 计划藏起: getComputedStyle(document.getElementById('plan')).display })));
await p.screenshot({ path: `${S}/截图/计划-2对话框.png`, timeout: 180000 });
await p.fill('.ask-reply textarea', '选 B，第一版就做回复');
await p.keyboard.press('Enter');
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1500);
// 再答 Claude 3 的确认，第 4 项就没有等你的了 → 过一会儿做完
await p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need')].find((r) => r.querySelector('b').textContent === 'Claude 3').querySelector('.go').click());
await p.waitForTimeout(2500);
const fr = p.frameLocator('#ask iframe');
await fr.locator('.opt.pick button').click();
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1500);
console.log('答完两件', await p.evaluate(() => { const it = window.__office.board.floor('hioffice').plan.items[3]; return { 状态: it.status, 定过: it.decisions.map((d) => `${d.text}${d.to ? '→' + d.to : ''}`) }; }));
await p.waitForTimeout(11000);
console.log('过一会儿', await p.evaluate(() => ({ 第4项: window.__office.board.floor('hioffice').plan.items[3].status, 第5项: window.__office.board.floor('hioffice').plan.items[4].status, 提示: document.getElementById('notice').textContent.trim(), 计划条: document.querySelector('.plan-bar').textContent.replace(/\s+/g, ' ').trim() })));
// 8F：答 CI → 过一会儿来下一件（导出），页面先整理中
await p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need')]
  .find((r) => r.querySelector('b').textContent === 'papyrus-next-10').querySelector('.go').click());
await p.waitForTimeout(6000);
await p.frameLocator('#ask iframe').locator('.opt.pick button:text-is("就用测试机")').click();
console.log('倒数', await p.evaluate(() => document.querySelector('.ask-sending .txt').textContent));
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(9000);
console.log('8F 下一件', await p.evaluate(() => {
  const m = window.__office.board.member('papyrus-next', 'papyrus-next-10');
  return { 状态: m.status, 页面: m.ask?.page, 第几项: m.ask?.item };
}));
await p.waitForTimeout(5000);
console.log('8F 页面好了', await p.evaluate(() => window.__office.board.member('papyrus-next', 'papyrus-next-10').ask?.page));
console.log('在等你', await p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need b')].map((b) => b.textContent)));
console.log('errors', errs);
await browser.close();
