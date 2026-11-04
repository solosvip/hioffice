// 工作楼层场景：一层切开的写字楼和里面的小人，四周是信息面板。调试控制条切换视角、主题色、人数、自动演示
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { setupCrew } from './office/crew-ui.js';
import { setupHud } from './office/hud.js';
import { setupDaylight } from './office/daylight.js';
import { setupLightUI } from './office/light-ui.js';
import { ACCENTS, C, mat, put, group, box, cylGeo, torGeo, canvasTex, FONT } from './office/kit.js';
import { FLOOR, X0, Z0, ZONES, SEATS, LEAD_SEAT, REPORT_SPOT } from './office/layout.js';
import { buildShell } from './office/shell.js';
import { setFloorLabel } from './office/floor-sign.js';
import { longTable, leadArea, lounge, pantry, phoneBooth, standTable, windowBar } from './office/furniture.js';
import { bigScreen, showPlan, wireBigScreen } from './office/bigscreen.js';
import { mergeStatic } from './office/merge.js';
import { releaseOld } from './office/release.js';
import { tickLoops } from './office/loops.js';
import { leafyPlant, puffTree, snakePlant, bins, robotVacuum } from './office/props.js';

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // 视网膜屏按 1.5 倍画：看不出差别，要画的像素少了四成
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
stage.appendChild(renderer.domElement);
// 头顶的状态牌和名字是网页元素，叠在画面上面
const labels = new CSS2DRenderer();
labels.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
stage.appendChild(labels.domElement);

const scene = new THREE.Scene();
// 光：只从落地窗进来，跟着真实的时间、地点走（调试栏里能拖动看一天、固定白天）
const daylight = setupDaylight({ scene, renderer });

// —— 镜头 ——
const camera = new THREE.PerspectiveCamera(26, 1, 1, 260);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minPolarAngle = 0.45;
controls.maxPolarAngle = 1.2;
// 只允许从前面和右面看（左面和后面是墙）
controls.minAzimuthAngle = -0.2;
controls.maxAzimuthAngle = 1.35;
controls.minDistance = 8;
controls.maxDistance = 160;
controls.rotateSpeed = 0.6;

// 几个预设视角：目标点、方位角、俯仰角、距离（距离按画面宽度再算一次）
const VIEWS = {
  all: { target: [0.3, 0.2, 0.6], az: 0.5, polar: 0.9, fit: 25 },
  table: { target: [ZONES.table.x, 0.8, ZONES.table.z], az: 0.42, polar: 0.98, fit: 8.5 },
  lead: { target: [ZONES.lead.x, 0.8, ZONES.lead.z + 0.6], az: 0.25, polar: 0.95, fit: 6.5 },
  lounge: { target: [ZONES.lounge.x, 0.6, ZONES.lounge.z], az: 0.75, polar: 0.95, fit: 6.5 },
  core: { target: [X0 + 1.5, 1.2, 0.8], az: 1.2, polar: 1.12, fit: 9 },
};
let tween = null;
// 信息面板挡住的四边（像素）。画面中心挪到中间露出来的那块，取景也只按那块算
let insets = { top: 0, bottom: 0, left: 0, right: 0 };
function applyInsets() {
  const W = innerWidth, H = innerHeight;
  camera.setViewOffset(W, H, -(insets.left - insets.right) / 2, -(insets.top - insets.bottom) / 2, W, H);
}
// 视角的目标点和距离（goView 用它摆镜头，缩小回正也用它找全景的中心）
function pose(key) {
  const v = VIEWS[key];
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const H = innerHeight, Wm = Math.max(200, innerWidth - insets.left - insets.right), Hm = Math.max(200, H - insets.top - insets.bottom);
  const dist = v.fit / (2 * t * Math.min(Wm / H, (1.6 * Hm) / H)) * (camera.aspect < 0.9 ? 0.92 : 1);
  const target = new THREE.Vector3(...v.target);
  if (key === 'all' && camera.aspect < 0.9) target.x -= 0.8; // 竖屏时整层往中间挪一点
  const pos = new THREE.Vector3(
    target.x + Math.sin(v.az) * Math.sin(v.polar) * dist,
    target.y + Math.cos(v.polar) * dist,
    target.z + Math.cos(v.az) * Math.sin(v.polar) * dist,
  );
  return { target, pos, dist };
}
// 缩小回正：拉近看某处后再缩小，镜头的转轴跟着慢慢滑回整层的中心，缩到全景距离时正好居中。
// anchor 是最近一次拉近时看的点和距离
let anchor = null;
function recenter() {
  if (!anchor) return;
  const home = pose('all');
  if (anchor.dist >= home.dist) return;
  const d = camera.position.distanceTo(controls.target);
  const k = THREE.MathUtils.smoothstep(d, anchor.dist, home.dist);
  const want = anchor.target.clone().lerp(home.target, k);
  const delta = want.sub(controls.target);
  controls.target.add(delta);
  camera.position.add(delta);
}
function goView(key, instant = false) {
  const { target, pos, dist } = pose(key);
  anchor = { target: target.clone(), dist };
  if (instant) { controls.target.copy(target); camera.position.copy(pos); controls.update(); return; }
  tween = { t: 0, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target, toP: pos };
}
// 镜头飞到某个小人身边：保持现在的观看方向，拉近
function focusOn(p) {
  const target = new THREE.Vector3(p.x, 0.6, p.z);
  const dir = camera.position.clone().sub(controls.target).normalize();
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = 6.5 / (2 * t * Math.min(1, (innerWidth - insets.left - insets.right) / innerHeight));
  tween = { t: 0, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target, toP: target.clone().addScaledVector(dir, dist) };
  anchor = { target: target.clone(), dist };
}

