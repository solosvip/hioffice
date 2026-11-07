// 我的办公室（先只有背景）：上帝视角正俯视，各组的办公室平铺在一块地上，屋顶揭掉看得到里面的人。
// 镜头在正上方直直往下看，慢慢漂一点；阳光斜着照，墙和人都有影子。信息面板以后一块一块加在上面。
import * as THREE from 'three';
import { sample } from './data.js';
import { layout } from './campus.js';
import { buildRoom } from './room.js';
import { buildOutdoors } from './outdoors.js';
import { mergeStatic } from '../../../办公楼/office/merge.js';

const FOV = 18;          // 视角窄一点：从正上方看接近平面图，边上的墙只露一点点厚
const MARGIN = 2.4;      // 园区四周多露一圈
const DRIFT = [0.7, 0.45, 47, 61]; // 镜头漂移：左右、上下多远，各多少秒一个来回

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb8c4b1);
const plan = layout(sample().floors);
const { box } = plan;

// 光：天光打底，太阳从左上斜照下来，影子往右下落
scene.add(new THREE.HemisphereLight(0xfffaf2, 0xd2d8c8, 1.15));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.2);
sun.position.set(-9, 26, -7);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const S = Math.max(box.x1 - box.x0, box.z1 - box.z0) / 2 + 8;
Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 80 });
sun.shadow.radius = 5; sun.shadow.blurSamples = 10; sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const world = new THREE.Group(); scene.add(world);
const rooms = plan.rooms.map((r, i) => buildRoom(world, r, i));
const outdoors = buildOutdoors(world, plan);
mergeStatic(world); // 不动的墙、桌子、树按材质拼起来，少画几次

// —— 镜头：正上方往下看，屏幕的上方是北（-z）——
const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);
camera.up.set(0, 0, -1);
let height = 40;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  height = Math.max((box.z1 - box.z0 + MARGIN * 2) / (2 * t), (box.x1 - box.x0 + MARGIN * 2) / (2 * t * camera.aspect));
}
addEventListener('resize', resize);
resize();
const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
function place(t) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dx = still ? 0 : Math.sin((t * 2 * Math.PI) / DRIFT[2]) * DRIFT[0];
  const dz = still ? 0 : Math.sin((t * 2 * Math.PI) / DRIFT[3]) * DRIFT[1];
  camera.position.set(cx + dx, height, cz + dz);
  camera.lookAt(cx + dx, 0, cz + dz);
}

const clock = new THREE.Clock();
let t = 0; // 画面里的时间：每推一步加 dt（测试手动推画面时也会往前走）
function step(dt) {
  t += dt;
  for (const r of rooms) r.tick(dt, t);
  outdoors.tick(dt, t);
  place(t);
}
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  step(dt);
  renderer.render(scene, camera);
});

window.__room = { plan, rooms, outdoors, camera, renderer, scene, step };
