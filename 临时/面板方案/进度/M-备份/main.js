// M · 早会上拍板：进度（G 早会）和拍板合成一块。
// 组长们围坐一圈，轮流走上中间的发言台，用字幕讲自己做到哪了；有事要你定的，字幕下面接拍板卡片，会议停下来等你，
// 你定了他开心地走回座位，下一个上台。没事要你定的，讲完自己换下一个。点圈里任何一个人（或他的座位牌），他直接上台。
// 发言顺序：要你定的先说，其次停了的，再是在动的；开会途中谁冒出要你定的事，他举手插到下一个。
// 两块：左边（或上面）是会场（会议.js），另一块是发言区（发言区.js）；格子宽就左右摆，格子竖就上下摆。
import { mountShell } from './shell.js';
import { createModel, stateOf, LINES, lineStats } from './model.js';
import { speech, agenda } from './speech.js';
import { createMeeting } from './会议.js';
import { createTalk } from './发言区.js';

const model = createModel();
const { board, toast } = mountShell({ title: 'M · 早会上拍板', model, onSize: (s) => layout(s) });
board.innerHTML = `<header class="sum"></header><div id="people"></div><div id="content" aria-live="polite"></div>`;
const sum = board.querySelector('.sum');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const meeting = createMeeting(board.querySelector('#people'), model, { onPick: callOn });
const talk = createTalk(board.querySelector('#content'), { onChoose: choose, onCtl });

// —— 格子：宽的左右摆，竖的上下摆 ——
function layout({ w, h, small }) {
  board.dataset.layout = w / h >= 1.25 ? 'lr' : 'tb';
  board.classList.toggle('small', small);
  requestAnimationFrame(() => meeting.frame());
}

// —— 开会 ——
let queue = agenda(model.groups), idx = 0, paused = false, advance = null, busy = false;
const needLeft = () => model.groups.filter((g) => stateOf(g) === 'need').length;
const speakerG = () => model.byId(meeting.speaker);

function speak(g, { keep = false } = {}) {
  meeting.setSpeaker(g.id);
  const text = speech(g);
  talk.show(g, { text, next: queue[(idx + 1) % queue.length], left: Math.max(0, needLeft() - (stateOf(g) === 'need' ? 1 : 0)), keep });
  paintSum();
  schedule(text.length * 28 + 4000);
}
// 要你定的那一位不自己换人，等你定；开着会议记录或查看页、或者暂停了，也不换
function schedule(ms) {
  clearTimeout(advance);
  const g = speakerG();
  if (paused || busy || talk.view !== 'talk' || (g && stateOf(g) === 'need')) return;
  advance = setTimeout(() => {
    const now = speakerG(); // 等的这一会儿里情况可能变了（他冒出要你定的事、你打开了会议记录）
    if (!paused && !busy && talk.view === 'talk' && !(now && stateOf(now) === 'need')) step(1);
  }, Math.max(8000, ms));
}
function step(d) {
  idx += d;
  if (idx >= queue.length) { queue = agenda(model.groups); idx = 0; } // 一圈说完，按现在的情况重新排
  if (idx < 0) idx = queue.length - 1;
  speak(queue[idx]);
}
// 请某组上台（点他、点他的座位牌）：他直线走上台，台上的走回座位
function callOn(id) {
  if (busy) return;
  if (meeting.speaker === id) return meeting.setSpeaker(id);
  const i = queue.findIndex((g) => g.id === id);
  if (i >= 0) idx = i; else { queue.splice(idx + 1, 0, model.byId(id)); idx += 1; }
  speak(model.byId(id));
}

// —— 你定了：卡片上那项亮一下、台上的人冒出「✓ 你选的」，他走回座位，下一个上台 ——
async function choose(i) {
  const g = speakerG();
  if (busy || !g?.need || !g.need.options[i]) return;
  busy = true;
  clearTimeout(advance);
  const o = g.need.options[i];
  talk.chosen(i);
  toast(`定了：${o.label}`);
  model.answer(g.id, o.reply ?? o.label);
  meeting.happy(g.id, o.label);
  await wait(1100);
  busy = false;
  step(1);
}

function onCtl(a) {
  if (a === 'prev') step(-1);
  if (a === 'next') step(1);
  if (a === 'pause') { paused = !paused; talk.paused(paused); if (paused) clearTimeout(advance); else schedule(4000); }
  if (a === 'record') clearTimeout(advance);
  if (a === 'closed') schedule(5000);
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea, select')) return;
  if (/^[1-9]$/.test(e.key) && talk.view === 'talk') choose(Number(e.key) - 1);
  if (e.key === 'Escape' && talk.close()) schedule(5000);
});

// —— 顶上一条：全局一句话 ——
function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>早会</b><span class="cnt">${model.groups.length} 个组 · 第 ${idx + 1}/${queue.length} 位</span>
    <span class="st need">等你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span><span class="st moving">在动 ${s.moving}</span>
    <span class="lines">${LINES.map((l) => `<span class="ln hd">${l.name} <b>${Math.round(lineStats(model.groups, l.id).p * 100)}%</b></span>`).join('')}</span>`;
}

// —— 开会途中有进展：那组的人有反应；冒出要你定的事，他举手插到下一个 ——
const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `${g.name} 举手：「${g.need.q}」要你定，排到下一个`,
  answer: (g) => `${g.name}：收到，接着做`,
};
model.on((e) => {
  const g = model.byId(e.id);
  if (e.kind === 'need' && e.id !== meeting.speaker) {
    queue = queue.filter((x) => x.id !== e.id);
    queue.splice(idx + 1, 0, g);
    meeting.raise(e.id);
  }
  if (e.kind === 'finish') meeting.cheer(e.id);
  meeting.syncAll();
  paintSum();
  // 台上的人自己有了新进展：发言跟着更新（不重新打字）
  if (e.id === meeting.speaker && e.kind !== 'answer') talk.show(g, { text: speech(g), next: queue[(idx + 1) % queue.length], left: needLeft(), keep: true });
  if (e.kind !== 'answer') toast(SAY[e.kind](g, e));
});
setInterval(() => { meeting.syncAll(); paintSum(); }, 30000);

speak(queue[0]);

// 测试脚本用
window.__m = { model, meeting, talk, get queue() { return queue; }, get idx() { return idx; } };