// —— 场景内容：楼体 + 家具 + 绿植；换主题色时整层重建 ——
let floor = null, liftDoors = [];
let accentKey = 'sage';
function build() {
  const old = floor;
  if (old) scene.remove(old);
  const accent = ACCENTS[accentKey];
  floor = group(scene);
  liftDoors = buildShell(floor, accent).doors; // 两部电梯的门，每帧照着电梯的开关状态摆
  longTable(floor, accent);
  leadArea(floor, accent);
  lounge(floor, accent);
  bigScreen(floor);
  pantry(floor, accent, X0);
  for (const x of ZONES.booths.xs) phoneBooth(floor, accent, x, ZONES.booths.z, 0); // 两个电话间靠玻璃，门朝屋里
  standTable(floor, accent);
  windowBar(floor, accent);
  decor(floor, accent);
  markers(floor);
  mergeStatic(floor); // 不动的零件按材质拼起来，少画几次
  daylight.collect(floor);
  if (old) releaseOld(old, floor); // 旧楼层用的显卡内存还回去
}

function decor(root) {
  // 沿玻璃的绿植，和一棵靠角落的小树
  leafyPlant(root, -2.7, 0, Z0 + 0.75, 1.0, 3);
  leafyPlant(root, 2.35, 0, Z0 + 0.75, 0.9, 11);
  puffTree(root, 7.85, 0, Z0 + 0.8, 1.0, 5);
  snakePlant(root, X0 + 0.3, 0, 4.76, 1.0, 8); // 贴墙放在电梯和墙角之间，不挡电梯门
  
  bins(root, -4.9, 0, -1.2, Math.PI / 2);
  robotVacuum(root, 7.95, 4.5, Math.PI);
  // 标识墙上方的挂钟
  const clock = group(root, X0 + 0.1, 2.45, (ZONES.feature.z0 + ZONES.feature.z1) / 2, Math.PI / 2);
  put(clock, cylGeo(0.22, 0.22, 0.04), mat(C.white, { rough: 0.4 }), 0, 0, 0.02, { rx: Math.PI / 2 });
  put(clock, torGeo(0.22, 0.018), mat(C.charcoal, { rough: 0.4 }), 0, 0, 0.03);
  const hands = [[0.12, 0.016, -0.9], [0.17, 0.01, 0.7]];
  for (const [l, w, a] of hands) {
    const h = group(clock, 0, 0, 0.05);
    h.rotation.z = a;
    box(h, w, l, 0.008, mat(C.charcoal), 0, 0, 0, 0.004, { cast: false });
  }
}

