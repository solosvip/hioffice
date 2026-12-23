// 进度（围坐看进度）顶上「在等你」那一叠（用户 11-07）：几件就叠几张、最前一张最大、后面的从上沿露出一条边一张比一张小；
// 点它打开查看面板（在叠的下面），这组组长同时上台、侧栏换成这组的看板；「下一个」只有一件以上才有；回复了这张飞走、接着开下一件；
// 侧栏看板里的「查看」打开同一个面板；圆点和名字同一行，查看页放不下时有滚动条。先开预览（README），在仓库根目录运行：node 原型/零件/测试/在等你.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E9%9B%B6%E4%BB%B6/%E8%BF%9B%E5%BA%A6/M/index.html?embed&bare&nopolish';
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
await p.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } }); // 停掉演示的进展
await p.waitForTimeout(600);
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const state = () => p.evaluate(() => {
  const { waits, panel, meeting, model } = window.__m, R = (e) => e.getBoundingClientRect();
  const cards = [...document.querySelectorAll('.w-card:not(.out)')].map((c) => ({ id: c.dataset.id, front: c.hasAttribute('data-front'), r: R(c), z: +c.style.zIndex,
    go: !c.querySelector('[data-open]').hidden, next: !c.querySelector('[data-next]').hidden }));
  const ask = document.getElementById('ask');
  return { order: waits.order, cards, open: panel.current, sp: meeting.speaker, side: document.querySelector('.side').dataset.mode === 'group' ? document.querySelector('.side .pb-head h2').firstChild.textContent : null,
    want: model.groups.filter((g) => g.need).sort((a, b) => a.need.since - b.need.since).map((g) => g.id), names: Object.fromEntries(model.groups.map((g) => [g.id, g.name])),
    ask: ask.hidden ? null : R(ask), people: R(document.querySelector('#people')), stack: R(waits.el) };
});

let s = await state();
check(s.order.join() === s.want.join() && s.order.length >= 3, '一叠的顺序：等得最久的在最前', s.order.join(' '));
const [f, ...back] = s.cards.sort((a, b) => b.z - a.z);
check(f.front && back.every((c, i) => c.r.top < (i ? back[i - 1].r.top : f.r.top) - 2), '后面的几张从上沿露出一条边，一张比一张靠上', [f, ...back].map((c) => Math.round(c.r.top)).join('、'));
check(back.every((c, i) => c.r.width < (i ? back[i - 1].r.width : f.r.width) - 2), '一张比一张小（近大远小）', [f, ...back].map((c) => Math.round(c.r.width)).join('、'));
const mid = (r) => r.left + r.width / 2;
check(Math.abs(mid(s.stack) - mid(s.people)) < 2 && s.stack.top - s.people.top < 30, '摆在会场那块的顶上正中', `${Math.round(mid(s.stack))} / ${Math.round(mid(s.people))}`);
check(f.go && !f.next, '面板没开时：最前那张写「查看」');

// 点最前那张：面板在叠的下面弹出来，这组上台、侧栏是这组
const first = s.order[0];
await p.click('.w-card[data-front] .w-tx'); await p.waitForTimeout(400);
s = await state();
check(s.open === first && s.sp === first && s.side === s.names[first], '点它：打开这件的查看面板，这组组长上台，侧栏换成这组的看板', `${s.open} ${s.sp} ${s.side}`);
check(s.ask && s.ask.top >= s.stack.bottom && s.ask.left >= s.people.left && s.ask.right <= s.people.right + 1, '面板在叠的下面、会场那块里面', s.ask ? `${Math.round(s.ask.top)} ≥ ${Math.round(s.stack.bottom)}` : '没开');
check(s.cards.find((c) => c.front).next && !s.cards.find((c) => c.front).go, '面板开着：最前那张写「下一个」');
// 圆点和名字在同一行（用户 11-07：原来圆点在两行中间）：一叠最前那张、面板顶上那行
const dots = await p.evaluate(() => [['.w-card[data-front] .dot', '.w-card[data-front] .w-tx b'], ['#ask .ask-h > .dot', '#ask .who b']].map(([d, n]) => {
  const a = document.querySelector(d).getBoundingClientRect(), b = document.querySelector(n).getBoundingClientRect(); return Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2); }));
