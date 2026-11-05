// D · 横排选角：一排人并排站着，第一个跳上光圈放大、问题面板在他旁边；定了他开心地跳走，后面的一个个往前挪
import { setupStage } from './stage.js';
import { DecisionQueue } from './queue.js';
import { sample, INCOMING } from './data.js';
import { panelHTML, wirePanel, esc } from './panel.js';
import { PALETTE } from '../../办公楼/figure.js';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { polish } from './打磨.js';
import { createLoop } from './路线.js';
import { createLeave } from './离场.js';

const HERO = { x: -3.3, z: 0.2, size: 1.6 };
const ROW = { x: -3.15, z: 5.6, gap: 0.88, size: 0.56 };
const SHELF = { x: 2.6, z: 5.5, gap: 0.46, size: 0.34 };

const q = new DecisionQueue(sample());
const stage = setupStage(document.getElementById('stage'), { fov: 30, eye: [0, 3.6, 15], look: [0, 0.75, 0.6] });
const { THREE } = stage;
const panel = document.getElementById('panel');
const figs = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false, lastRound = q.round, incoming = [...INCOMING];
// 站位：舞台是第 0 格，队首到队尾一排
const loop = createLoop(THREE, { HERO, ROW });
const leave = createLeave(stage);
// 正在打磨的两样（「调一调」里挑）：走路一跳多远、拍完怎么离开
const STEP = 1.4; // 走路一步多远（用户挑的「快」）
// 每个人的大小只看他离舞台多远；far 是走远了的大小（排队的、搁置的不一样大）
stage.onFrame((dt) => {
  for (const f of figs.values()) {
    if (!f.far) continue;
    // 让路的人：按两倍远算、只缩不长——一下舞台就变小，从舞台边上走过也不再变大
    const want = f.leaving ? Math.min(f.size, loop.sizeAt(f.root.position.clone().sub(loop.slot(0)).multiplyScalar(2).add(loop.slot(0)), f.far)) : loop.sizeAt(f.root.position, f.far);
    f.size += (want - f.size) * Math.min(1, dt * 8);
  }
});

// —— 光圈：第一个人站的地方，颜色跟着这个人 ——
const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }));
disc.rotation.x = -Math.PI / 2; disc.position.set(HERO.x, 0.004, HERO.z);
const halo = new THREE.Mesh(new THREE.RingGeometry(0.77, 0.83, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
halo.rotation.x = -Math.PI / 2; halo.position.set(HERO.x, 0.006, HERO.z);
stage.scene.add(disc, halo);
const discColor = new THREE.Color(), discTarget = new THREE.Color();
stage.onFrame((dt, t) => {
  discColor.lerp(discTarget, 1 - Math.exp(-6 * dt));
  disc.material.color.copy(discColor); halo.material.color.copy(discColor);
  const k = (t * 0.7) % 1;
  halo.scale.setScalar(1 + k * 0.35); halo.material.opacity = 0.55 * (1 - k) * (q.current ? 1 : 0);
  disc.material.opacity = q.current ? 0.22 : 0;
});

// —— 搁置盘：右下角一小块，搁置的人缩小站在上面 ——
const dish = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), new THREE.MeshBasicMaterial({ color: 0xe2ded6, transparent: true, opacity: 0.55, depthWrite: false }));
dish.rotation.x = -Math.PI / 2; dish.position.set(SHELF.x + SHELF.gap, 0.003, SHELF.z + 0.2); dish.scale.set(1.1, 0.7, 1);
stage.scene.add(dish);
const shelfLabelEl = document.createElement('div');
shelfLabelEl.className = 'shelf-label';
const shelfLabel = new CSS2DObject(shelfLabelEl);
shelfLabel.center.set(0.5, 0); shelfLabel.position.set(SHELF.x + SHELF.gap, 0, SHELF.z + 0.78);
stage.scene.add(shelfLabel);

