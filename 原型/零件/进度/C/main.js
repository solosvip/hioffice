// C · 三条泳道：项目开发、探索研究、知识库整理各一道，每组一张卡片；道里按「先看哪个」排——需要你的最上面，
// 停了的其次，在动的后面。卡片上一条分段的进度条（总计划一项一段），写着正在做哪项、谁在做、多久前有进展。
// 有进展时卡片亮一下，顺序变了卡片会滑到新位置；点一张卡片，它从原地放大铺满整块，左边总计划、右边前因后果。
import { createModel, LINES, current, counts, stateOf, ATTENTION, ago, lead, lineStats } from './model.js';
import { mountShell, esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';

const model = createModel();
let openId = null;
const { board, toast } = mountShell({ title: 'C · 三条泳道', model, onSize: () => paintAll() });
board.innerHTML = `<header class="sum"></header><div class="lanes">${LINES.map((l) => `
  <section class="lane" data-line="${l.id}"><h3><span class="lt">${l.name}</span><span class="zbar"><i></i></span><span class="lp"></span></h3><div class="cards"></div></section>`).join('')}</div>
  <div id="detail" class="glass" hidden aria-live="polite"></div>`;
const sum = board.querySelector('.sum'), detail = board.querySelector('#detail');

// —— 卡片：建一次，之后只改内容 ——
const cards = new Map();
for (const g of model.groups) {
  const el = document.createElement('div');
  el.className = 'card'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.dataset.id = g.id;
  el.style.setProperty('--g', colorOf(g));
  el.innerHTML = `<div class="c1"><span class="fl">${g.floor}</span><b>${esc(g.name)}</b><span class="pt">${esc(g.title)}</span><span class="cnt"></span></div>
    <div class="segs">${g.plan.map(() => '<i><u></u></i>').join('')}</div>
    <div class="c2"></div><div class="c3"></div>`;
  board.querySelector(`.lane[data-line="${g.line}"] .cards`).append(el);
  cards.set(g.id, el);
}

function paintCard(g) {
  const el = cards.get(g.id), st = stateOf(g), c = current(g), L = lead(g), { done, total } = counts(g);
  el.dataset.state = st;
  el.setAttribute('aria-label', `${g.floor} ${g.name}，${{ need: '需要你', stuck: '停了', moving: '在动', done: '做完了' }[st]}，总计划 ${total} 项做完 ${done} 项${c ? `，正在做 ${c.t}` : ''}`);
  el.querySelector('.cnt').textContent = `${done}/${total}`;
  // 进度条一项一段：做完的满格，正在做的按步数填一截，还没做的空着
  [...el.querySelectorAll('.segs i')].forEach((s, i) => {
    const p = g.plan[i];
    if (s.dataset.st && s.dataset.st !== 'done' && p.st === 'done') { s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
    s.dataset.st = p.st;
    s.title = p.t;
    s.firstChild.style.width = p.st === 'done' ? '100%' : p.st === 'doing' ? `${Math.max(8, (p.step / p.steps) * 100)}%` : '0%';
  });
  const who = c ? c.who.join('、') : L.name;
  el.querySelector('.c2').innerHTML = c
    ? `<span class="lbl">正在做</span><b>${esc(c.t)}</b><span class="dim">${esc(who)}${c.who.includes(L.name) ? '' : ` · 组长 ${esc(L.name)}`}</span>`
    : `<b>总计划都做完了</b>`;
  const mins = Math.round((Date.now() - g.lastMove) / 60000);
  el.querySelector('.c3').innerHTML = st === 'need'
    ? `<span class="st need">需要你</span><span class="txt">「${esc(g.need.q)}」</span><span class="t">${ago(g.need.since)}</span>`
    : st === 'stuck'
      ? `<span class="st stuck">停了 ${mins} 分钟</span><span class="txt">${esc(g.now)}</span>`
      : st === 'done' ? `<span class="st done">做完了</span>`
        : `<span class="st moving">在动</span><span class="txt">${esc(g.now)}</span><span class="t">${ago(g.lastMove)}</span>`;
}

// 道里排序：先需要你、再停了、再在动；同一类里等得久的在前。顺序变了用 FLIP 让卡片滑过去
function order() {
  const before = new Map([...cards].map(([id, el]) => [id, el.getBoundingClientRect()]));
  for (const l of LINES) {
    const box = board.querySelector(`.lane[data-line="${l.id}"] .cards`);
    const gs = model.groups.filter((g) => g.line === l.id)
      .sort((a, b) => ATTENTION[stateOf(a)] - ATTENTION[stateOf(b)] || (a.need?.since ?? a.lastMove) - (b.need?.since ?? b.lastMove));
    gs.forEach((g, i) => { if (box.children[i] !== cards.get(g.id)) box.insertBefore(cards.get(g.id), box.children[i]); });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [id, el] of cards) {
    const a = before.get(id), b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });
  }
}

