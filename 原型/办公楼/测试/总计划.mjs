// 总计划走一遍：展开 → 从计划里点「查看」答两件 → 那一项过一会儿做完 → 答 8F 的 CI，下一件先整理中、再出页面。
// 自己开一个只读的静态服务（端口随机），不用开预览：node 原型/办公楼/测试/总计划.mjs
// 页面里的事靠「等到它真的发生」，不数秒：机器忙的时候数秒不够，点早了答题网页还没加载完，点的那一下会白点
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
// 有显卡就用显卡画（和别的几份一样）：原来强制用处理器画 3D，机器忙时一帧要好几秒，点击和截图都超时
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const ROOT = normalize(`${S}/../..`); // 原型/
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  const file = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const PAGE = `http://127.0.0.1:${server.address().port}/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html`;
mkdirSync(`${S}/截图`, { recursive: true });
let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(180000); // 机器很忙时一帧都要等很久，宁可多等，别当成坏了
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(PAGE);
await p.waitForFunction(() => window.__office?.board.floors.length > 0 && document.querySelector('.plan-bar'), null);
await p.waitForTimeout(1000);
await p.evaluate(() => { window.__office.crew.demo = false; });
// 答题网页在隔离框里：框的 load 到了，面板才认它发来的选择。记下最后一次加载完的是哪一页
await p.evaluate(() => { const f = document.querySelector('#ask iframe'); f.addEventListener('load', () => { f.dataset.ready = f.dataset.src; }); });
const until = (fn, arg) => p.waitForFunction(fn, arg);
const askReady = () => until(() => { const f = document.querySelector('#ask iframe'); return !!f.dataset.ready && f.dataset.ready === f.dataset.src; });
const sending = (text, timeout) => p.waitForFunction((t) => document.querySelector('.ask-sending .txt').textContent.includes(t), text, { timeout })
  .then(() => true, () => false);
// 点答题页里的选项。按钮常在框里看不见的下半截：自动滚过去后立刻点，量到的还是滚之前的位置，那一下落在框外面——没看到倒数就再点
const pick = async (selector, text) => {
  await askReady();
  for (let i = 0; i < 4; i++) {
    await p.frameLocator('#ask iframe').locator(selector).click();
    if (await sending(text, 5000)) return;
  }
  check(false, '点了 4 次都没发出去', selector);
};
const info = () => p.evaluate(() => {
  const t = (q) => [...document.querySelectorAll(q)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());
  const tops = ['#hudTop .title', '#stats', '.live-pill'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().top));
  return { 顶边: tops, 统计: t('#stats .stat'), 在等你: t('[data-sec="need"] .need b'), 计划条: t('.plan-bar')[0], 本层: t('.fl-sub span') };
});
console.log(JSON.stringify(await info(), null, 1));
await p.screenshot({ path: `${S}/截图/计划-0.png` });
await p.click('.plan-bar');
await p.waitForTimeout(1200);
console.log('展开', await p.evaluate(() => ({
  项: [...document.querySelectorAll('.pl-item')]
    .map((li) => `${li.dataset.s}${li.dataset.open === 'true' ? '·开' : ''} ${li.querySelector('.pl-title').textContent}`),
  等你: [...document.querySelectorAll('.pl-ask b')].map((b) => b.textContent),
})));
await p.screenshot({ path: `${S}/截图/计划-1展开.png` });
// 从计划里点「查看」→ 主控
await p.click('.pl-ask:has(b:text-is("主控")) .go');
await p.waitForTimeout(2500);
console.log('对话框', await p.evaluate(() => ({
  谁: document.querySelector('#ask .who b').textContent, 位置: document.querySelector('.ask-crumb').textContent.replace(/\s+/g, ' ').trim(),
  计划藏起: getComputedStyle(document.getElementById('plan')).display,
})));
await p.screenshot({ path: `${S}/截图/计划-2对话框.png` });
await p.fill('.ask-reply textarea', '选 B，第一版就做回复');
await p.keyboard.press('Enter');
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1500);
// 再答 Claude 3 的确认，第 4 项就没有等你的了 → 过一会儿做完
await p.click('[data-sec="need"] .need:has(b:text-is("Claude 3")) .go');
await p.waitForTimeout(2500);
await pick('.opt.pick button', 'Claude 3');
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1500);
const said = await p.evaluate(() => {
  const it = window.__office.board.floor('hioffice').plan.items[3];
  return { 状态: it.status, 定过: it.decisions.map((d) => `${d.text}${d.to ? '→' + d.to : ''}`) };
});
check(said.定过.includes('选 B，第一版就做回复→主控') && said.定过.some((t) => t.endsWith('→Claude 3')), '两件答复都记到第 4 项上', JSON.stringify(said.定过));
await until(() => window.__office.board.floor('hioffice').plan.items[3].status === 'done');
const later = await p.evaluate(() => {
  const items = window.__office.board.floor('hioffice').plan.items;
  return { 第4项: items[3].status, 第5项: items[4].status, 计划条: document.querySelector('.plan-bar').textContent.replace(/\s+/g, ' ').trim() };
});
check(later.第4项 === 'done' && later.第5项 === 'doing' && later.计划条.includes('4/8'), '过一会儿第 4 项做完、第 5 项开始', JSON.stringify(later));
// 8F：答 CI → 过一会儿来下一件（导出），页面先整理中
// 8F 那位按「他问的是 CI 那一页」找，组名人名不写进脚本
const ci = await p.evaluate(() => { const m = window.__office.board.all.find((x) => x.ask?.page === 'asks/ci.html'); return [m.floor, m.name]; });
// 下一件「整理中」只有几秒，机器忙时从外面去读会错过：在页面里每 50 毫秒记一次它问到哪一页了（定时器按到点先后跑，插不了队）
await p.evaluate((who) => {
  const seen = (window.__pages = []);
  setInterval(() => {
    const m = window.__office.board.member(...who), a = m?.ask;
    if (a && (!seen.length || seen.at(-1).页面 !== a.page)) seen.push({ 状态: m.status, 页面: a.page, 第几项: a.item });
  }, 50);
}, ci);
await p.click(`[data-sec="need"] .need:has(b:text-is("${ci[1]}")) .go`);
await pick('.opt.pick button:text-is("就用测试机")', `发给 ${ci[1]}`); // 倒数里写的是发出去的原话，不是按钮上的字，认收件人
console.log('倒数', await p.evaluate(() => document.querySelector('.ask-sending .txt').textContent));
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await until(() => window.__pages.length >= 3);
const [, next, made] = await p.evaluate(() => window.__pages);
check(next.状态 === 'waiting' && !next.页面 && next.第几项 === 3, '8F 答完 CI 接着来下一件，页面先整理中', JSON.stringify(next));
check(made.页面 === 'asks/export.html', '页面过一会儿做好', JSON.stringify(made));
const still = await p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need b')].map((b) => b.textContent));
check(still.length === 1 && still[0] === ci[1], '在等你只剩 8F 这一件', JSON.stringify(still));
check(!errs.length, '页面没有报错', errs.slice(0, 3).join(' | '));
await browser.close();
server.close();
console.log(bad ? `━━ ${bad} 条不对` : '━━ 全部通过');
process.exit(bad ? 1 : 0);
