// 方案 K「绕着你转」：你在中间，各组是浮岛——离你多近＝多需要你，绕到哪儿＝做到哪儿。
import { sample, state } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { setupStage } from './舞台.js';
import { createOrbit } from './轨道.js';
import { overviewHtml, detailHtml } from './面板.js';

const groups = sample();
const $ = (id) => document.getElementById(id);
let sel = null;

function head() {
  const c = (s) => groups.filter((g) => state(g) === s).length;
  $('head').innerHTML = `${c('you') ? `<b class="you">${c('you')} 座岛拉着你</b>` : '<b>没有岛在等你</b>'}<span>${c('move')} 座在中间自己走</span>${c('stall') ? `<span class="stall">${c('stall')} 座漂远了</span>` : ''}`;
}
function panel() {
  const g = sel && groups.find((x) => x.id === sel), p = $('panel'), top = p.scrollTop;
  p.innerHTML = g ? detailHtml(g) : overviewHtml(groups);
  p.dataset.mode = g ? 'group' : 'all';
  $('k').classList.toggle('open', !!g);
  p.scrollTop = top;
  overlay();
}
function select(id) {
  const changed = id !== sel;
  sel = id;
  orbit.select(id);
  panel();
  if (changed) $('panel').scrollTop = 0;
}
// 说明栏浮在 3D 上面时（窄格子），镜头往左让开它
function overlay() {
  const p = $('panel'), cs = getComputedStyle(p);
  orbit?.setPadRight(cs.position === 'absolute' && cs.display !== 'none' && $('scene').clientWidth > 640 ? p.offsetWidth + 12 : 0);
}

const stage = setupStage($('scene'), { eye: [0, 8.4, 7.4] });
const orbit = createOrbit(stage, $('scene'), groups, { onSelect: (id) => select(id === sel ? null : id) });
$('panel').addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) { const id = sel; select(null); document.querySelector(`.isle[data-id="${id}"]`)?.focus(); }
  const r = e.target.closest('.row'); if (r) select(r.dataset.id);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { const id = sel; select(null); document.querySelector(`.isle[data-id="${id}"]`)?.focus(); } });
new ResizeObserver(overlay).observe($('k'));

let toastT = 0;
function toast(text, kind) {
  const t = $('toast');
  t.textContent = text; t.dataset.kind = kind;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

const sim = createSim(groups, (ev) => { orbit.apply(ev); head(); panel(); toast(describe(ev), ev.kind); });
sim.start(6000);
setupCell({ title: '进度 · 方案 K「绕着你转」', sim });
head(); panel();
setInterval(() => { orbit.tick(); head(); panel(); }, 20000);
window.__k = { groups, sim, orbit, stage, select }; // 测试用
