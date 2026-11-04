// 小人形状目录：十种连续曲率的形状排成两排，可转着看；控制条切换状态、眼睛、动作、换一组颜色
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { Figure, PALETTE } from './figure.js';
import { getShape, SHAPE_KEYS } from './shapes.js';

const stage = document.getElementById('stage');

// —— 画面：透明底（地面就是网页背景），柔和阴影，色彩不跑偏 ——
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
stage.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
stage.appendChild(labels.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d3ca, 1.15));
const key = new THREE.DirectionalLight(0xfff4e8, 2.1);
key.position.set(-2.2, 10, 4.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -8; key.shadow.camera.right = 8;
key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
key.shadow.camera.near = 1; key.shadow.camera.far = 24;
key.shadow.radius = 9;
key.shadow.blurSamples = 20;
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new THREE.DirectionalLight(0xeef3ff, 0.9);
rim.position.set(4, 3.5, -6);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.16 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// —— 镜头：正常透视、偏长焦 ——
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 120);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minPolarAngle = 0.7;
controls.maxPolarAngle = 1.42;
controls.minDistance = 5;
controls.maxDistance = 40;
controls.rotateSpeed = 0.7;

// —— 十种形状，每个一种颜色；“换一组颜色”时整体轮换 ——
const COLORS = Object.keys(PALETTE);
const STATUS = ['working', 'waiting', 'working', 'done', 'idle', 'error', 'working', 'done', 'waiting', 'working'];
let colorOffset = 0;
let eyeStyle = 'pill';

function labelFor(shapeKey, colorKey) {
  const el = document.createElement('div');
  el.className = 'fig-label';
  el.innerHTML = `<div class="in"><b>${getShape(shapeKey).label}</b><span>${PALETTE[colorKey].name}</span></div>`;
  return el;
}

let figures = [];
function build() {
  const old = figures;
  figures = SHAPE_KEYS.map((shape, i) => {
    // 每次隔 4 个颜色取（4 和 15 互质），十个小人颜色不重复
    const colorKey = COLORS[(i * 4 + colorOffset) % COLORS.length];
    const f = new Figure({ shape, color: PALETTE[colorKey].hex, status: old[i]?.status ?? STATUS[i], eyeStyle, label: labelFor(shape, colorKey) });
    f.sampleStatus = STATUS[i];
    return f;
  });
  for (const f of old) {
    scene.remove(f.root);
    f.root.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
    f.body.material.dispose();
  }
  for (const f of figures) scene.add(f.root);
  bodies = figures.map((f) => f.body);
  layout();
}

function layout() {
  const narrow = innerWidth / innerHeight < 0.9;
  const cols = narrow ? 3 : 5;
  const rows = Math.ceil(figures.length / cols);
  const sx = narrow ? 1.9 : 1.85, sz = narrow ? 3.9 : 3.3;
  figures.forEach((f, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const inRow = Math.min(cols, figures.length - row * cols); // 最后一排不满时居中
    f.placeAt((col - (inRow - 1) / 2) * sx, (row - (rows - 1) / 2) * sz, 0);
  });
  // 按画面大小算镜头距离：左右放得下、上下给标题和控制条留出空间
  const polar = narrow ? 0.78 : 1.02;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const W = (cols - 1) * sx + 1.6;
  const H = ((rows - 1) * sz + 1.4) * Math.cos(polar) + 1.5 * Math.sin(polar);
  const dist = Math.max(W / (2 * t * camera.aspect * (narrow ? 0.98 : 0.9)), H / (2 * t * (narrow ? 0.6 : 0.66)));
  const target = new THREE.Vector3(0, 0.45, narrow ? 1.1 : 0.15);
  controls.target.copy(target);
  camera.position.set(0, target.y + Math.cos(polar) * dist, target.z + Math.sin(polar) * dist);
  camera.lookAt(target);
  controls.update();
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  labels.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  layout();
}

// —— 鼠标：靠近会被看，点一下会跳 ——
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerInside = false;
let downAt = null;
let bodies = [];

function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(bodies, false)[0];
  return hit ? figures[bodies.indexOf(hit.object)] : null;
}
renderer.domElement.addEventListener('pointermove', (e) => {
  pointerInside = true;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (!downAt) stage.className = 'stage ' + (pick(e) ? 'point' : 'grab');
});
renderer.domElement.addEventListener('pointerleave', () => { pointerInside = false; });
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  const moved = downAt ? Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) : 99;
  downAt = null;
  if (moved < 6) pick(e)?.react();
});

// —— 控制条 ——
function segment(id, onPick) {
  const box = document.getElementById(id);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b.dataset.v);
  });
}
segment('segStatus', (v) => figures.forEach((f) => f.setStatus(v === 'mixed' ? f.sampleStatus : v)));
segment('segEyes', (v) => { eyeStyle = v; figures.forEach((f) => f.setEyeStyle(v)); });
document.getElementById('btnHop').addEventListener('click', () => {
  figures.forEach((f, i) => setTimeout(() => f.hop({ height: 0.34 }), i * 70));
});
document.getElementById('btnWalk').addEventListener('click', () => {
  figures.forEach((f, i) => setTimeout(() => f.walkLoop(0.55, 8), i * 90));
});
document.getElementById('btnColors').addEventListener('click', () => {
  colorOffset = (colorOffset + 1) % COLORS.length;
  build();
});

// 色板：十五种颜色一排小圆点
document.getElementById('palette').innerHTML = COLORS.map((k) => {
  const hex = '#' + PALETTE[k].hex.toString(16).padStart(6, '0');
  return `<i style="--c:${hex}" title="${PALETTE[k].name}" aria-label="${PALETTE[k].name}"></i>`;
}).join('');

build();
addEventListener('resize', resize);
resize();

// —— 动画 ——
const clock = new THREE.Clock();
const ctx = { camera, pointerRay: null };
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  controls.update();
  if (pointerInside) {
    raycaster.setFromCamera(ndc, camera);
    ctx.pointerRay = raycaster.ray;
  } else ctx.pointerRay = null;
  for (const f of figures) f.update(dt, ctx);
  renderer.render(scene, camera);
  labels.render(scene, camera);
});

// 自动检查用
window.__figs = { get figures() { return figures; }, camera, point(i) {
  const v = new THREE.Vector3(0, 0.5, 0);
  figures[i].root.localToWorld(v);
  v.project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
} };
