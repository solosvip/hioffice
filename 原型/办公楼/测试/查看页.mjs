import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(3500);
await p.evaluate(() => { window.__office.crew.demo = false; });
const need = () => p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need b')].map((b) => b.textContent));
console.log('在等你', await need());
await p.screenshot({ path: `${S}/截图/查看-0列表.png`, timeout: 180000 });
// 1. 点主控那一行 → 打开 CI 页
await p.click('[data-sec="need"] .need:has(b:text-is("histyle-next-10")) .go');
await p.waitForTimeout(2500);
const st = await p.evaluate(() => { const a = document.getElementById('ask'); const r = a.getBoundingClientRect(); return { 开着: !a.hidden, 谁: a.querySelector('.who b').textContent, 小字: a.querySelector('.who small').textContent, 按钮: a.querySelector('[data-send]').textContent, 左: Math.round(r.left), 右: Math.round(r.right), 宽: Math.round(r.width) }; });
console.log('打开', JSON.stringify(st));
await p.screenshot({ path: `${S}/截图/查看-1CI页.png`, timeout: 180000 });
// 2. 页面里点推荐选项 → 出现倒数条
const fr = p.frameLocator('#ask iframe');
await fr.locator('.opt.pick button').click();
console.log('倒数条', await p.evaluate(() => document.querySelector('.ask-sending .txt').textContent));
// 3. 撤回
await p.evaluate(() => document.querySelector('[data-undo]').click());
console.log('撤回后对话框还开着', await p.evaluate(() => !document.getElementById('ask').hidden && document.querySelector('.ask-sending').hidden));
// 4. 自己写一句，马上发
await p.fill('.ask-reply textarea', '用云端吧，时间不够我再想办法');
await p.keyboard.press('Enter');
await p.screenshot({ path: `${S}/截图/查看-2倒数.png`, timeout: 180000 });
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1200);
const after = await p.evaluate(() => { const b = window.__office.board; const m = b.member('histyle-next', 'histyle-next-10'); return { 状态: m.status, 问题清了: m.ask === null, 流水: b.activity[0].text, 对话框关了: document.getElementById('ask').hidden, 提示: document.getElementById('notice').textContent.trim() }; });
console.log('发出后', JSON.stringify(after));
console.log('在等你', await need());
// 5. 页面还没做好的：codex-3
await p.click('[data-sec="need"] .need:has(b:text-is("histyle-next-codex-3")) .go');
await p.waitForTimeout(1500);
console.log('没做好的', await p.evaluate(() => ({ 提示: document.querySelector('.ask-wait').textContent, 原话开头: document.querySelector('.ask-raw .txt').textContent.slice(0, 20), 整理后可点: !document.querySelector('[data-mode="page"]').disabled })));
await p.screenshot({ path: `${S}/截图/查看-3原话.png`, timeout: 180000 });
// 6. 其他几页截图
for (const n of ['histyle-next-codex-2', 'Claude 3', 'Codex 1']) {
  await p.click(`[data-sec="need"] .need:has(b:text-is("${n}")) .go`);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${S}/截图/查看-页-${n}.png`, timeout: 180000 });
}
await p.keyboard.press('Escape');
console.log('Esc 关', await p.evaluate(() => document.getElementById('ask').hidden));
await p.close();
// 手机
const q = await browser.newPage({ viewport: { width: 390, height: 844 } });
q.on('pageerror', (e) => errs.push('手机 ' + e.message));
await q.goto(PAGE, { timeout: 90000 }); await q.waitForTimeout(3500);
await q.click('[data-sec="need"] .need .go');
await q.waitForTimeout(2500);
await q.screenshot({ path: `${S}/截图/查看-手机.png`, timeout: 180000 });
console.log('errors', errs);
await browser.close();
