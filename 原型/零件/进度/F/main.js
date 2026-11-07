// 方案 F「简报」：先看要你管的，再看其余。一句话简报 + 三栏卡片；组的状态变了，卡片就挪到对应那一栏。
import { LINES, sample, state, doneCount } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { cardHtml } from './卡片.js';
import { sheetHtml } from './翻开.js';

const groups = sample();
const $ = (id) => document.getElementById(id);
const COLS = [
  { id: 'you', name: '等你', hint: '只有你能定的事', has: ['you'] },
  { id: 'stall', name: '停住了', hint: `超过 1 小时没推进`, has: ['stall'] },
  { id: 'move', name: '在往前走', hint: '不用管，看看就行', has: ['move', 'done'] },
];
let openId = null, lastFocus = null;
const today0 = () => new Date().setHours(0, 0, 0, 0);

function brief() {
  const c = (s) => groups.filter((g) => state(g) === s).length;
  const parts = [c('you') && `<em class="you">${c('you')} 组在等你</em>`, c('stall') && `<em class="stall">${c('stall')} 组停住了</em>`, `${c('move')} 组在往前走`].filter(Boolean);
  const done = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'done' && it.at >= today0()).length + g.recent.filter((r) => !r.item && r.at >= today0()).length, 0);
  $('brief').innerHTML = `<h2>${parts.join('，')}。</h2>
    <p>今天做完 ${done} 件</p>
    <ul class="lines">${LINES.map((l) => {
      const gs = groups.filter((g) => g.line === l.id), d = gs.reduce((a, g) => a + doneCount(g), 0), all = gs.reduce((a, g) => a + g.plan.length, 0);
      return `<li data-line="${l.id}"><i class="dot"></i><b>${l.name}</b><span>${gs.length} 组</span><span class="meter"><span style="--k:${d / all}"></span></span><span class="num">${d}/${all}</span></li>`;
    }).join('')}</ul>`;
}

// 卡片挪栏时从旧位置滑到新位置（先记下旧位置，重画后再从旧位置动画过去）
function render() {
  const before = new Map([...document.querySelectorAll('.card')].map((el) => [el.dataset.id, el.getBoundingClientRect()]));
  brief();
  $('cols').innerHTML = COLS.map((col) => {
    const gs = groups.filter((g) => col.has.includes(state(g))).sort((a, b) => b.last - a.last);
    return `<section class="col" data-col="${col.id}"><h3><b>${col.name}</b><span class="n">${gs.length}</span><small>${col.hint}</small></h3>
      <div class="cards">${gs.length ? gs.map(cardHtml).join('') : '<p class="empty">没有</p>'}</div></section>`;
  }).join('');
  for (const el of document.querySelectorAll('.card')) {
    const a = before.get(el.dataset.id), b = el.getBoundingClientRect();
    if (!a) continue;
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 2) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
  }
  if (openId) {
    const sh = $('sheet'), hadFocus = sh.contains(document.activeElement), top = sh.querySelector('.sh-body')?.scrollTop;
    sh.innerHTML = sheetHtml(groups.find((g) => g.id === openId));
    if (top) sh.querySelector('.sh-body').scrollTop = top;
    if (hadFocus) sh.querySelector('[data-back]').focus({ preventScroll: true });
  }
}

function openSheet(id) {
  lastFocus = document.activeElement;
  openId = id;
  const sh = $('sheet');
  sh.innerHTML = sheetHtml(groups.find((g) => g.id === id));
  sh.hidden = false;
  sh.querySelector('[data-back]').focus();
}
function closeSheet() {
  if (!openId) return;
  const id = openId;
  openId = null;
  $('sheet').hidden = true;
  (document.querySelector(`.card[data-id="${id}"] .c-open`) || lastFocus)?.focus();
}
$('cols').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) openSheet(c.dataset.id); });
$('sheet').addEventListener('click', (e) => { if (e.target.closest('[data-back]') || e.target === $('sheet')) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

let toastT = 0;
function toast(text, kind) {
  const t = $('toast');
  t.textContent = text; t.dataset.kind = kind;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

const sim = createSim(groups, (ev) => {
  render();
  const c = document.querySelector(`.card[data-id="${ev.g.id}"]`);
  c?.classList.add(ev.kind === 'next' ? 'pop-next' : 'pop');
  toast(describe(ev), ev.kind);
});
sim.start(6000);
setupCell({ title: '进度 · 方案 F「简报」', sim });
render();
setInterval(render, 20000);
window.__f = { groups, sim }; // 测试用
