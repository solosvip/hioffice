// 原型主程序：渲染、视角、点击、状态流转（排队 → 审批 → 回楼层）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { FLOORS, initialAgents, initialApprovals, INCOMING } from './data.js';
import { buildOffice, OFFICE } from './office.js';
import { buildFloor } from './floor.js';
import { makeFigure, setFigureStatus, walk, tickFigure } from './people.js';
import { drawBigScreen, drawGuideBoard } from './screen.js';
import * as ui from './ui.js';

const state = { agents: initialAgents(), approvals: initialApprovals(), incoming: [...INCOMING], tasks: [], finished: [] };
const agentById = (id) => state.agents.find((a) => a.id === id);
const floorName = (id) => FLOORS.find((f) => f.id === id)?.name || id;

// —— 渲染器、相机 ——
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);
const labels = new CSS2DRenderer();
Object.assign(labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
stage.append(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xefe9df);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cbb5, 2.2));
const sun = new THREE.DirectionalLight(0xfff4e6, 2.0);
sun.position.set(8, 16, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
camera.position.set(20, 17, 20);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.2, 0);
Object.assign(controls, { enableDamping: true, minZoom: 0.7, maxZoom: 2.6, minPolarAngle: 0.75, maxPolarAngle: 1.15 });
controls.minAzimuthAngle = Math.PI / 4 - 0.55;
controls.maxAzimuthAngle = Math.PI / 4 + 0.55;

function resize() {
  const w = window.innerWidth, h = window.innerHeight, aspect = w / h;
  const view = aspect < 0.8 ? 17 / aspect : Math.max(15, 24 / aspect);
  Object.assign(camera, { left: (-view * aspect) / 2, right: (view * aspect) / 2, top: view / 2, bottom: -view / 2 });
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  labels.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();

// —— 场景：办公室常驻，楼层按需搭 ——
const office = buildOffice();
scene.add(office.group);
const queueFigs = new Map(); // 审批编号 → 小人
let floorView = null;
let here = 'office';

function setLabels(group, on) {
  group.traverse((o) => { if (o.isCSS2DObject) { o.visible = on; o.element.style.display = on ? '' : 'none'; } });
}

function faceDesk(fig, slot) {
  fig.userData.faceY = Math.atan2(OFFICE.deskFocus[0] - slot[0], OFFICE.deskFocus[1] - slot[1]);
}

function spawnVisitor(ap, atSlot) {
  const agent = agentById(ap.agent);
  const fig = makeFigure(agent);
  setFigureStatus(fig, agent, `要你批：${ap.ask}`);
  fig.traverse((m) => { if (m.isMesh) { m.userData.action = 'agent'; m.userData.agentId = agent.id; } });
  const start = atSlot ?? OFFICE.exit;
  fig.position.set(start[0], 0, start[1]);
  office.group.add(fig);
  if (here !== 'office') setLabels(fig, false);
  queueFigs.set(ap.id, fig);
  return fig;
}

function arrangeQueue() {
  state.approvals.forEach((ap, i) => {
    const fig = queueFigs.get(ap.id);
    const slot = OFFICE.slots[Math.min(i, OFFICE.slots.length - 1)];
    const p = fig.position;
    if (Math.hypot(p.x - slot[0], p.z - slot[1]) < 0.05) return faceDesk(fig, slot);
    const fromLift = Math.hypot(p.x - OFFICE.exit[0], p.z - OFFICE.exit[1]) < 0.3;
    walk(fig, fromLift ? [OFFICE.bend, slot] : [slot], () => faceDesk(fig, slot));
  });
}

function sendBack(ap, note) {
  const fig = queueFigs.get(ap.id);
  queueFigs.delete(ap.id);
  const agent = agentById(ap.agent);
  setFigureStatus(fig, agent, note);
  fig.userData.faceY = undefined;
  walk(fig, [OFFICE.bend, OFFICE.exit], () => { fig.userData.tagEl?.remove(); office.group.remove(fig); });
}

function resolve(ap, task, note, msg) {
  state.approvals = state.approvals.filter((x) => x !== ap);
  const agent = agentById(ap.agent);
  agent.status = 'working';
  agent.task = task;
  sendBack(ap, note);
  arrangeQueue();
  ui.toast(msg);
  refresh();
}

function showApproval(agentId) {
  const ap = state.approvals.find((x) => x.agent === agentId);
  if (!ap) return;
  const agent = agentById(agentId);
  const fn = floorName(agent.floor);
  ui.openApproval(ap, agent, fn, {
    onApprove: () => resolve(ap, `按你的批准：${ap.ask}`, `回${fn}层开工`, ap.leads ? `${agent.name} 回 ${fn} 层，带 ${ap.leads} 个 Agent 开工` : `${agent.name} 回 ${fn} 层继续干活`),
    onReject: () => resolve(ap, `你没同意「${ap.ask}」，换个做法`, '回去换个做法', `已告诉 ${agent.name} 不同意，它回去换个做法`),
    onAnswer: (label) => resolve(ap, `按你选的「${label}」做`, `你选了：${label}`, `已回答 ${agent.name}：${label}`),
    onRequest: (text) => resolve(ap, `按你的要求：${text}`, '按你的要求去改', `已把你的要求交给 ${agent.name}：「${text}」`),
  });
}

// —— 视图切换 ——
function go(id) {
  if (floorView) {
    floorView.group.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
    scene.remove(floorView.group);
    floorView = null;
  }
  here = id;
  const inOffice = id === 'office';
  office.group.visible = inOffice;
  setLabels(office.group, inOffice);
  if (!inOffice) {
    floorView = buildFloor(FLOORS.find((f) => f.id === id), state.agents);
    scene.add(floorView.group);
  }
  document.getElementById('btnBack').hidden = inOffice;
  refresh();
}

function refresh() {
  drawBigScreen(office.screen, state);
  drawGuideBoard(office.guide, state);
  ui.renderHud(state, here === 'office' ? '我的办公室' : `${floorName(here)} 层`);
  const n = state.approvals.length;
  const inOffice = here === 'office';
  document.getElementById('empty').hidden = !(inOffice && n === 0);
  const hint = document.getElementById('queueHint');
  hint.hidden = !(inOffice && n > 0);
  hint.innerHTML = `<b>${n}</b> 个 Agent 在你桌前排队，点它看要你批什么`;
}

function sendTask(floorId, text) {
  const lead = state.agents.find((a) => a.floor === floorId && a.lead);
  const task = { floorName: floorName(floorId), text, stage: '已送达' };
  state.tasks.push(task);
  const late = lead.type === 'codex' && lead.status === 'working';
  ui.toast(`已交给 ${floorName(floorId)} 主管 ${lead.name}${late ? '，它忙完这一轮就看' : ''}`);
  setTimeout(() => { task.stage = '在做'; refresh(); }, late ? 9000 : 3500);
  refresh();
}

// —— 点击 ——
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let downAt = null;
function hit(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const list = [];
  if (here === 'office') {
    list.push(...office.pick);
    for (const f of queueFigs.values()) f.traverse((m) => m.isMesh && list.push(m));
  } else list.push(...floorView.pick);
  return ray.intersectObjects(list, false)[0]?.object.userData;
}
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  const u = hit(e);
  if (!u?.action) return;
  if (u.action === 'screen') ui.openScreen(office.screen.canvas);
  else if (u.action === 'guide') ui.openGuide(state, here, go);
  else if (u.action === 'phone') ui.openTask(state, 'phone', null, sendTask);
  else if (u.action === 'panel') ui.openTask(state, 'panel', null, sendTask);
  else if (u.action === 'agent' && here === 'office') showApproval(u.agentId);
  else if (u.action === 'agent') {
    const a = agentById(u.agentId);
    ui.openAgent(a, floorName(a.floor), {
      onTask: () => ui.openTask(state, 'panel', a.floor, sendTask),
      onJump: () => ui.toast(`原型演示：真实版会在 Rex 里切到 ${a.name} 的分屏`),
    });
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  renderer.domElement.style.cursor = hit(e)?.action ? 'pointer' : '';
});

