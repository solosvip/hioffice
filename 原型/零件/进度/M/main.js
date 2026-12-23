// M · 围坐看进度：左边是会场（组长们围坐一圈，人走法照拍板），右边是侧栏（方案 D 的）。
// 侧栏平时是「全部」；点哪组（侧栏卡片、圈里的组长或他的座位牌），这组组长走上中间的台子，侧栏换成这组的项目看板。
// 不会自己换人（用户 11-07：不轮流发言，点哪个看哪个）。看板上点「← 全部 7 组」或按 Esc：台上的人走回座位，侧栏回到全部。
// 有人冒出要你定的事，他在座位上举手，不抢台。
import { 怎么排 } from './版式.js';
import { mountShell } from './shell.js';
import { createModel } from './model.js';
import { 画板 } from './画法.js';
import { createSide } from './侧栏.js';
import { refresh } from './侧栏数据.js';
import { createWorkLog } from './工时.js';
import { createWaits } from './在等你.js';
import { createLook } from './查看.js';
import { mountPolish } from '../../调一调.js';

const model = createModel();
let meeting = null; // 会场在下面装；版式回调可能比它早
const shell = mountShell({ title: 'M · 围坐看进度', model, onSize: (s) => layout(s) }), { board, toast } = shell;
board.innerHTML = `<div id="people"></div><aside id="content" class="side" aria-live="polite"></aside><button class="open-side">概况</button>`;
const sideEl = board.querySelector('#content');

meeting = await 画板(board.querySelector('#people'), model, { // 标准画小人、极简铺长河，和真数据那页一样换
  画法: shell.look, 给: { onPick: (id) => open(id), 会场: { headroom: 64, roof: { bottom: 92, wide: 520 } } }, // 顶上让开「在等你」那一叠（在等你.css）
  换了(画法) { board.dataset.draw = 画法; },
});
const views = refresh([], model.groups);
const log = createWorkLog(); log.sync(views);
const side = createSide(sideEl, views, { onSelect: (id) => (id ? open(id) : close()), onLook: (id) => look(id), onHover: (id) => meeting.eager(id), log });
const waits = createWaits(board, { onOpen: (id) => look(id), onNext: (id) => look(id) });
const redraw = () => { refresh(views, model.groups); log.sync(views); side.render(); waits.sync(model.groups); };

// —— 格子：宽的左右摆，方和竖上下摆；又小又矮时侧栏收起来，点「概况」才浮出来（D 的做法） ——
function layout({ w, h, side, lay, look }) {
  board.dataset.layout = 怎么排({ w, h, side, lay });
  meeting?.换(look);
  requestAnimationFrame(() => meeting?.frame());
}
board.querySelector('.open-side').onclick = () => board.classList.toggle('side-open');

// —— 点哪组看哪组 ——
const onStage = () => meeting.speaker;
// 打开一组的项目看板：他直线走上台，台上原来的走回座位
function open(id) {
  meeting.setSpeaker(id);
  side.show(id);
  board.classList.add('side-open');
  if (window.self !== window.top) window.parent.postMessage({ 早会: '看组' }, '*'); // 嵌着、右边正翻着别的：外面那一页翻回来，好看这一组
}
// 回到「全部」：台上的人回座位，台上空着
function close() {
  meeting.setSpeaker(null);
  side.show(null);
}
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || panel?.current || !shell.ownEsc) return; // 查看面板开着：Esc 先关面板（面板自己管）；外面右边翻着别的页：先归外面
  if (onStage()) { e.preventDefault(); close(); } else board.classList.remove('side-open');
});

// —— 在等你：顶上一叠，点了在叠的下面弹出查看面板；这组组长同时上台、侧栏换成这组的看板 ——
// 面板摆在会场那块里、叠的下面（左右各让 16，底下让 12）
function bounds() {
  const r = board.querySelector('#people').getBoundingClientRect(), w = waits.el.getBoundingClientRect();
  document.documentElement.style.setProperty('--ask-bottom', `${Math.max(12, innerHeight - r.bottom + 12)}px`);
  return { left: r.left, right: r.right, top: (waits.el.hidden ? r.top : w.bottom) + 8 };
}
const panel = createLook({
  model, bounds,
  // 回复了：这件从叠里飞走，接着打开下一件，挨个处理
  onSend(id, text) {
    model.answer(id, text);
    const next = waits.order[0];
    if (next) look(next);
  },
  onGo: () => toast('原型里还不能切分屏：接上汇总程序后，「切过去」会直接切到它的 Rex 分屏'),
  onClose: () => waits.opened(null),
});
function look(id) {
  waits.front(id);
  if (onStage() !== id) open(id);
  panel.open(id);
  waits.opened(id);
}

