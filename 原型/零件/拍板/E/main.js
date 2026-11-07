// E · 转盘轮询：大家站在一个转盘边上，正前方那个放大、问题面板对着他。
// 每次队伍变了，每个人沿着转盘滑到自己的新位置，转盘跟着转：定了 = 他跳下转盘、转一格；待定 = 转一格，他正好落到最后一格
import { setupStage } from './stage.js';
import { DecisionQueue } from './queue.js';
import { sample, INCOMING } from './data.js';
import { panelHTML, wirePanel, esc } from './panel.js';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';

const C = { x: -2.3, z: -0.4 }; // 转盘中心
const R = 2.5, FRONT_OUT = 0.55; // 正前方那个站得更靠外一点，离你更近
const SIZE = { front: 1.08, ring: 0.62, shelf: 0.36 };
const SHELF = { x: 1.25, z: 2.75, gap: 0.36 };
const TAU = Math.PI * 2;

const q = new DecisionQueue(sample());
const stage = setupStage(document.getElementById('stage'), { fov: 30, eye: [0, 7.2, 13.5], look: [-0.4, 0.75, 0.2] });
const { THREE } = stage;
const panel = document.getElementById('panel');
const figs = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false, lastRound = q.round, incoming = [...INCOMING];

// —— 转盘：一张浅色圆台，上面一圈刻度，转起来看得出 ——
function platterTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const m = 512;
  g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = 'rgba(27,29,34,0.07)'; g.lineWidth = 3;
  for (const r of [500, 330, 150]) { g.beginPath(); g.arc(m, m, r, 0, TAU); g.stroke(); }
  g.fillStyle = 'rgba(27,29,34,0.10)';
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, r = i % 4 ? 470 : 455; g.beginPath(); g.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, i % 4 ? 4 : 8, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const platter = new THREE.Mesh(
  new THREE.CylinderGeometry(R + 0.75, R + 0.8, 0.12, 96),
  [new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: platterTexture(), roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0xe6e2da })],
);
platter.position.set(C.x, -0.058, C.z);
platter.receiveShadow = true;
stage.scene.add(platter);
// 正前方的光点：转到这里的人就是现在要拍板的
const spot = new THREE.Mesh(new THREE.CircleGeometry(0.72, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false }));
spot.rotation.x = -Math.PI / 2; spot.position.set(C.x, 0.012, C.z + R + FRONT_OUT);
stage.scene.add(spot);
stage.onFrame((dt, t) => { spot.material.opacity = q.current ? 0.55 + Math.sin(t * 3) * 0.12 : 0; });

const hubEl = document.createElement('div'); hubEl.className = 'hub';
const hub = new CSS2DObject(hubEl); hub.position.set(C.x, 0.05, C.z - 0.55); stage.scene.add(hub);

// 搁置盘：转盘右后方一个小碟子
const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.06, 48), new THREE.MeshStandardMaterial({ color: 0xebe7df, roughness: 0.8 }));
dish.position.set(SHELF.x + SHELF.gap, -0.028, SHELF.z + 0.15); dish.receiveShadow = true;
stage.scene.add(dish);
const shelfLabelEl = document.createElement('div'); shelfLabelEl.className = 'shelf-label';
const shelfLabel = new CSS2DObject(shelfLabelEl); shelfLabel.center.set(0.5, -0.2); shelfLabel.position.set(SHELF.x + SHELF.gap, 0, SHELF.z + 0.7);
stage.scene.add(shelfLabel);