function tagFor(it) {
  const el = document.createElement('div');
  el.className = 'tag';
  el.dataset.id = it.id;
  return el;
}
function figFor(it) {
  let f = figs.get(it.id);
  if (!f) {
    f = stage.make({ look: it.look, lead: it.lead, tag: tagFor(it) });
    f.itemId = it.id;
    f.fresh = true; // 刚出生：第一次排位直接站到位，不从原点跳过去
    figs.set(it.id, f);
  }
  return f;
}

// 排队顺序 → 每个人该站在哪。每次队伍有变化都调一次，人会自己跳过去
//   各自直接跳到新位置，离得远的晚一点出发，像一个接一个往前挪
//   out：换人时从舞台上下来的那个人（待定、点队里的人），直线走开、必要时让行，见 giveWay()
function layout({ stagger = 70, out = null } = {}) {
  const me = ++swapping; // 有新动作，上一次还没走完的让路就作废
  q.line.forEach((it, i) => {
    const f = figFor(it);
    const to = loop.slot(i);
    const tag = f.labelObj.element;
    tag.className = 'tag' + (i === 0 ? ' hero' : '');
    tag.innerHTML = `<i>${i + 1}</i>${esc(it.who)}${it.later ? '<span class="later">待定</span>' : ''}<span class="peek">${esc(it.q)}</span>`;
    f.far = ROW.size; f.slot = i; f.leaving = f === out;
    if (f.fresh) { f.fresh = false; f.placeAt(to.x, to.z, 0); f.size = loop.sizeAt(to, ROW.size); return; }
    if (f === out) return giveWay(f, figs.get(q.line[0].id), to, me);
    if (i === 0 && out) return stage.walkVia(f, [to], { step: STEP }); // 被挑中的直接上舞台
    setTimeout(() => stage.walkVia(f, [to], { step: STEP }), Math.min(i, 6) * stagger);
  });
  q.shelf.forEach((it, k) => {
    const f = figFor(it);
    const x = SHELF.x + (k % 3) * SHELF.gap, z = SHELF.z + Math.floor(k / 3) * 0.42;
    f.labelObj.element.className = 'tag shelf';
    f.labelObj.element.innerHTML = esc(it.who);
    f.far = SHELF.size; f.slot = null; f.leaving = false;
    stage.walkVia(f, [new THREE.Vector3(x, 0, z)], { step: STEP });
  });
  shelfLabelEl.innerHTML = q.shelf.length ? `搁置 <b>${q.shelf.length}</b> · 点一下放回队尾` : '搁置（空）';
  if (q.current) discTarget.set(PALETTE[q.current.look[1]].hex);
  if (q.round !== lastRound) { toast(`第 ${q.round} 轮：轮到刚才待定的了`); lastRound = q.round; }
}

function render() {
  const d = q.current;
  panel.classList.toggle('empty', !d);
  if (!d) {
    panel.innerHTML = `<h2>都拍完了</h2><p>${q.shelf.length ? `搁置里还有 ${q.shelf.length} 件，点右下角的人放回队里。` : '没有在等你的事了。'}</p>`;
    return;
  }
  panel.innerHTML = panelHTML(d, { round: q.round, left: q.size - 1 });
}
async function swapPanel(dir = 1) {
  await panel.animate([{ opacity: 1, transform: getComputedStyle(panel).transform }, { opacity: 0, transform: `${base()} translateX(${-16 * dir}px) scale(0.98)` }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished;
  render();
  panel.animate([{ opacity: 0, transform: `${base()} translateX(${22 * dir}px) scale(0.98)` }, { opacity: 1, transform: base() }], { duration: 360, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)', fill: 'forwards' });
}
const base = () => (matchMedia('(max-width: 760px)').matches ? 'translateY(0)' : 'translateY(-70%)');

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2300);
}

// —— 三个动作 ——
async function choose(i) {
  const d = q.current;
  if (busy || !d || !d.options[i]) return;
  busy = true;
  panel.querySelector(`.p-opt[data-i="${i}"]`)?.classList.add('chosen');
  const f = figs.get(d.id);
  toast(`定了：${d.options[i].label}`);
  await wait(220); // 让你看清点中了哪一项
  q.decide(d.id);
  figs.delete(d.id);
  leave(f, d.options[i].label);
  layout();
  await swapPanel();
  busy = false;
}
async function defer() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.defer(d.id);
  toast(q.size > 1 ? `待定：${d.who} 排到这一轮最后` : '只剩这一件了，还是它');
  layout({ out: figs.get(d.id) }); // 待定：他让开舞台、走到队尾，队首走上来
  await swapPanel();
  busy = false;
}
async function shelve() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.shelve(d.id);
  toast(`搁置：${d.who} 先放一边`);
  layout();
  await swapPanel();
  busy = false;
}
wirePanel(panel, { choose, defer, shelve });