// —— 按钮 ——
const $ = (id) => document.getElementById(id);
$('btnBack').addEventListener('click', () => go('office'));
$('btnGuide').addEventListener('click', () => ui.openGuide(state, here, go));
$('btnTask').addEventListener('click', () => ui.openTask(state, 'panel', here === 'office' ? null : here, sendTask));
$('btnDemo').addEventListener('click', () => {
  const ap = state.incoming.shift();
  if (!ap) return ui.toast('演示用的审批都来过了');
  const agent = agentById(ap.agent);
  agent.status = 'waiting';
  agent.task = `等你批：${ap.ask}`;
  state.approvals.push(ap);
  spawnVisitor(ap);
  arrangeQueue();
  ui.toast(`${agent.name} 从 ${floorName(agent.floor)} 层下来找你：${ap.ask}`);
  if (here !== 'office') go(here);
  else refresh();
});
$('zoomIn').addEventListener('click', () => { camera.zoom = Math.min(controls.maxZoom, camera.zoom * 1.2); camera.updateProjectionMatrix(); });
$('zoomOut').addEventListener('click', () => { camera.zoom = Math.max(controls.minZoom, camera.zoom / 1.2); camera.updateProjectionMatrix(); });
$('layer').addEventListener('click', (e) => { if (e.target.id === 'layer') ui.close(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') ui.close(); });

// —— 开场：已在排队的直接站好 ——
state.approvals.forEach((ap, i) => spawnVisitor(ap, OFFICE.slots[i]));
arrangeQueue();
refresh();
setInterval(refresh, 30000);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  [...office.group.children].forEach((c) => c.userData.body && tickFigure(c, dt));
  floorView?.figures.forEach((f) => tickFigure(f, dt));
  controls.update();
  renderer.render(scene, camera);
  labels.render(scene, camera);
});
// 测试用：算出某个东西在屏幕上的位置，让自动测试像人一样去点
function screenPoint(obj) {
  const v = new THREE.Vector3();
  obj.getWorldPosition(v);
  if (obj.userData.body) v.y += 0.9;
  v.project(camera);
  return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
}
window.__office = {
  state,
  point(kind, id) {
    if (kind === 'agent') {
      const ap = state.approvals.find((x) => x.agent === id);
      const fig = (ap && queueFigs.get(ap.id)) || floorView?.figures.find((f) => f.userData.agentId === id);
      return fig ? screenPoint(fig) : null;
    }
    const m = office.pick.find((x) => x.userData.action === kind);
    return m ? screenPoint(m) : null;
  },
};