// 以后小人要待的位置：六个工位、组长座、汇报位。默认隐藏，控制条打开
let markerGroup = null;
function markers(root) {
  markerGroup = group(root);
  markerGroup.userData.noMerge = true; // 能开关，不合并
  markerGroup.visible = showMarkers;
  const ring = (p, color, label) => {
    const g = group(markerGroup, p.x, 0.05, p.z);
    put(g, torGeo(0.34, 0.025), new THREE.MeshBasicMaterial({ color }), 0, 0, 0, { rx: Math.PI / 2, cast: false, receive: false });
    const tex = canvasTex(256, 64, (c, W, H) => {
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.roundRect(0, 0, W, H, 32); c.fill();
      c.fillStyle = '#1b1d22'; c.font = `600 34px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, W / 2, H / 2 + 1);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    s.scale.set(1.1, 0.275, 1);
    s.position.y = 1.45;
    s.renderOrder = 10;
    g.add(s);
  };
  SEATS.forEach((p, i) => ring(p, 0x23b26d, `工位 ${i + 1}`));
  ring(LEAD_SEAT, 0x2f7cf6, '组长');
  ring(REPORT_SPOT, 0xf4a21f, '汇报位');
}

// —— 控制条 ——
let showMarkers = false;
function segment(id, onPick) {
  const el = document.getElementById(id);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b.dataset.v);
  });
}
document.getElementById('segAccent').innerHTML = Object.entries(ACCENTS).map(([k, a], i) =>
  `<button data-v="${k}" aria-pressed="${i === 0}"><i style="--c:#${a.main.toString(16).padStart(6, '0')}"></i>${a.name}</button>`).join('');
segment('segAccent', (v) => { accentKey = v; build(); });
segment('segView', (v) => goView(v));
document.getElementById('btnMarkers').addEventListener('click', (e) => {
  showMarkers = !showMarkers;
  e.currentTarget.setAttribute('aria-pressed', String(showMarkers));
  markerGroup.visible = showMarkers;
});

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  applyInsets();
  camera.updateProjectionMatrix();
}
const currentView = () => document.querySelector('#segView [aria-pressed="true"]').dataset.v;
// 窗口变了：先按旧的面板尺寸取景，面板量完新尺寸后（setInsets）再取一次
let refit = false;
addEventListener('resize', () => { resize(); goView(currentView(), true); refit = true; });

build();
setupLightUI({ daylight });
resize();
goView('all', true);
let hud = null;
const people = setupCrew({ scene, camera, dom: renderer.domElement, onPick: (m) => hud?.pick(m) });
let firstInsets = true;
// 世界坐标 → 屏幕像素（气泡跟着小人走要用）
const _p = new THREE.Vector3();
const project = (v) => { _p.copy(v).project(camera); return _p.z < 1 ? { x: (_p.x + 1) / 2 * innerWidth, y: (1 - _p.y) / 2 * innerHeight } : null; };
hud = setupHud({
  crew: people.crew,
  focusOn,
  project,
  setInsets(v) {
    insets = v;
    applyInsets();
    camera.updateProjectionMatrix();
    if (firstInsets || refit) { firstInsets = refit = false; goView(currentView(), true); }
  },
  onPlan: showPlan,
});
setFloorLabel(hud.board.floor(hud.board.current)?.label); // 楼板上的发光楼层号用看板里这一层的楼层号
wireBigScreen({ camera, dom: renderer.domElement, blockers: () => people.crew.figures.map((f) => f.body), onOpen: () => hud.openPlan() });

// 每秒最多画 30 帧：小人的动作慢，30 帧看着一样顺，电脑的活少一半。
// 页面切到后台时浏览器自己会停掉这个循环
const FRAME = 1 / 30;
const clock = new THREE.Clock();
let wait = 0, drawn = 0;
renderer.setAnimationLoop(() => {
  wait += clock.getDelta();
  // 不画的这一帧也算一下镜头惯性，拖动后的手感和不限帧时一样（只改镜头位置，很便宜）
  if (wait < FRAME - 0.002) { controls.update(); return; }
  const dt = Math.min(wait, 0.05);
  wait = 0;
  drawn++;
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
    controls.target.lerpVectors(tween.fromT, tween.toT, k);
    camera.position.lerpVectors(tween.fromP, tween.toP, k);
    if (tween.t >= 1) tween = null;
  } else recenter();
  controls.update();
  people.update(dt);
  const { down, up } = people.crew.lifts;
  liftDoors[0]?.set(down.open); liftDoors[1]?.set(up.open);
  renderer.render(scene, camera);
  labels.render(scene, camera);
  hud.frame(); // 状态牌这一帧摆好了再摆气泡
  tickLoops(performance.now()); // 循环的小动画也在这一帧走一步
});

// 自动检查用
// fps()：从上次调用到现在实际画了几帧每秒
let fpsAt = performance.now(), fpsDrawn = 0;
const fps = () => { const t = performance.now(), v = ((drawn - fpsDrawn) * 1000) / Math.max(1, t - fpsAt); fpsAt = t; fpsDrawn = drawn; return Math.round(v); };
window.__office = { fps, get markers() { return markerGroup; }, get floor() { return floor; }, camera, controls, goView, focusOn, scene, renderer, get crew() { return people.crew; }, step: (dt) => people.update(dt), get board() { return hud.board; } };