// —— 小人沿转盘滑 ——
const ringPos = (a, r) => [C.x + Math.sin(a) * r, C.z + Math.cos(a) * r];
// 把目标角度换成离现在最近的那个（转最短的方向）
const nearest = (from, to) => to + Math.round((from - to) / TAU) * TAU;
function glideRing(f, a1, r1, s1, ms) {
  const id = (f.glide = (f.glide ?? 0) + 1);
  const a0 = f.ang ?? a1, r0 = f.rad ?? r1, s0 = f.size;
  const to = nearest(a0, a1);
  f.path = null;
  f.baseYaw = 0;
  const moving = Math.abs(to - a0) > 0.01;
  if (moving) { f.hop({ height: 0.18 }); setTimeout(() => f.glide === id && f.hop({ height: 0.14 }), ms * 0.5); }
  return stage.tween(ms, (k) => {
    if (f.glide !== id) return;
    f.ang = a0 + (to - a0) * k; f.rad = r0 + (r1 - r0) * k; f.size = s0 + (s1 - s0) * k;
    const [x, z] = ringPos(f.ang, f.rad);
    f.root.position.x = x; f.root.position.z = z; f.home.set(x, 0, z);
  });
}
// 直线滑过去（下转盘去搁置、从搁置回转盘）
function glideTo(f, x, z, s1, ms, { onArrive } = {}) {
  const id = (f.glide = (f.glide ?? 0) + 1);
  const x0 = f.root.position.x, z0 = f.root.position.z, s0 = f.size;
  f.path = null;
  f.hop({ height: 0.45 });
  return stage.tween(ms, (k) => {
    if (f.glide !== id) return;
    f.root.position.x = x0 + (x - x0) * k; f.root.position.z = z0 + (z - z0) * k; f.size = s0 + (s1 - s0) * k;
    f.home.set(f.root.position.x, 0, f.root.position.z);
  }).then(() => f.glide === id && onArrive?.());
}

function figFor(it) {
  let f = figs.get(it.id);
  if (!f) {
    const el = document.createElement('div'); el.className = 'tag';
    f = stage.make({ look: it.look, lead: it.lead, tag: el });
    f.itemId = it.id; f.fresh = true;
    figs.set(it.id, f);
  }
  return f;
}

// 队伍 → 转盘上的位置：第 i 个在 i × (一圈 ÷ 人数) 的角度上，第一个在正前方
function layout({ ms = 820 } = {}) {
  const n = q.line.length, step = TAU / Math.max(n, 1);
  q.line.forEach((it, i) => {
    const f = figFor(it);
    const a = -i * step, r = i === 0 ? R + FRONT_OUT : R, s = i === 0 ? SIZE.front : SIZE.ring;
    const tag = f.labelObj.element;
    tag.className = 'tag' + (i === 0 ? ' front' : '');
    tag.innerHTML = `${esc(it.who)}${it.later ? '<span class="later">待定</span>' : ''}<span class="peek">${esc(it.q)}</span>`;
    if (f.fresh) { f.fresh = false; f.ang = a; f.rad = r; f.size = s; const [x, z] = ringPos(a, r); f.placeAt(x, z, 0); return; }
    if (f.onShelf) { // 从搁置盘回到转盘
      f.onShelf = false;
      const [x, z] = ringPos(a, r);
      glideTo(f, x, z, s, 700, { onArrive: () => { f.ang = a; f.rad = r; } });
      return;
    }
    glideRing(f, a, r, s, ms);
  });
  q.shelf.forEach((it, k) => {
    const f = figFor(it);
    f.labelObj.element.className = 'tag shelf';
    f.labelObj.element.innerHTML = esc(it.who);
    const x = SHELF.x + (k % 3) * SHELF.gap, z = SHELF.z + Math.floor(k / 3) * 0.32;
    if (!f.onShelf || Math.hypot(f.home.x - x, f.home.z - z) > 0.05) { f.onShelf = true; glideTo(f, x, z, SIZE.shelf, 760); }
  });
  // 转盘跟着第二个人转（大多数人都朝同一个方向挪了一格）
  const ref = q.line[1] ? figs.get(q.line[1].id) : null;
  if (ref && ref.ang !== undefined) {
    const before = ref.ang, after = nearest(before, -1 * step);
    const r0 = platter.rotation.y, d = after - before;
    stage.tween(ms, (k) => { platter.rotation.y = r0 + d * k; });
  }
  hubEl.innerHTML = n ? `<b>第 ${q.round} 轮</b><span>${n} 件在等你</span>` : '<b>拍完了</b>';
  shelfLabelEl.innerHTML = q.shelf.length ? `搁置 <b>${q.shelf.length}</b> · 点一下放回` : '搁置';
  if (q.round !== lastRound) {
    lastRound = q.round;
    hubEl.classList.remove('pop'); void hubEl.offsetWidth; hubEl.classList.add('pop');
    toast(`转完一圈，第 ${q.round} 轮`);
  }
}

