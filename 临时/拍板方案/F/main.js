// F · 窗口接待：队伍从远处排到你跟前。排第一的走到你面前开口，问题像游戏对话框一样一个字一个字打出来。
// 定了 → 他开心地从左边走掉，后面的人一个跟一个往前跳一步；待定 → 他转身沿着队伍旁边走回最后；
// 点队里的人 → 他从队伍旁边插到前面来；搁置 → 缩小、跳到右边的长凳上；新来的 → 从远处雾里跳过来排队
import { setupStage } from './stage.js';
import { DecisionQueue } from './queue.js';
import { sample, INCOMING } from './data.js';
import { panelHTML, wirePanel, esc } from './panel.js';
import { PALETTE } from '../../../原型/办公楼/figure.js';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';

const FRONT = { x: -2.35, z: 2.4, size: 0.78 };
const LINE = { x: -1.35, z: 0.8, dx: 0.55, dz: -1.5, size: 0.56 };
const SHELF = { x: 2.6, z: -1.2, gap: 0.42, size: 0.4 };
const LANE = 0.95; // 绕着队伍走时，离队伍多远

const q = new DecisionQueue(sample());
const stage = setupStage(document.getElementById('stage'), { fov: 36, eye: [0, 3.1, 8.6], look: [0.1, -0.2, 0], fog: [0xf6f5f2, 13, 30] });
const { THREE } = stage;
const panel = document.getElementById('panel');
const figs = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false, lastRound = q.round, incoming = [...INCOMING], typing = null;

const slot = (i) => (i === 0 ? [FRONT.x, FRONT.z] : [LINE.x + (i - 1) * LINE.dx, LINE.z + (i - 1) * LINE.dz]);

// 你跟前的一块浅色地垫：站上来的人就是现在在问你的
const mat = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
mat.rotation.x = -Math.PI / 2; mat.position.set(FRONT.x, 0.004, FRONT.z); mat.scale.set(1.2, 0.9, 1);
stage.scene.add(mat);
stage.onFrame(() => { mat.material.opacity = q.current ? 0.7 : 0; });
// 右边的长凳：搁置的人坐这
const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.55), new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.85 }));
bench.position.set(SHELF.x + SHELF.gap, 0.0, SHELF.z); bench.receiveShadow = true;
stage.scene.add(bench);
const shelfLabelEl = document.createElement('div'); shelfLabelEl.className = 'shelf-label';
const shelfLabel = new CSS2DObject(shelfLabelEl); shelfLabel.center.set(0.5, -0.4); shelfLabel.position.set(SHELF.x + SHELF.gap, 0, SHELF.z + 0.45);
stage.scene.add(shelfLabel);

