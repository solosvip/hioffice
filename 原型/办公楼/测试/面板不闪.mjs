import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(4000);
await p.evaluate(() => document.querySelector('.plan-bar').click());
await p.waitForTimeout(800);
const r = await p.evaluate(async () => {
  const panel = document.querySelector('.plan-panel');
  panel.__mark = 1;
  const enter = panel.classList.contains('enter');
  const list = document.querySelector('.pl-list'); list.scrollTop = 80; const set = list.scrollTop;
  const B = window.__office.board;
  const f = B.floor(B.current);
  // 模拟一阵状态变化：没在问你的人来回切状态，每次都通知一遍
  let n = 0;
  for (const m of f.members.filter((m) => !m.ask)) for (const st of ['idle', 'working', 'idle', 'working']) { m.status = st; B.emit(); n++; }
  const same = document.querySelector('.plan-panel') === panel && panel.__mark === 1;
  // 计划真的变了：记一条决定
  f.plan.items[3].decisions.push({ at: Date.now(), text: '测试决定', to: '主控' }); B.emit();
  const p2 = document.querySelector('.plan-panel');
  return { 点开有动画: enter, 通知次数: n, 状态变化后还是同一块: same, 计划变了重画: p2 !== panel, 重画后没动画: !p2.classList.contains('enter'), 设的滚动: set, 滚动保住: document.querySelector('.pl-list').scrollTop, 新决定显示: p2.textContent.includes('测试决定') };
});
console.log(r, 'errors', errs);
await b.close();
