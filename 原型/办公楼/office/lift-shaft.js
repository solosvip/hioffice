// 电梯：核心筒墙（开两个门洞）、墙外面贴着的玻璃电梯井、井里上下走的玻璃轿厢（见 lift-car.js）、门框、会开关的门、
// 门上的楼层显示和按钮。门是两扇从中间往两边滑的，开的时候滑进墙里藏起来。
// 对外：liftCore(root) → 两部电梯 [{ show(lift) }]，顺序同 ZONES.lifts；每帧照着那部电梯（lift.js）摆门和轿厢
// setLiftFloor('7F')：门上楼层屏写的字；楼层重建时沿用最后一次的
import * as THREE from 'three';
import { C, mat, metal, glow, put, box, group, rboxGeo, canvasTex, FONT, roundRect, inkSpan } from './kit.js';
import { FLOOR, X0, Z0, Z1, ZONES, LIFT, SHAFT_OUT } from './layout.js';
import { liftCar } from './lift-car.js';
import { carFade } from './lift.js';

// [a, b] 去掉 cuts 里那几段（cuts 从小到大、都在 [a, b] 里），剩下的每一段交给 fn
function spans(a, b, cuts, fn) {
  let at = a;
  for (const [c0, c1] of cuts) { if (c0 > at) fn(at, c0); at = c1; }
  if (b > at) fn(at, b);
}

// 楼层屏只写数字（看板给的是 '7F' 这样的）；数据没到、没有项目时空着，只剩箭头。两部电梯共用一张贴图
let floorNo = '';
let screen = null;

export function liftCore(root) {
  const { h, core } = FLOOR;
  const L = ZONES.lifts, { door: DW, doorH: DH } = LIFT;
  const plaster = mat(C.warmWhite, { rough: 0.9 });
  const doorCuts = L.map((zc) => [zc - DW / 2, zc + DW / 2]);
  const slab = (w, hh, z0, z1, m, x, y, r = 0.005, o) => box(root, w, hh, z1 - z0, m, x, y, (z0 + z1) / 2, r, o);

  // 核心筒墙：门洞两边到顶，门洞上面一段过梁
  const wx = X0 - core / 2;
  spans(Z0, Z1, doorCuts, (z0, z1) => slab(core, h, z0, z1, plaster, wx, 0, 0.02));
  for (const [z0, z1] of doorCuts) slab(core, h - DH, z0, z1, plaster, wx, DH);
  // 踢脚线（门洞处断开）
  spans(Z0, Z1, doorCuts, (z0, z1) => slab(0.025, 0.08, z0, z1, mat(C.putty), X0 + 0.012, 0, 0.006, { cast: false }));
  // 墙顶断面：浅灰，像建筑模型的剖切面
  box(root, core + 0.02, 0.02, FLOOR.d + 0.02, mat(C.putty, { rough: 1 }), wx, h, 0, 0.005, { cast: false });

  shaft(root);

  // 电梯厅墙面：两部电梯所在那段贴浅石材（门洞处断开）
  const stone = mat(0xe4dacb, { rough: 0.55 });
  spans(L[0] - 0.95, L[L.length - 1] + 0.95, doorCuts, (z0, z1) => slab(0.04, h, z0, z1, stone, X0 + 0.02, 0, 0.01));
  for (const [z0, z1] of doorCuts) slab(0.04, h - DH, z0, z1, stone, X0 + 0.02, DH);
  buttons(root, (L[0] + L[1]) / 2);
  screen = canvasTex(256, 96, drawScreen);
  return L.map((zc) => {
    const doors = doorway(root, zc), car = liftCar(root, zc);
    return { show(lift) { doors.set(lift.open); const y = lift.y; car.move(y, carFade(y)); } };
  });
}