// 按几个拐点跳着走（最后一个点就是目的地）
function walkVia(f, pts, { step = 0.62 } = {}) {
  step ??= 0.62;
  const all = [];
  let from = f.jump?.to ?? f.root.position;
  if (f.jump?.to) all.push(f.jump.to.clone());
  for (const [x, z] of pts) {
    const d = Math.hypot(x - from.x, z - from.z), n = Math.max(1, Math.ceil(d / step));
    for (let i = 1; i <= n; i++) all.push(new THREE.Vector3(from.x + ((x - from.x) * i) / n, 0, from.z + ((z - from.z) * i) / n));
    from = all.at(-1);
  }
  const [lx, lz] = pts.at(-1);
  f.home.set(lx, 0, lz); f.baseYaw = 0; f.path = all;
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

// 队伍 → 每人站哪。f.via 是这一次要绕的路（没有就直接跳过去）
function layout({ stagger = 110 } = {}) {
  q.line.forEach((it, i) => {
    const f = figFor(it);
    const [x, z] = slot(i);
    const tag = f.labelObj.element;
    tag.className = 'tag' + (i === 0 ? ' front' : i > 3 ? ' far' : '');
    tag.innerHTML = `<i>${i + 1}</i>${esc(it.who)}${it.later ? '<span class="later">待定</span>' : ''}<span class="peek">${esc(it.q)}</span>`;
    const size = i === 0 ? FRONT.size : LINE.size;
    if (f.fresh) { f.fresh = false; f.placeAt(x, z, 0); f.size = size; return; }
    const via = f.via, step = f.viaStep; f.via = null; f.viaStep = undefined;
    const go = () => { if (via) walkVia(f, [...via, [x, z]], { step }); else stage.walkTo(f, x, z, { step: 0.75 }); stage.grow(f, size, 600); };
    // 往前挪的人一个跟一个起跳，像波浪
    if (via) go(); else setTimeout(go, Math.min(i, 7) * stagger);
  });
  q.shelf.forEach((it, k) => {
    const f = figFor(it);
    f.labelObj.element.className = 'tag shelf';
    f.labelObj.element.innerHTML = esc(it.who);
    const x = SHELF.x + (k % 4) * SHELF.gap, z = SHELF.z;
    if (Math.hypot(f.home.x - x, f.home.z - z) > 0.05) { stage.walkTo(f, x, z, { step: 0.7 }); stage.grow(f, SHELF.size, 700); }
  });
  shelfLabelEl.innerHTML = q.shelf.length ? `搁置 <b>${q.shelf.length}</b> · 点一下放回队尾` : '搁置的长凳';
  if (q.round !== lastRound) { lastRound = q.round; toast(`第 ${q.round} 轮：刚才待定的又排到你跟前了`); }
}

// —— 对话框：问题一个字一个字打出来，打字时说话的人一颤一颤 ——
function render() {
  const d = q.current;
  clearInterval(typing);
  panel.classList.toggle('empty', !d);
  panel.classList.remove('typing');
  if (!d) {
    panel.innerHTML = `<h2>都拍完了</h2><p>${q.shelf.length ? `长凳上还有 ${q.shelf.length} 个人，点他放回队尾。` : '窗口前没人了。'}</p>`;
    return;
  }
  panel.style.setProperty('--who', '#' + PALETTE[d.look[1]].hex.toString(16).padStart(6, '0'));
  panel.innerHTML = panelHTML(d, { round: q.round, left: q.size - 1 });
  const h = panel.querySelector('.p-q'), text = d.q, f = figs.get(d.id);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  panel.classList.add('typing');
  let n = 0;
  h.innerHTML = '<span></span><i class="caret"></i>';
  const out = h.firstChild;
  typing = setInterval(() => {
    n += 1;
    out.textContent = text.slice(0, n);
    if (f && n % 2) f.sqV += 1.1; // 说一个字，身子颤一下
    if (n >= text.length) { clearInterval(typing); h.querySelector('.caret')?.remove(); panel.classList.remove('typing'); }
  }, 42);
}
const base = () => 'none';
async function swapPanel() {
  await panel.animate([{ opacity: 1, transform: base() }, { opacity: 0, transform: 'translateY(16px) scale(0.98)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' }).finished;
  await wait(260); // 等下一个人走到跟前再开口
  render();
  panel.animate([{ opacity: 0, transform: 'translateY(24px) scale(0.97)' }, { opacity: 1, transform: base() }], { duration: 420, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'forwards' });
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
  await wait(560);
  q.decide(d.id);
  figs.delete(d.id);
  // 开心地从左边走掉
  f.labelObj.element.style.opacity = 0;
  walkVia(f, [[FRONT.x - 1.4, FRONT.z + 0.5], [FRONT.x - 4.2, FRONT.z + 0.8]], { step: 0.8 });
  stage.tween(1500, () => {}).then(() => stage.remove(f));
  layout();
  await swapPanel();
  busy = false;
}
async function defer() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.defer(d.id);
  const f = figs.get(d.id);
  if (q.size > 1) {
    // 转身，沿着队伍右边走回最后
    const [ex, ez] = slot(q.size - 1);
    f.via = [[FRONT.x + LANE * 1.2, FRONT.z - 0.2], [ex + LANE, ez + 0.4]];
  }
  toast(q.size > 1 ? `待定：${d.who} 回到队尾，这一轮最后再问你` : '只剩这一件了，还是它');
  layout();
  await swapPanel();
  busy = false;
}
async function shelve() {
  const d = q.current;
  if (busy || !d) return;
  busy = true;
  q.shelve(d.id);
  toast(`搁置：${d.who} 去长凳上坐着`);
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
    const [ex, ez] = slot(q.size - 1);
    f.via = [[ex + LANE, ez + 0.4]];
    toast(`放回队尾：${it.who}`);
    const wasEmpty = q.size === 1;
    layout();
    if (wasEmpty) await swapPanel(); else render();
    busy = false;
    return;
  }
  if (q.current?.id === id) { f.react(); return; }
  busy = true;
  // 从队伍左边插到前面
  f.via = [[f.root.position.x - LANE, f.root.position.z + 0.2], [FRONT.x - LANE * 0.8, FRONT.z - 0.5]];
  q.pick(id);
  layout({ stagger: 60 });
  await swapPanel();
  busy = false;
};
stage.onHover = (f) => {
  document.querySelectorAll('.tag.hover').forEach((t) => t.classList.remove('hover'));
  if (f && f.itemId !== q.current?.id) f.labelObj.element.classList.add('hover');
};

// 新来的：从远处雾里一路跳过来
const arriveBtn = document.getElementById('arrive');
async function arrive() {
  const next = incoming.shift();
  arriveBtn.disabled = !incoming.length;
  if (!next) return;
  const wasEmpty = !q.current;
  const it = q.arrive({ ...next, since: Date.now() });
  const f = figFor(it);
  f.fresh = false;
  const i = q.line.indexOf(it), [x, z] = slot(i);
  f.placeAt(x + LANE * 1.6, -17, 0);
  f.size = i === 0 ? FRONT.size : LINE.size;
  f.via = [[x + LANE, z - 0.6]];
  f.viaStep = 1.25; // 远处那段跳大步，几秒就到
  layout();
  toast(`新来了：${it.who}，正往这边跳`);
  if (wasEmpty) await swapPanel(); else { const r = panel.querySelector('.p-round'); if (r) r.textContent = `第 ${q.round} 轮 · 还有 ${q.size - 1} 件`; }
}
arriveBtn.onclick = arrive;
setTimeout(() => incoming.length === INCOMING.length && arrive(), 25000);

// 开场：大家已经排好，第一个往前蹦一下开口
layout();
render();
window.__q = q;
window.__where = (id) => figs.has(id) && stage.screenOf(figs.get(id));
