// 方案 J「沙漏」：所有组的总计划倒进同一个沙漏，做完一项就漏下去一粒。
import { sample, state, doing } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { createGlass } from './沙漏.js';
import { overviewHtml, detailHtml } from './面板.js';

const groups = sample();
const $ = (id) => document.getElementById(id);
let sel = null;

function head() {
  const c = (s) => groups.filter((g) => state(g) === s).length;
  const todo = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'todo').length, 0);
  const done = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'done').length, 0);
  $('head').innerHTML = `<h2>${groups.length} 组的总计划都在这个沙漏里：<span class="nowrap">还没做 ${todo} 粒，</span><span class="nowrap">卡在瓶颈 ${groups.filter((g) => doing(g)).length} 粒，</span><span class="nowrap">做完 ${done} 粒</span></h2>
    <p>${c('you') ? `<em class="you">${c('you')} 组等你放行</em>` : ''}${c('stall') ? `<em class="stall">${c('stall')} 组好久没动</em>` : ''}<em>${c('move')} 组在往下漏</em></p>`;
}

function panel() {
  const g = sel && groups.find((x) => x.id === sel);
  const p = $('panel');
  const top = p.scrollTop;
  p.innerHTML = g ? detailHtml(g) : overviewHtml(groups);
  p.dataset.mode = g ? 'group' : 'all';
  $('j').classList.toggle('open', !!g);
  p.scrollTop = top;
}

function select(id) {
  const changed = id !== sel;
  sel = id;
  glass.select(id);
  panel();
  if (changed) $('panel').scrollTop = 0;
}

const glass = createGlass($('wrap'), groups, { onSelect: (id) => select(id === sel ? null : id) });
$('panel').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { const id = sel; select(null); document.querySelector(`.tag[data-gid="${id}"]`)?.focus(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { const id = sel; select(null); document.querySelector(`.tag[data-gid="${id}"]`)?.focus(); } });

let toastT = 0;
function toast(text, kind) {
  const t = $('toast');
  t.textContent = text; t.dataset.kind = kind;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

const sim = createSim(groups, (ev) => {
  head(); glass.layout(); panel();
  glass.flash(ev.g.id);
  toast(describe(ev), ev.kind);
});
sim.start(6000);
setupCell({ title: '进度 · 方案 J「沙漏」', sim });
head(); panel(); glass.layout();
setInterval(() => { head(); glass.layout(); panel(); }, 20000);
window.__j = { groups, sim, glass, select }; // 测试用
