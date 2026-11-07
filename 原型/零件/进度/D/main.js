// 方案 D「路」：把 3D 的路、文字栏和会变的示例数据接起来。
import { sample } from './data.js';
import { createSim, describe } from './sim.js';
import { setupCell } from './格子.js';
import { setupStage } from './舞台.js';
import { createRoad } from './路.js';
import { createSide } from './侧栏.js';

const groups = sample();
const d = document.getElementById('d'), sceneEl = document.getElementById('scene');
let selected = null;

function select(id) {
  selected = id;
  road.select(id);
  side.show(id);
  if (id) d.classList.add('side-open');
}

const stage = setupStage(sceneEl);
const road = createRoad(stage, sceneEl, groups, { onSelect: select });
const side = createSide(document.getElementById('side'), groups, { onSelect: select });
side.show(null);

// 小格子里文字栏平时收起，点「概况」或点一条路才浮出来
const sideEl = document.getElementById('side');
function overlay() {
  // 文字栏浮在 3D 上面时，镜头让开它
  const floating = getComputedStyle(sideEl).gridArea.startsWith('scene') && getComputedStyle(sideEl).display !== 'none';
  road.setPadRight(floating ? sideEl.offsetWidth + 8 : 0);
}
new MutationObserver(overlay).observe(d, { attributes: true, attributeFilter: ['class'] });
new ResizeObserver(overlay).observe(d);
document.getElementById('openSide').onclick = () => d.classList.toggle('side-open');
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (selected) select(null); else d.classList.remove('side-open');
});

const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(text, kind) {
  toastEl.textContent = text;
  toastEl.dataset.kind = kind;
  toastEl.classList.remove('on'); void toastEl.offsetWidth; toastEl.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('on'), 3200);
}

const sim = createSim(groups, (ev) => {
  road.apply(ev);
  side.push(describe(ev));
  side.render();
  toast(describe(ev), ev.kind);
});
sim.start(6000);
setupCell({ title: '进度 · 方案 D「路」', sim });
// 「几分钟前」「多久没动」随时间走
setInterval(() => { road.tick(); side.render(); }, 20000);
window.__d = { groups, sim, road, stage, select }; // 测试用
