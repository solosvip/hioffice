// 进度右侧栏几块空着时：每一块要么有内容、要么有一句话，不能只剩一个空框（起因 11-07：「刚刚」空着时只剩一块空灰底）。
// 用「调一调」那个演示开关（side.tune）挨个让几块变空来查。先开预览（README），在仓库根目录运行：node 原型/我的办公室/测试/侧栏空着.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E6%88%91%E7%9A%84%E5%8A%9E%E5%85%AC%E5%AE%A4/%E8%BF%9B%E5%BA%A6/index.html';
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
await p.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } }); // 停掉自动换人
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
// 总览里每一块：有卡片 / 有「刚刚」的条目，或者有一句话
const look = () => p.evaluate(() => [...document.querySelectorAll('.side .col')].map((c) => ({
  name: c.querySelector('h3 b').textContent, empty: c.hasAttribute('data-empty'),
  items: c.querySelectorAll('.card, .news li:not(.quiet)').length, say: c.querySelector('.none, .quiet')?.textContent.trim() ?? '',
})));
const ROW = { text: '今天还没有动静', row: true }, CARD = { text: '今天还没有动静', row: false };
for (const [mode, t] of [['都不空', { empty: [] }], ['全都空·刚刚收成一行', { empty: ['you', 'stall', 'move', 'recent'], recent: ROW }], ['全都空·刚刚留着白卡', { empty: ['you', 'stall', 'move', 'recent'], recent: CARD }],
  ['往前走空着·橙色', { empty: ['move'], move: { text: '都在等你或停住了', warn: true } }]]) {
  await p.evaluate((t) => { window.__m.side.tune(t); window.__m.side.show(null); }, t);
  const cols = await look();
  const blank = cols.filter((c) => !c.items && !c.say).map((c) => c.name);
  check(cols.length === 4 && !blank.length, `${mode}：4 块都有内容或一句话`, blank.length ? `空框：${blank.join('、')}` : '');
  if (t.empty.length) {
    const want = { you: '在等你', stall: '停住了', move: '往前走', recent: '刚刚' };
    const wrong = t.empty.map((k) => cols.find((c) => c.name === want[k])).filter((c) => c.items);
    check(!wrong.length, `${mode}：要空的几块没有卡片`, wrong.map((c) => c.name).join('、'));
  }
  if (t.move?.warn) check(await p.evaluate(() => !!document.querySelector('.col[data-col="move"] .none[data-warn] svg')), `${mode}：「往前走」那句是橙色带「!」`);
}
// 详情里「最近做完」空着：有一句话
await p.evaluate(() => { window.__m.side.tune({ empty: ['done'] }); window.__m.side.show(window.__m.model.groups[0].id); });
const done = await p.evaluate(() => { const h = [...document.querySelectorAll('.side section h3')].find((x) => x.textContent === '最近做完'); return h?.nextElementSibling?.textContent.trim() ?? ''; });
check(done === '还没做完过一项', '详情：「最近做完」空着时写「还没做完过一项」', done);
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(bad ? 1 : 0);
