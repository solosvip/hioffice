// 方案 E「时间线」：按时间看各组的动静——谁一直在动、谁停了多久、哪项刚做完。
import { LINES, sample, state } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { axis, axisHtml, rowHtml } from './时间线.js';
import { detailHtml } from './详情.js';

const groups = sample();
const $ = (id) => document.getElementById(id);
let range = 6, open = null, fresh = {};

function summary() {
  const st = groups.map((g) => state(g)), c = (s) => st.filter((x) => x === s).length;
  const since = Date.now() - range * 3600e3;
  const done = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'done' && it.at >= since).length + g.recent.filter((r) => !r.item && r.at >= since).length, 0);
  $('sum').innerHTML = `<b>进度</b><span>${groups.length} 组</span>
    ${c('you') ? `<span class="s-you">${c('you')} 组等你</span>` : ''}
    ${c('stall') ? `<span class="s-stall">${c('stall')} 组好久没动</span>` : ''}
    <span class="s-move">${c('move')} 组在推进</span><span class="s-n">近 ${range === 24 ? '一天' : `${range} 小时`}做完 ${done} 件</span>`;
}

function render() {
  const ax = axis(range);
  summary();
  $('axis').innerHTML = axisHtml(ax);
  $('lines').innerHTML = LINES.map((l) => {
    const gs = groups.filter((g) => g.line === l.id).sort((a, b) => parseInt(b.floor) - parseInt(a.floor));
    return `<section class="line" data-line="${l.id}"><h3><i></i>${l.name}<span>${gs.length} 组</span></h3>
      ${gs.map((g) => `${rowHtml(g, ax, { open: open === g.id, fresh: fresh[g.id] })}
        <div class="more" id="more-${g.id}" ${open === g.id ? '' : 'hidden'}>${open === g.id ? detailHtml(g) : ''}</div>`).join('')}</section>`;
  }).join('');
  for (const b of document.querySelectorAll('.range button')) b.setAttribute('aria-pressed', +b.dataset.r === range);
}

$('lines').addEventListener('click', (e) => {
  if (e.target.closest('.more')) return;
  const row = e.target.closest('.row');
  if (!row) return;
  open = open === row.dataset.id ? null : row.dataset.id;
  render();
  if (open) document.querySelector(`.row[data-id="${open}"] .who`).focus({ preventScroll: true });
  if (open) {
    // 先让这一行顶到时间轴下面，详情放得下就整个露出来
    const r = document.querySelector(`.row[data-id="${open}"]`), m = document.getElementById(`more-${open}`), body = $('body');
    const top = r.offsetTop - 26, need = m.offsetTop + m.offsetHeight - top;
    if (need > body.clientHeight || r.offsetTop < body.scrollTop + 26) body.scrollTo({ top, behavior: 'smooth' });
    else m.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
});
document.querySelector('.range').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { range = +b.dataset.r; render(); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { const id = open; open = null; render(); document.querySelector(`.row[data-id="${id}"] .who`).focus(); } });

let toastT = 0;
function toast(text, kind) {
  const t = $('toast');
  t.textContent = text; t.dataset.kind = kind;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

const sim = createSim(groups, (ev) => {
  fresh[ev.g.id] = ev.g.last;
  setTimeout(() => { if (fresh[ev.g.id] === ev.g.last) delete fresh[ev.g.id]; }, 3000);
  render();
  const row = document.querySelector(`.row[data-id="${ev.g.id}"]`);
  row?.classList.add('flash');
  setTimeout(() => row?.classList.remove('flash'), 1400);
  toast(describe(ev), ev.kind);
});
sim.start(6000);
setupCell({ title: '进度 · 方案 E「时间线」', sim });
render();
setInterval(render, 15000); // 时间往前走：整条线慢慢往左挪
window.__e = { groups, sim }; // 测试用