// 电梯井：贴在墙外面的玻璃井，两部并排。框架和核心筒墙同一种暖白（和墙连成一体，不用深色框），玻璃和幕墙一样；
// 楼板那一圈接着绕过井外面（米白），顶上一道暖白横梁；井往下穿过楼板，跟楼板下面的外立面一样越往下越淡。
// 顶上敞着（这栋楼是切开看的，没有顶），从上面能看见轿厢顶
function shaft(root) {
  const { h, core, slab: t } = FLOOR;
  const L = ZONES.lifts, CW = LIFT.width;
  const za = L[0] - CW / 2 - 0.1, zb = L[L.length - 1] + CW / 2 + 0.1, zm = (L[0] + L[1]) / 2;
  const xo = SHAFT_OUT, xi = X0 - core; // 玻璃外皮、贴墙那边
  const yb = -t - 2.7, H = h - yb;      // 往下淡出到哪、井一共多高
  // 淡出：楼板底面以上一样清楚，往下渐渐看不见（贴图从上往下对应井从顶到底）
  const k0 = (h + t) / H;
  const fade = canvasTex(4, 128, (g, W, Hh) => {
    const gr = g.createLinearGradient(0, 0, 0, Hh);
    gr.addColorStop(0, '#fff'); gr.addColorStop(k0, '#fff'); gr.addColorStop(k0 + (1 - k0) * 0.6, '#3a3a3a'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  }, { srgb: false });
  const glass = new THREE.MeshPhysicalMaterial({
    color: C.glass, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16,
    envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide, alphaMap: fade,
  });
  const pane = (w, x, z, ry) => put(root, new THREE.PlaneGeometry(w, H), glass, x, yb + H / 2, z, { ry, cast: false, receive: false });
  pane(zb - za, xo, (za + zb) / 2, Math.PI / 2);
  for (const z of [za, zm, zb]) pane(xi - xo, (xo + xi) / 2, z, 0);
  // 竖梃：外面三根、贴墙三根；一起往下淡出，合成一次画完（半透明的不会被 mergeStatic 拼起来）
  const postMat = new THREE.MeshStandardMaterial({ color: C.warmWhite, roughness: 0.9, alphaMap: fade, transparent: true });
  const at = [xo, xi].flatMap((x) => [za, zm, zb].map((z) => [x, z]));
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, H, 0.06), postMat, at.length);
  const o = new THREE.Object3D();
  at.forEach(([x, z], i) => { o.position.set(x, yb + H / 2, z); o.updateMatrix(); posts.setMatrixAt(i, o.matrix); });
  posts.computeBoundingSphere();
  root.add(posts);
  // 横梁：楼板那一圈（和楼板同一种米白、一样厚），顶上一道和墙一样的暖白
  const slabMat = mat(C.white, { rough: 0.85 }), beam = mat(C.warmWhite, { rough: 0.9 });
  for (const [y, hh, m] of [[-t, t, slabMat], [h - 0.06, 0.06, beam]]) {
    box(root, 0.08, hh, zb - za + 0.08, m, xo, y, (za + zb) / 2, 0.01);
    for (const z of [za, zb]) box(root, xi - xo, hh, 0.08, m, (xo + xi) / 2, y, z, 0.01);
  }
  box(root, xi - xo, 0.06, 0.06, beam, (xo + xi) / 2, h - 0.06, zm, 0.01); // 两部之间顶上一道
}

// 门洞：门框、门槛、门上的楼层显示，和两扇会动的门
function doorway(root, zc) {
  const { door: DW, doorH: DH } = LIFT;
  const frame = mat(0xd9d6d0, { metal: 0.2, rough: 0.32 });
  for (const s of [-1, 1]) box(root, 0.07, DH + 0.07, 0.07, frame, X0 + 0.035, 0, zc + s * (DW / 2 + 0.035), 0.01);
  box(root, 0.07, 0.07, DW + 0.14, frame, X0 + 0.035, DH, zc, 0.01);
  box(root, FLOOR.core + 0.04, 0.012, DW, metal(C.steel, 0.3), X0 - FLOOR.core / 2 + 0.02, 0, zc, 0.004, { cast: false });
  display(root, zc, screen);
  // 两扇门藏在墙面里面一点，从中间往两边滑；开到底时整扇滑进墙里。会动，不拼进大网格
  const leaf = mat(0xe6e3de, { metal: 0.15, rough: 0.3 });
  const g = group(root, X0 - 0.05, 0, zc);
  g.userData.noMerge = true;
  const leaves = [-1, 1].map((s) => box(g, 0.04, DH, DW / 2 - 0.006, leaf, 0, 0, s * DW / 4, 0.006));
  return {
    set(k) { leaves.forEach((m, i) => { m.position.z = (i ? 1 : -1) * (DW / 4 + k * DW / 2 * 1.02); }); },
  };
}

function drawScreen(c, W, H) {
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#16181c'; roundRect(c, 0, 0, W, H, 18); c.fill();
  const font = `600 56px ${FONT}`;
  c.font = font; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  // 箭头和数字当一组摆正中。按字实际画到的地方量（数字四边自带的空白不一样，换台电脑字体也会差一点），一位、两位数都不偏
  const [a, b, up, low] = floorNo ? inkSpan(font, floorNo) : [0, 0, 0, 0];
  const arrow = 28, tall = 26, gap = 32;
  const x = (W - arrow - (floorNo ? gap + b - a : 0)) / 2, top = (H - tall) / 2;
  if (floorNo) { c.fillStyle = '#f5f7fa'; c.fillText(floorNo, x + arrow + gap - a, Math.round((H - up - low) / 2)); }
  c.fillStyle = '#5fd39a';
  c.beginPath(); c.moveTo(x + arrow / 2, top); c.lineTo(x + arrow, top + tall); c.lineTo(x, top + tall); c.closePath(); c.fill();
}

export function setLiftFloor(label) {
  const next = String(label ?? '').replace(/F$/, '').trim();
  if (next === floorNo) return;
  floorNo = next;
  if (!screen) return;
  drawScreen(screen.image.getContext('2d'), screen.image.width, screen.image.height);
  screen.needsUpdate = true;
}

function display(root, zc, tex) {
  // 画布圆角外面是空的：按透明度挑掉，不然四个角画成黑的，圆角屏看着是个方块
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 }));
  disp.position.set(X0 + 0.05, LIFT.doorH + 0.3, zc);
  disp.rotation.y = Math.PI / 2;
  root.add(disp);
}

function buttons(root, zc) {
  const g = group(root, X0 + 0.05, 1.05, zc, Math.PI / 2);
  box(g, 0.16, 0.34, 0.025, metal(0xc6c9ce, 0.3), 0, 0, 0, 0.012);
  put(g, rboxGeo(0.07, 0.07, 0.02, 0.035), glow(0xffffff, 0.9), 0, 0.24, 0.025);
  put(g, rboxGeo(0.07, 0.07, 0.02, 0.035), mat(0xe4e6ea, { metal: 0.3, rough: 0.4 }), 0, 0.1, 0.025);
}