function render() {
  const d = q.current;
  panel.classList.toggle('empty', !d);
  if (!d) {
    panel.innerHTML = `<h2>都拍完了</h2><p>${q.shelf.length ? `搁置盘里还有 ${q.shelf.length} 件，点它放回转盘。` : '没有在等你的事了。'}</p>`;
    return;
  }
  panel.innerHTML = panelHTML(d, { round: q.round, left: q.size - 1 });
}
const base = () => (matchMedia('(max-width: 760px)').matches ? 'translateY(0)' : 'translateY(-50%)');
async function swapPanel() {
  await panel.animate([{ opacity: 1, transform: base() }, { opacity: 0, transform: `${base()} translateY(10px) scale(0.97)` }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished;
  render();
  panel.animate([{ opacity: 0, transform: `${base()} translateY(-14px) scale(0.97)` }, { opacity: 1, transform: base() }], { duration: 380, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)', fill: 'forwards' });
}
function toast(text) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2300);
}

async function choose(i) {
  const d = q.current;
  if (busy || !d || !d.options[i]) return;
  busy = true;
  panel.querySelector(`.p-opt[data-i="${i}"]`)?.classList.add('chosen');
  const f = figs.get(d.id);
  f.react();
  toast(`定了：${d.options[i].label}`);
  await wait(500);
  q.decide(d.id);
  figs.delete(d.id);
  // 朝你跳下转盘，越跳越小
  f.glide = -1; f.labelObj.element.style.opacity = 0;
  const p0 = f.root.position.clone();
  f.hop({ height: 0.9 });
  stage.tween(650, (k) => { f.root.position.z = p0.z + k * 2.2; f.root.position.x = p0.x + k * 0.6; f.size = SIZE.front * (1 - k); }, 'in').then(() => stage.remove(f));
  layout();
  await swapPanel();
  busy = false;
}
async function defer() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.defer(d.id);
  toast(q.size > 1 ? `待定：${d.who} 转到最后一格` : '只剩这一件了，还是它');
  layout();
  await swapPanel();
  busy = false;
}
async function shelve() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.shelve(d.id);
  toast(`搁置：${d.who} 跳到搁置盘`);
  layout();
  await swapPanel();
  busy = false;
}
wirePanel(panel, { choose, defer, shelve });

stage.onPick = async (f) => {
  if (busy) return;
  const id = f.itemId;
  if (q.shelf.some((x) => x.id === id)) {
    busy = true;
    const it = q.restore(id);
    toast(`放回转盘：${it.who} 排到最后`);
    const wasEmpty = q.size === 1;
    layout();
    if (wasEmpty) await swapPanel(); else render();
    busy = false;
    return;
  }
  if (q.current?.id === id) { f.react(); return; }
  busy = true;
  q.pick(id);
  layout();
  await swapPanel();
  busy = false;
};
stage.onHover = (f) => {
  document.querySelectorAll('.tag.hover').forEach((t) => t.classList.remove('hover'));
  if (f && f.itemId !== q.current?.id) f.labelObj.element.classList.add('hover');
};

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
  if (wasEmpty) await swapPanel(); else { const r = panel.querySelector('.p-round'); if (r) r.textContent = `第 ${q.round} 轮 · 还有 ${q.size - 1} 件`; }
}
arriveBtn.onclick = arrive;
setTimeout(() => incoming.length === INCOMING.length && arrive(), 25000);

// 开场：转盘转进来，大家一个个落到格子上
layout();
render();
platter.rotation.y = -1.2;
stage.tween(1400, (k) => { platter.rotation.y = -1.2 * (1 - k); }, 'out');
for (const [k, it] of q.line.entries()) {
  const f = figs.get(it.id);
  f.root.position.y = 6;
  setTimeout(() => stage.drop(f, f.home.x, f.home.z, 6), 250 + k * 110);
}
window.__q = q;
window.__where = (id) => figs.has(id) && stage.screenOf(figs.get(id));