function paintSum() {
  const s = { need: 0, stuck: 0, moving: 0, done: 0 };
  model.groups.forEach((g) => s[stateOf(g)]++);
  sum.innerHTML = `<b>${model.groups.length} 个组</b><span class="st need">需要你 ${s.need}</span><span class="st stuck">停了 ${s.stuck}</span><span class="st moving">在动 ${s.moving}</span>
    <span class="hint">每道里需要你的排最上面</span>`;
  for (const l of LINES) {
    const lane = board.querySelector(`.lane[data-line="${l.id}"]`), ls = lineStats(model.groups, l.id);
    lane.querySelector('.zbar i').style.width = `${Math.round(ls.p * 100)}%`;
    lane.querySelector('.lp').textContent = `${ls.groups.length} 组 · ${ls.done}/${ls.total} 项 · ${Math.round(ls.p * 100)}%`;
  }
}

// —— 点开：卡片从原地放大铺满整块 ——
function paintDetail() {
  const g = openId && model.byId(openId);
  detail.hidden = !g;
  board.classList.toggle('detail-open', !!g);
  if (!g) return;
  detail.style.setProperty('--g', colorOf(g));
  detail.innerHTML = detailHTML(g);
}
function open(id) {
  openId = id;
  paintDetail();
  const a = cards.get(id).getBoundingClientRect(), b = detail.getBoundingClientRect();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    detail.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
      { duration: 420, easing: 'cubic-bezier(0.3, 1.1, 0.4, 1)' });
  }
  detail.querySelector('.d-close').focus();
}
function close() {
  if (!openId) return;
  const id = openId;
  openId = null;
  paintDetail();
  cards.get(id)?.focus();
}
board.addEventListener('click', (e) => {
  if (e.target.closest('.d-close')) return close();
  const c = e.target.closest('.card');
  if (c) open(c.dataset.id);
});
board.addEventListener('keydown', (e) => { const c = e.target.closest('.card'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(c.dataset.id); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

function paintAll() { model.groups.forEach(paintCard); paintSum(); order(); if (openId) paintDetail(); }

const SAY = {
  step: (g) => `${g.name}：${g.now}`,
  finish: (g, e) => `${g.name}：「${e.item}」做完了${e.next ? `，开始「${e.next}」` : ''}`,
  need: (g) => `${g.name} 需要你：${g.need.q}`,
  answer: (g, e) => `${g.name}：你定了「${e.text}」，接着做`,
};
model.on((e) => {
  paintAll();
  const el = cards.get(e.id);
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  toast(SAY[e.kind](model.byId(e.id), e));
});
setInterval(paintAll, 30000);
paintAll();

// 测试脚本用
window.__model = model;
let lastSig = null;
window.__probe = {
  snapshot() {
    const sig = [...cards.values()].map((c) => [...c.querySelectorAll('.segs i')].map((s) => s.dataset.st + s.firstChild.style.width).join('')).join('|');
    const changed = lastSig !== null && sig !== lastSig; lastSig = sig;
    return { groups: cards.size, lines: board.querySelectorAll('.lane').length, need: board.querySelectorAll('.card[data-state="need"]').length, stuck: board.querySelectorAll('.card[data-state="stuck"]').length, changed };
  },
  openFirst() { cards.values().next().value.click(); },
  detail() {
    return { open: !detail.hidden, plan: detail.querySelectorAll('.d-plan > li').length, why: !!detail.querySelector('.d-why')?.textContent, dec: detail.querySelectorAll('.d-dec li').length,
      recent: detail.querySelectorAll('.d-recent li').length, floor: !!detail.querySelector('.go-floor'), who: detail.querySelectorAll('.pp').length };
  },
  isGroup: (el) => !!el?.classList?.contains('card'),
  tapTargets: () => [...document.querySelectorAll('button, a, select, [role="button"]')].filter((el) => el.getClientRects().length).filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.className || el.tagName),
};
