// M · 早会上拍板：左边是会场（G 的早会，人走法照拍板），右边是方案 D 的侧栏。
// 组长们围坐一圈，轮流走上中间的发言台；谁在台上，侧栏就是这组的详情（谁在做、等你什么、总计划、最近做完、去那一层）。
// 侧栏点「← 全部 7 组」：台上的人走回座位，台上空着，侧栏回到全部（一句话全局、三条线、各组、刚刚）；在列表里点哪组，他就走上台。
// 点圈里任何一个人（或他的座位牌），他直接上台。发言顺序：等你的先上，其次停了的，再是在动的；有人冒出要你定的事，他举手插到下一个。
// 有人在台上时会议自己往下轮（每位约 12 秒）；鼠标停在侧栏上读的时候不换人。
// 2026-11-06 用户：左边先不动，右边先原样换成 D 的侧栏，再提优化意见（原来的字幕和拍板卡片先拿掉了，旧版在 临时/面板方案/进度/M-备份/）。
import { mountShell } from './shell.js';
import { createModel, stateOf, LINES, lineStats } from './model.js';
import { agenda } from './speech.js';
import { createMeeting } from './会议.js';
import { createSide } from './侧栏.js';
import { refresh } from './侧栏数据.js';
import { createWorkLog } from './工时.js';
import { mountPolish } from '../../调一调.js';

const TURN_MS = 12000;
const model = createModel();
const { board, toast } = mountShell({ title: 'M · 早会上拍板', model, onSize: (s) => layout(s) });
board.innerHTML = `<header class="sum"></header><div id="people"></div><aside id="content" class="side" aria-live="polite"></aside><button class="open-side">概况</button>`;
const sum = board.querySelector('.sum'), sideEl = board.querySelector('#content');

const meeting = createMeeting(board.querySelector('#people'), model, { onPick: callOn });
const views = refresh([], model.groups);
const log = createWorkLog(); log.sync(views);
const side = createSide(sideEl, views, { onSelect: (id) => (id ? callOn(id) : dismiss()), onHover: (id) => meeting.eager(id), log });
const redraw = () => { refresh(views, model.groups); log.sync(views); side.render(); };

// —— 格子：宽的左右摆，方和竖上下摆；又小又矮时侧栏收起来，点「概况」才浮出来（D 的做法） ——
function layout({ w, h }) {
  board.dataset.layout = h <= 520 && w <= 820 ? 'float' : w / h >= 1.25 ? 'lr' : 'tb';
  requestAnimationFrame(() => meeting.frame());
}
board.querySelector('.open-side').onclick = () => board.classList.toggle('side-open');

// —— 开会 ——
let queue = agenda(model.groups), idx = 0, advance = null, reading = false;
const onStage = () => meeting.speaker;

function speak(g) {
  meeting.setSpeaker(g.id);
  refresh(views, model.groups);
  side.show(g.id);
  board.classList.add('side-open');
  paintSum();
  schedule();
}
function schedule(ms = TURN_MS) {
  clearTimeout(advance);
  advance = setTimeout(() => { if (onStage() && !reading) step(1); else schedule(4000); }, ms);
}
function step(d) {
  idx += d;
  if (idx >= queue.length) { queue = agenda(model.groups); idx = 0; } // 一圈说完，按现在的情况重新排
  if (idx < 0) idx = queue.length - 1;
  speak(queue[idx]);
}
// 请某组上台：他直线走上台，台上的走回座位
function callOn(id) {
  if (onStage() === id) return meeting.setSpeaker(id);
  const i = queue.findIndex((g) => g.id === id);
  if (i >= 0) idx = i; else { queue.splice(idx + 1, 0, model.byId(id)); idx += 1; }
  speak(model.byId(id));
}
// 回到「全部」：台上的人回座位，会议停在这里，等你点下一个
function dismiss() {
  clearTimeout(advance);
  meeting.setSpeaker(null);
  side.show(null);
  paintSum();
}
// 鼠标停在侧栏上读的时候不换人
sideEl.addEventListener('pointerenter', () => { reading = true; });
sideEl.addEventListener('pointerleave', () => { reading = false; });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (onStage()) dismiss(); else board.classList.remove('side-open');
});

// —— 顶上一条：全局一句话 ——
function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>早会</b><span class="cnt">${model.groups.length} 个组 · ${onStage() ? `第 ${idx + 1}/${queue.length} 位` : '台上没人'}</span>
    <span class="st need">等你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span><span class="st moving">在动 ${s.moving}</span>
    <span class="lines">${LINES.filter((l) => model.groups.some((g) => g.line === l.id)).map((l) => `<span class="ln hd">${l.name} <b>${Math.round(lineStats(model.groups, l.id).p * 100)}%</b></span>`).join('')}</span>`;
}

// —— 开会途中有进展：那组的人有反应、侧栏「刚刚」多一条；冒出要你定的事，他举手插到下一个 ——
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
  if (e.kind === 'need' && e.id !== onStage()) {
    queue = queue.filter((x) => x.id !== e.id);
    queue.splice(idx + 1, 0, g);
    meeting.raise(e.id);
  }
  if (e.kind === 'finish') meeting.cheer(e.id);
  meeting.syncAll();
  const said = SAY[e.kind](g, e);
  side.push(g.id, said, e.kind);
  redraw();
  paintSum();
  toast(`${g.floor} ${g.name}：${said}`);
});
// 「几分钟前」「多久没动」随时间走
setInterval(() => { meeting.syncAll(); redraw(); paintSum(); }, 20000);

// —— 在工作的组变了：会场重新排座位，发言顺序重排；台上那组不在了就请下一位 ——
function onRoster() {
  const was = onStage();
  meeting.syncRoster();
  queue = agenda(model.groups);
  idx = Math.max(0, queue.findIndex((g) => g.id === was));
  redraw();
  if (was && !model.groups.some((g) => g.id === was)) speak(queue[0]);
  else { if (was) side.show(was); paintSum(); }
}

// 「调一调」：演示几个组在工作（1～4 组排一排，5 组以上围成一圈）
mountPolish('进度', [{
  key: '组数', title: '今天有几个组在工作', note: '演示用：1～4 组排一排，5 组以上围成一圈；其余的算今天没开工',
  value: String(model.all.length),
  choices: model.all.map((_, i) => ({ v: String(i + 1), label: `${i + 1} 组` })),
  apply: (v) => model.setWorking(Number(v)),
}, {
  // 用户 11-07：侧栏几块空着时什么样平时看不到，在这里点出来挑（演示，只改侧栏显示，不动数据）
  key: '空着', title: '演示：侧栏哪几块空着', note: '「全都空」里也包括点进一组后的「最近做完」（点左边的组长进详情看）',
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

speak(queue[0]);

// 测试脚本用
window.__m = { model, meeting, side, get queue() { return queue; }, get idx() { return idx; } };
