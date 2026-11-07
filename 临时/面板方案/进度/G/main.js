// G · 早会：进度不是一张表，是一场会。七个组长围着圆桌坐（开口朝你），轮流站起来用第一人称向你汇报——
// 先说要你定的事，再说做到第几项、谁在做、为什么做、之前定过什么。发言顺序：等你的先说，其次停了的，再是在动的。
// 底下一条字幕把话一个字一个字打出来；可以上一个、下一个、暂停，「说详细点」打开这组的会议记录（总计划和前因后果）。
// 点桌边谁的名字牌（或点他本人），就请他发言并打开会议记录。开会途中谁那边冒出要你定的事，他会举手插到下一个。
import { setupScene } from './scene.js';
import { buildMeeting } from './meeting.js';
import { speech, agenda } from './speech.js';
import { createModel, stateOf, counts, current, lead, LINES, lineStats } from './model.js';
import { mountShell, esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
let shape = 'wide', small = false, openId = null;
const { board, toast } = mountShell({ title: 'G · 早会', model, onSize: (s) => { shape = s.shape; small = s.small; relayout(); } });
board.innerHTML = `<header class="sum"></header><div id="stage"></div>
  <section class="sub glass" aria-label="正在发言">
    <div class="who"></div>
    <p class="say" aria-live="polite"><span></span></p>
    <div class="ctl">
      <button data-a="prev" aria-label="上一个发言">‹ <span>上一个</span></button>
      <button data-a="pause" aria-pressed="false">暂停</button>
      <button data-a="next" aria-label="下一个发言"><span>下一个</span> ›</button>
      <button data-a="more" class="more">说详细点</button>
    </div>
  </section>
  <aside id="detail" class="glass" hidden aria-live="polite"></aside>`;
const sum = board.querySelector('.sum'), stageEl = board.querySelector('#stage'), sub = board.querySelector('.sub'), detail = board.querySelector('#detail');
const sayBox = sub.querySelector('.say'), whoEl = sub.querySelector('.who'), sayEl = sub.querySelector('.say span'), pauseBtn = sub.querySelector('[data-a="pause"]');

const stage = setupScene(stageEl);
const room = buildMeeting(stage, model.groups);

// —— 取景：所有人、桌子和名字牌都进画面；从你的座位稍微往下看 ——
function relayout() {
  board.classList.toggle('detail-open', !!openId);
  requestAnimationFrame(() => {
    const h = stageEl.clientHeight || 1;
    const elev = { wide: 0.62, square: 0.85, tall: 1.05 }[shape] + (small ? 0.06 : 0);
    stage.frame(room.points(), { elev, azim: 0, margin: 0.04, bottom: Math.min(0.5, ((small ? 40 : 50) * 2) / h), smooth: true });
  });
}

// —— 开会：发言顺序、谁在说、字幕一个字一个字打出来 ——
let queue = agenda(model.groups), idx = 0, paused = false, typing = null, advance = null, speakerId = null;
function speak(g) {
  speakerId = g.id;
  room.setSpeaker(g.id);
  const text = speech(g);
  clearInterval(typing); clearTimeout(advance);
  let n = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  sayEl.textContent = reduce ? text : '';
  if (!reduce) typing = setInterval(() => { n += 3; sayEl.textContent = text.slice(0, n); sayBox.scrollTop = sayBox.scrollHeight; if (n >= text.length) clearInterval(typing); }, 60);
  paintWho();
  paintSum();
  schedule(text.length * 30 + 4000);
}
function schedule(ms) { clearTimeout(advance); if (!paused && !openId) advance = setTimeout(() => step(1), Math.max(8000, ms)); }
function step(d) {
  idx += d;
  if (idx >= queue.length) { queue = agenda(model.groups); idx = 0; } // 一圈说完，按现在的情况重新排
  if (idx < 0) idx = 0;
  speak(queue[idx]);
}
function paintWho() {
  const g = model.byId(speakerId), st = stateOf(g), next = queue[(idx + 1) % queue.length];
  whoEl.style.setProperty('--g', colorOf(g));
  whoEl.innerHTML = `<span class="fl">${g.floor}</span><b>${esc(g.name)}</b><span class="role">组长 ${esc(lead(g).name)}</span>
    <span class="st ${st}">${{ need: '等你', stuck: '停了', moving: '在动', done: '做完了' }[st]}</span>
    <span class="nx">下一个：${esc(next.name)}</span>`;
}

function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>早会</b><span class="cnt">${model.groups.length} 个组 · 第 ${idx + 1}/${queue.length} 位发言</span>
    <span class="st need">等你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span>
    <span class="lines">${LINES.map((l) => `<span class="ln hd">${l.name} <b>${Math.round(lineStats(model.groups, l.id).p * 100)}%</b></span>`).join('')}</span>
    <span class="hint">点桌边的名字牌，请那组发言</span>`;
}

function paintDetail() {
  const g = openId && model.byId(openId);
  detail.hidden = !g;
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = `<p class="minutes">会议记录</p>${detailHTML(g)}`;
}
function paintAll() { room.syncAll(); paintSum(); if (speakerId) paintWho(); paintDetail(); }

// 打开会议记录时会先停下，收起再接着开
function open(id) {
  openId = id;
  paintDetail();
  relayout();
  clearTimeout(advance);
  detail.querySelector('.d-close').focus();
}
function close() {
  if (!openId) return;
  const id = openId;
  openId = null;
  paintDetail(); relayout();
  room.seats.find((s) => s.g.id === id)?.el.focus();
  schedule(5000);
}
// 请某组发言（点名字牌、点他本人）：他站起来说，同时打开会议记录
function callOn(id) {
  const i = queue.findIndex((g) => g.id === id);
  idx = i < 0 ? idx : i;
  speak(model.byId(id));
  open(id);
}
stage.onPick = callOn;
stage.onHover = (id) => room.seats.forEach((s) => s.el.classList.toggle('hover', s.g.id === id));
stageEl.addEventListener('click', (e) => { const b = e.target.closest('.seat'); if (b) callOn(b.dataset.id); });
sub.addEventListener('click', (e) => {
  const a = e.target.closest('button')?.dataset.a;
  if (a === 'prev') step(-1);
  if (a === 'next') step(1);
  if (a === 'more') open(speakerId);
  if (a === 'pause') { paused = !paused; pauseBtn.setAttribute('aria-pressed', String(paused)); pauseBtn.textContent = paused ? '接着开' : '暂停'; if (paused) clearTimeout(advance); else schedule(4000); }
});
detail.addEventListener('click', (e) => { if (e.target.closest('.d-close')) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

// —— 开会途中有进展：那组的人有反应；冒出要你定的事，他举手插到下一个 ——
const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `${g.name} 举手：「${g.need.q}」要你定，排到下一个说`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，接着做`,
};
model.on((e) => {
  const g = model.byId(e.id), s = room.seats.find((x) => x.g.id === e.id);
  if (e.kind === 'need' && e.id !== speakerId) {
    queue = queue.filter((x) => x.id !== e.id);
    queue.splice(idx + 1, 0, g);
  }
  if (e.kind === 'finish') { s.boss.hop({ height: 0.36 }); s.members.forEach((f) => f.hop({ height: 0.3 })); } else s.boss.react();
  paintAll();
  toast(SAY[e.kind](g, e));
});
setInterval(paintAll, 30000);
paintAll();
speak(queue[0]);

// 测试脚本用
window.__model = model;
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = model.groups.map((g) => { const c = current(g), { done } = counts(g); return `${stateOf(g)}${done}${c?.step}`; }).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: room.seats.length, lines: [...board.querySelectorAll('.ln')].filter((el) => el.isConnected && el.getClientRects().length && getComputedStyle(el).display !== 'none').length, need: board.querySelectorAll('.seat[data-state="need"]').length, stuck: board.querySelectorAll('.seat[data-state="stuck"]').length, changed };
  },
  openFirst() { room.seats[0].el.click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length, speaker: speakerId, say: sayEl.textContent.length };
  },
  isGroup: (el) => !!el?.classList?.contains('seat'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length && getComputedStyle(el).display !== 'none').filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.className || el.tagName),
};
