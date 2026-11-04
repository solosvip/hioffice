// 工作楼层场景：一层切开的写字楼和里面的小人，下面隔着玻璃能看见下一层（也有人在里面走动），四周是信息面板。
// 调试控制条切换视角、主题色、人数、自动演示
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/CSS2DRenderer.js';
import { setupCrew } from './office/crew-ui.js';
import { setupHud } from './office/hud.js';
import { setupDaylight } from './office/daylight.js';
import { setupLightUI } from './office/light-ui.js';
import { ACCENTS, put, group, torGeo, canvasTex, FONT } from './office/kit.js';
import { X0, ZONES, SEATS, LEAD_SEAT, REPORT_SPOT } from './office/layout.js';
import { setFloorLabel } from './office/floor-sign.js';
import { buildFloor } from './office/floor-build.js';
import { LOWER_Y, floorBelow, setupLowerFloor } from './office/lower-floor.js';
import { showPlan, wireBigScreen } from './office/bigscreen.js';
import { mergeStatic } from './office/merge.js';
import { releaseOld } from './office/release.js';
import { tickLoops } from './office/loops.js';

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

// —— 场景内容：上面这层 + 下面那层，布局一样（见 floor-build.js）；换主题色时两层一起重建 ——
let building = null, floor = null, liftDoors = [], lowerDoors = [];
let accentKey = 'sage';
let below = null; // 看板里的下一层（没有就是 null，下面画一间空着的办公室）
// 下面那层的主题色：看板里那层自己定的；没定就挑一个和上面不一样的
const lowerAccent = () => (ACCENTS[below?.accent] ? below.accent : Object.keys(ACCENTS).find((k) => k !== accentKey));
function build() {
  const old = building;
  if (old) scene.remove(old);
  building = group(scene);
  floor = group(building);
  liftDoors = buildFloor(floor, ACCENTS[accentKey]).doors; // 两部电梯的门，每帧照着电梯的开关状态摆
  markers(floor);
  const low = group(building, 0, LOWER_Y, 0);
  lowerDoors = buildFloor(low, ACCENTS[lowerAccent()], { lower: true, label: below?.label ?? '' }).doors;
  // 不动的零件按材质拼起来，少画几次。两层一起拼：上下两层同一种材质的零件拼成一块，只多三角形、不多画的次数
  mergeStatic(building);
  daylight.collect(building);
  if (old) releaseOld(old, building); // 旧楼层用的显卡内存还回去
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

resize();
goView('all', true);
let hud = null;
const others = []; // 别的楼层画在场景里的小人（下面那层），也能点
const people = setupCrew({ scene, camera, dom: renderer.domElement, others, onPick: (m, c) => hud?.pick(m, c.floorId) });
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
below = floorBelow(hud.board, hud.board.current);
const lower = setupLowerFloor({ scene, board: hud.board, below });
others.push(lower.crew);
if (below) hud.attach(below.id, lower.crew);
build();
setupLightUI({ daylight });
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
  lower.update(dt, camera);
  for (const [doors, c] of [[liftDoors, people.crew], [lowerDoors, lower.crew]]) {
    doors[0]?.set(c.lifts.down.open); doors[1]?.set(c.lifts.up.open);
  }
  renderer.render(scene, camera);
  labels.render(scene, camera);
  hud.frame(); // 状态牌这一帧摆好了再摆气泡
  tickLoops(performance.now()); // 循环的小动画也在这一帧走一步
});

// 自动检查用
// fps()：从上次调用到现在实际画了几帧每秒
let fpsAt = performance.now(), fpsDrawn = 0;
const fps = () => { const t = performance.now(), v = ((drawn - fpsDrawn) * 1000) / Math.max(1, t - fpsAt); fpsAt = t; fpsDrawn = drawn; return Math.round(v); };
window.__office = { fps, get markers() { return markerGroup; }, get floor() { return floor; }, get lower() { return lower; }, camera, controls, goView, focusOn, scene, renderer, get crew() { return people.crew; }, step: (dt) => { people.update(dt); lower.update(dt, camera); }, get board() { return hud.board; } };