// —— 有进展：那组的人有反应、侧栏「刚刚」多一条；冒出要你定的事，他举手 ——
// 只写这组做了什么；侧栏「刚刚」自己摆楼层和组名，飘字前面加上
const SAY = {
  step: (g) => g.now,
  finish: (g, e) => `「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `举手：「${g.need.q}」要你定`,
  answer: (g, e) => `你定了「${e.text}」`,
};
model.on((e) => {
  if (e.kind === 'roster') return onRoster();
  const g = model.byId(e.id);
  if (e.kind === 'need' && e.id !== onStage()) meeting.raise(e.id);
  if (e.kind === 'finish') meeting.cheer(e.id);
  meeting.syncAll();
  const said = SAY[e.kind](g, e);
  side.push(g.id, said, e.kind);
  redraw();
  toast(`${g.floor} ${g.name}：${said}`);
});
// 「几分钟前」「多久没动」随时间走
setInterval(() => { meeting.syncAll(); redraw(); }, 20000);

// —— 在工作的组变了：会场重新排座位；台上那组今天不在了，就回到全部 ——
function onRoster() {
  const was = onStage();
  meeting.syncRoster();
  redraw();
  if (panel.current && !model.groups.some((g) => g.id === panel.current)) panel.close();
  if (was && !model.groups.some((g) => g.id === was)) close();
  else if (was) side.show(was);
}

// 「调一调」：演示几个组在工作（1～4 组排一排，5 组以上围成一圈）
mountPolish('进度', [{
  key: '组数', title: '今天有几个组在工作', note: '演示用：1～4 组排一排，5 组以上围成一圈；其余的算今天没开工',
  value: String(model.all.length),
  choices: model.all.map((_, i) => ({ v: String(i + 1), label: `${i + 1} 组` })),
  apply: (v) => model.setWorking(Number(v)),
}, {
  // 用户 11-07：在等你那一叠，后面几张从上沿露多少、一张比一张缩多少
  key: '叠法', title: '「在等你」后面几张露多少', note: '最前一张最大，后面的从上沿露出一条边，一张比一张小',
  value: 'b',
  choices: [['a', '露 6 · 缩 4%', 6, 0.04], ['b', '露 8 · 缩 5%', 8, 0.05], ['c', '露 10 · 缩 7%', 10, 0.07]].map(([v, label, peek, shrink]) => ({ v, label, peek, shrink })),
  apply(v) { waits.tune(this.choices.find((c) => c.v === v)); },
}, {
  // 用户 11-07：侧栏几块空着时什么样平时看不到，在这里点出来挑（演示，只改侧栏显示，不动数据）
  key: '空着', title: '演示：侧栏哪几块空着', note: '「全都空」里也包括点进一组后的「最近进展」（点左边的组长进看板看）',
  value: 'none',
  choices: [['none', '都不空'], ['you', '在等你'], ['move', '往前走'], ['recent', '刚刚'], ['all', '全都空']].map(([v, label]) => ({ v, label })),
  apply: (v) => side.tune({ empty: { none: [], all: ['you', 'stall', 'move', 'recent', 'done'] }[v] ?? [v] }),
}, {
  key: '往前走空着', title: '「往前走」空着时说什么', note: '这时每一组不是在等你、就是停住了',
  value: 'a',
  choices: [['a', '暂时没有', {}], ['b', '都在等你或停住了', {}], ['c', '橙色·都在等你或停住了', { warn: true }], ['d', '橙色·都要你看一眼', { warn: true }]]
    .map(([v, label, o]) => ({ v, label, move: { text: label.replace('橙色·', ''), ...o } })),
  apply(v) { side.tune({ move: this.choices.find((c) => c.v === v).move }); },
}, {
  key: '刚刚空着', title: '「刚刚」空着时什么样', note: '早上刚开工、还没发生任何事的时候',
  value: 'a',
  choices: [['a', '收成一行·今天还没有动静', true], ['b', '收成一行·还没有新鲜事', true], ['c', '留着白卡·今天还没有动静', false]]
    .map(([v, label, row]) => ({ v, label, recent: { text: label.split('·')[1], row } })),
  apply(v) { side.tune({ recent: this.choices.find((c) => c.v === v).recent }); },
}]);

meeting.换(shell.look); // 上面几样还在装的时候就拨过开关了
side.show(null); // 一打开：台上空着，侧栏是全部
waits.sync(model.groups);

// 测试脚本用
window.__m = { model, get meeting() { return meeting.现; }, 画板: meeting, side, open, close, waits, panel, look };