check(dots.every((d) => d < 2), '橙色圆点和名字在同一行（一叠最前那张、面板顶上）', dots.map((d) => d.toFixed(1)).join('、'));

// 下一个：这件挪到最后，开下一件
await p.click('.w-card[data-front] [data-next]'); await p.waitForTimeout(400);
const s2 = await state();
check(s2.order.at(-1) === first && s2.open === s2.order[0] && s2.sp === s2.order[0], '「下一个」：这件挪到最后，打开下一件（组长、侧栏跟着换）', s2.order.join(' '));

// 自己写几句回复：发出（不等倒数）→ 这张飞走，接着开下一件
const answered = s2.open;
await p.fill('#ask textarea', '按推荐来'); await p.keyboard.press('Enter'); await p.click('#ask [data-now]'); await p.waitForTimeout(500);
const s3 = await state();
check(!s3.order.includes(answered) || s3.order.at(-1) === answered, '回复了：这件从叠里拿掉（它接着有下一件要问的，排到最后）', s3.order.join(' '));
check(s3.open === s3.order[0] && s3.sp === s3.order[0], '回复完自动打开下一件，挨个处理', `${s3.open}`);

// 一直回复到只剩一件：没有「下一个」
for (let i = 0; i < 6 && (await state()).order.length > 1; i++) {
  await p.fill('#ask textarea', '好'); await p.keyboard.press('Enter'); await p.click('#ask [data-now]'); await p.waitForTimeout(450);
}
const s4 = await state();
check(s4.order.length === 1 && !s4.cards.find((c) => c.front).next, '只剩一件：没有「下一个」', `${s4.order.length} 件`);
// Esc 先关面板，看板还在
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
const s5 = await state();
check(!s5.open && s5.sp && s5.side, 'Esc：先关面板，台上的人和侧栏看板还在', `${s5.sp} ${s5.side}`);
// 侧栏看板里的「查看」：打开同一个面板
await p.evaluate((id) => window.__m.open(id), s5.order[0]); await p.waitForTimeout(200);
await p.click('.side .pb-need .go'); await p.waitForTimeout(300);
const s6 = await state();
check(s6.open === s5.order[0], '侧栏看板里的「查看」：在会场那块打开同一个面板', s6.open);
// 最后一件也回复了：一叠收起、面板关上
await p.fill('#ask textarea', '好'); await p.keyboard.press('Enter'); await p.click('#ask [data-now]'); await p.waitForTimeout(500);
const s7 = await state();
check(!s7.order.length && !s7.open && await p.evaluate(() => window.__m.waits.el.hidden), '都回复完了：一叠收起，面板关上');
// 查看页放不下时：能往下滚，右边一条滚动条看得见、能拖（另开一页，打开有查看页的 papyrus-next）
const q = await browser.newPage({ viewport: { width: 1500, height: 900 } });
q.on('pageerror', (e) => errs.push(e.message));
await q.goto(PAGE); await q.waitForFunction(() => window.__m); await q.evaluate(() => window.__m.look('papyrus')); await q.waitForTimeout(1500);
const fr = q.frames().find((x) => x.url().includes('/asks/ci.html'));
const sb = fr && await fr.evaluate(() => { const e = document.scrollingElement, bar = document.querySelector('.sbar'); return { long: e.scrollHeight > innerHeight + 1, shown: !!bar && !bar.hidden, t: bar?.firstChild.getBoundingClientRect().toJSON() }; });
let dragged = 0;
if (sb?.shown) { const box = await (await q.$('#ask iframe')).boundingBox(), x = box.x + sb.t.left + 3, y = box.y + sb.t.top + 10;
  await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(x, y + 120, { steps: 4 }); await q.mouse.up(); dragged = await fr.evaluate(() => document.scrollingElement.scrollTop); }
check(sb && sb.long && sb.shown && dragged > 0, '查看页放不下时：右边一条滚动条看得见，拖它能往下滚（用户 11-07）', sb ? `内容${sb.long ? '放不下' : '放得下'}，滚动条${sb.shown ? '有' : '没有'}，拖了 ${Math.round(dragged)}px` : '没找到查看页');
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(bad ? 1 : 0);