// 点人：队里的 → 跳上光圈先处理；搁置里的 → 放回队尾；光圈上的 → 冲你笑一下
stage.onPick = async (f) => {
  if (busy) return;
  const id = f.itemId;
  if (q.shelf.some((x) => x.id === id)) {
    busy = true;
    const it = q.restore(id);
    toast(`放回队尾：${it.who}`);
    const wasEmpty = q.size === 1;
    layout();
    if (wasEmpty) await swapPanel(); else render();
    busy = false;
    return;
  }
  if (q.current?.id === id) { f.react(); return; }
  busy = true;
  // 他直接上舞台；舞台上的让开，去队首或队尾（规则见 queue.js 的 pick）
  const out = figs.get(q.current.id);
  q.pick(id);
  layout({ out });
  await swapPanel();
  busy = false;
};
stage.onHover = (f) => {
  document.querySelectorAll('.tag.hover').forEach((t) => t.classList.remove('hover'));
  if (f && f.itemId !== q.current?.id) f.labelObj.element.classList.add('hover');
};

// 换人：舞台、队首、队尾是个三角形，舞台上的人沿边直线走去队首或队尾，挑中的人从他的位置直线走上舞台。
// 这几条线只在舞台那一点碰头，一般撞不上；万一走得太近，下台的人原地停下让行，等上来的人过去再走
let swapping = 0;
async function giveWay(f, up, to, me) {
  stage.walkVia(f, [to], { step: STEP });
  let held = []; // 停下让行时还没走的路
  while (me === swapping && (f.path || held.length)) {
    const tooClose = up && (up.path || up.jump) && f.root.position.distanceTo(up.root.position) < (f.size + up.size) * 0.6;
    // 停：只留正在跳的这一步（跳到一半不能把路清空），落地就站住
    if (tooClose && !held.length && f.path?.length > 1) { held = f.path.slice(1); f.path = f.path.slice(0, 1); }
    else if (!tooClose && held.length) { f.path = [...(f.path || []), ...held]; held = []; }
    await wait(60);
  }
}

// 新来的：从天上落进队伍里它该站的位置
const arriveBtn = document.getElementById('arrive');
async function arrive() {
  const next = incoming.shift();
  arriveBtn.disabled = !incoming.length;
  if (!next) return;
  const wasEmpty = !q.current;
  const it = q.arrive({ ...next, since: Date.now() });
  layout();
  const f = figs.get(it.id);
  f.labelObj.element.style.opacity = 0;
  await stage.drop(f, f.home.x, f.home.z, 5);
  f.labelObj.element.style.opacity = '';
  f.react();
  toast(`新来了：${it.who}`);
  if (wasEmpty) await swapPanel(); else panel.querySelector('.p-round') && (panel.querySelector('.p-round').textContent = `第 ${q.round} 轮 · 还有 ${q.size - 1} 件`);
}
arriveBtn.onclick = arrive;
setTimeout(() => incoming.length === INCOMING.length && arrive(), 25000);

// 开场：大家从天上一个个落进队伍
layout({ stagger: 0 });
render();
for (const [k, it] of q.line.entries()) {
  const f = figs.get(it.id);
  f.root.position.y = 6;
  setTimeout(() => stage.drop(f, f.home.x, f.home.z, 6), 200 + k * 110);
}
window.__q = q; window.__figs = figs; // 测试脚本用
window.__where = (id) => figs.has(id) && stage.screenOf(figs.get(id));
polish(); // 右上角「调一调」：正在打磨的细节让你挑（现在没有，不显示）
