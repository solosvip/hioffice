// 沙盘里的微缩办公楼：一块木底座上叠几层楼，每层像拉开前墙的娃娃屋，里面几张桌子、几个小人；
// 顶层是我的办公室（四面玻璃、暖光、一张大桌和一块大屏）；楼左边一部玻璃外挂电梯上上下下。
// 只管搭模型和让它动起来（小人晃、电梯走、等你的那层呼吸灯）；镜头、鼠标、转场在 sandbox.js
// 对外：buildModel(scene, floors) → { floorsById, liftCar, tick(dt, t), setPulled(id, k), H, W, D, topY }
import * as THREE from 'three';
import { C, ACCENTS, mat, glow, rboxGeo, capGeo, sphGeo, put, box } from '../../../办公楼/office/kit.js';
import { PALETTE } from '../../../办公楼/figure.js';

export const TOP_H = 1.0; // 顶层（我的办公室）的层高
export const W = 6.4, D = 2.8, H = 0.84;  // 一层楼的宽、进深、层高
const SLAB = 0.12, BASE = 0.35;            // 楼板厚、底座高
const ST = { working: 0x23b26d, waiting: 0xf4a21f, done: 0x2f7cf6, idle: 0xb8bdc6, error: 0xef4d4d };
const BODY = ['coral', 'ocean', 'matcha', 'lemon', 'grape', 'teal', 'peach', 'haze', 'apricot', 'mint'];

// 一个小人：胶囊身体、两只黑眼睛、头顶一颗状态灯
function tinyFigure(parent, color, status, x, z, ry) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = ry;
  put(g, capGeo(0.085, 0.1), mat(color, { rough: 0.62 }), 0, 0.135, 0);
  for (const s of [-1, 1]) put(g, sphGeo(10), mat(C.charcoal), s * 0.032, 0.19, 0.078, { s: 0.014, cast: false });
  const lamp = put(g, sphGeo(12), glow(ST[status], 1.1), 0, 0.34, 0, { s: 0.032, cast: false });
  parent.add(g);
  return { g, lamp, status, phase: Math.random() * 6.28 };
}

function desk(parent, x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  box(g, 0.46, 0.03, 0.26, mat(C.oak), 0, 0.17, 0, 0.01);
  for (const s of [-1, 1]) box(g, 0.03, 0.17, 0.22, mat(C.oakLight), s * 0.2, 0, 0, 0.005);
  box(g, 0.15, 0.075, 0.012, mat(C.screen, { rough: 0.4 }), 0, 0.2, -0.07, 0.004); // 屏幕（矮一点，从上往下看露得出脸）
  return g;
}

function plant(parent, x, z, s = 1) {
  put(parent, rboxGeo(0.12 * s, 0.12 * s, 0.12 * s, 0.02), mat(C.pot), x, 0.06 * s, z);
  put(parent, sphGeo(12), mat(C.leaf), x, 0.2 * s, z, { s: 0.11 * s });
  put(parent, sphGeo(12), mat(C.leafDark), x + 0.05 * s, 0.27 * s, z - 0.03, { s: 0.07 * s });
}

// 一层楼：楼板、后墙、两侧短墙、地毯、按人数摆的桌子和小人；前面敞开
function storey(root, f, y, i) {
  const A = ACCENTS[f.accent] ?? ACCENTS.sage;
  const g = new THREE.Group(); g.position.y = y; root.add(g);
  const inner = new THREE.Group(); g.add(inner); // 拉出来时整层往前滑的那部分
  box(inner, W, SLAB, D, mat(C.stone, { rough: 0.85 }), 0, -SLAB, 0, 0.03);
  box(inner, W - 1.4, 0.012, D - 0.9, mat(A.soft, { rough: 0.95 }), -0.2, 0, 0.05, 0.12); // 地毯
  box(inner, W, H - SLAB, 0.08, mat(C.warmWhite, { rough: 0.9 }), 0, 0, -D / 2 + 0.04, 0.01); // 后墙
  box(inner, 0.08, H - SLAB, D * 0.55, mat(C.warmWhite, { rough: 0.9 }), W / 2 - 0.04, 0, -D * 0.225, 0.01); // 右侧短墙
  box(inner, W - 0.2, H - SLAB - 0.02, 0.02, mat(A.soft, { rough: 0.95 }), 0, 0.01, -D / 2 + 0.09, 0.005); // 后墙刷成这层的主题色
  const glass = new THREE.MeshPhysicalMaterial({ color: C.glass, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false });
  put(inner, new THREE.PlaneGeometry(W - 0.1, H - SLAB), glass, 0, (H - SLAB) / 2, D / 2 - 0.02, { cast: false, receive: false });
  // 桌子和人：两排，人坐在桌子后面、面朝外（看得见脸），屏幕背对着我们
  const people = [];
  const n = f.members.length, cols = Math.max(2, Math.ceil(n / 2));
  f.members.forEach((m, k) => {
    const row = k % 2, col = Math.floor(k / 2);
    const sp = (W - 1.8) / cols; // 前排比后排错开半个桌位，前后不挡
    const x = -W / 2 + 0.75 + (col + 0.5) * sp + (row ? sp / 2 : 0), z = row ? 0.5 : -0.4;
    desk(inner, x, z, Math.PI).scale.setScalar(1.05);
    const color = PALETTE[BODY[(i * 3 + k) % BODY.length]].hex;
    const p = tinyFigure(inner, color, m.status, x, z - 0.26, 0);
    p.g.scale.setScalar(1.75);
    people.push(p);
  });
  plant(inner, W / 2 - 0.35, -D / 2 + 0.35);
  // 等你的那层：楼板前沿一条会呼吸的灯带
  const edgeMat = glow(0xffffff, 0).clone();
  const edge = put(inner, rboxGeo(W - 0.2, 0.03, 0.03, 0.01), edgeMat, 0, -SLAB / 2, D / 2 + 0.005, { cast: false });
  return { g, inner, people, edge, data: f, y };
}

// 顶层：我的办公室。四面玻璃、一张大桌、我坐在桌前，桌对面一块大屏，旁边沙发和植物
function penthouse(root, f, y) {
  const g = new THREE.Group(); g.position.y = y; root.add(g);
  const inner = new THREE.Group(); g.add(inner);
  const w = W * 0.7, d = D * 0.86, h = TOP_H;
  box(inner, W + 0.2, SLAB, D + 0.2, mat(C.white, { rough: 0.85 }), 0, -SLAB, 0, 0.04);
  box(inner, w, 0.012, d, mat(C.oakLight, { rough: 0.8 }), 0, 0, 0, 0.02); // 木地板
  box(inner, w, 0.1, d, mat(C.white, { rough: 0.85 }), 0, h, 0, 0.03);     // 屋顶
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(inner, 0.05, h, 0.05, mat(C.warmWhite), sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.01);
  const glass = new THREE.MeshPhysicalMaterial({ color: C.glass, roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    put(inner, new THREE.PlaneGeometry(w, h), glass, 0, h / 2, s * d / 2, { cast: false, receive: false });
    put(inner, new THREE.PlaneGeometry(d, h), glass, s * w / 2, h / 2, 0, { ry: Math.PI / 2, cast: false, receive: false });
  }
  // 大桌和我
  box(inner, 0.9, 0.035, 0.42, mat(C.walnut), -0.4, 0.2, 0.15, 0.012);
  for (const s of [-1, 1]) box(inner, 0.035, 0.2, 0.36, mat(C.walnutDark), -0.4 + s * 0.4, 0, 0.15, 0.006);
  box(inner, 0.22, 0.13, 0.012, mat(C.screen, { rough: 0.4 }), -0.55, 0.235, 0.02, 0.004);
  box(inner, 0.22, 0.13, 0.012, mat(C.screen, { rough: 0.4 }), -0.27, 0.235, 0.02, 0.004);
  const me = tinyFigure(inner, PALETTE.cloud.hex, 'working', -0.4, 0.5, Math.PI);
  me.g.scale.setScalar(1.25); me.lamp.visible = false;
  // 墙上大屏：全楼一张图（亮的格子是各层）
  const scr = put(inner, rboxGeo(1.0, 0.55, 0.03, 0.01), glow(0x2c3340, 0.6), 0.55, 0.5, -d / 2 + 0.12, { cast: false });
  const cells = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const m = glow(ST.working, 0.9).clone();
    cells.push(put(inner, rboxGeo(0.13, 0.08, 0.01, 0.005), m, 0.55 - 0.42 + c * 0.168, 0.7 - r * 0.13, -d / 2 + 0.14, { cast: false }));
  }
  // 沙发和植物
  box(inner, 0.6, 0.1, 0.24, mat(ACCENTS.apricot.main, { rough: 0.95 }), 0.6, 0, 0.55, 0.04);
  box(inner, 0.6, 0.12, 0.07, mat(ACCENTS.apricot.deep, { rough: 0.95 }), 0.6, 0.1, 0.66, 0.03);
  plant(inner, w / 2 - 0.25, -d / 2 + 0.25, 1.4);
  plant(inner, -w / 2 + 0.22, d / 2 - 0.22, 1.1);
  // 屋顶花园
  for (const [x, z, s] of [[-1.6, -0.6, 1.3], [1.7, 0.5, 1.6], [2.3, -0.8, 1.1], [-2.3, 0.7, 1]]) plant(g, x, z, s);
  return { g, inner, people: [me], edge: null, data: f, y, cells, scr };
}

export function buildModel(scene, floors) {
  const root = new THREE.Group(); scene.add(root);
  // 木底座 + 一圈小树
  box(root, W + 1.8, BASE, D + 1.6, mat(C.walnut, { rough: 0.7 }), 0, -BASE - SLAB, 0, 0.06);
  box(root, W + 1.6, 0.02, D + 1.4, mat(C.felt, { rough: 1 }), 0, -SLAB, 0, 0.04);
  for (const [x, z] of [[-W / 2 - 0.55, D / 2 + 0.3], [W / 2 + 0.5, D / 2 + 0.35], [W / 2 + 0.55, -D / 2 - 0.2], [-W / 2 - 0.5, -D / 2 - 0.25]]) plant(root, x, z, 1.5);

  const list = [...floors].reverse(); // 从下往上搭
  const byId = {};
  let y = 0;
  list.forEach((f, i) => {
    const s = f.id === 'me' ? penthouse(root, f, y) : storey(root, f, y, i);
    s.pull = 0; s.pullTo = 0;
    byId[f.id] = s;
    y += f.id === 'me' ? TOP_H + SLAB : H;
  });
  const topY = y;
  // 玻璃外挂电梯：楼左边一根细井道，轿厢在各层之间来回
  const shaftX = -W / 2 - 0.32;
  for (const sz of [-1, 1]) box(root, 0.04, topY, 0.04, mat(C.warmWhite), shaftX + 0.0, 0, sz * 0.24, 0.01);
  const car = new THREE.Group(); root.add(car);
  box(car, 0.4, 0.03, 0.44, mat(C.white), shaftX, 0, 0, 0.01);
  box(car, 0.4, 0.03, 0.44, mat(C.white), shaftX, H * 0.62, 0, 0.01);
  const carGlass = new THREE.MeshPhysicalMaterial({ color: C.glass, roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  put(car, new THREE.PlaneGeometry(0.44, H * 0.6), carGlass, shaftX - 0.2, H * 0.31, 0, { ry: Math.PI / 2, cast: false });
  tinyFigure(car, PALETTE.teal.hex, 'working', shaftX + 0.02, 0, -Math.PI / 2).lamp.visible = false;
  const stops = list.map((f) => byId[f.id].y);
  const lift = { at: 0, from: 0, to: 0, t: 0, wait: 2 };

  function tick(dt, t) {
    for (const s of Object.values(byId)) {
      // 拉出来：鼠标放上去的那层往前滑一点
      s.pull += (s.pullTo - s.pull) * Math.min(1, dt * 10);
      s.inner.position.z = s.pull * 0.7;
      for (const p of s.people) {
        const b = p.status === 'working' ? Math.abs(Math.sin(t * 6 + p.phase)) * 0.018 : Math.sin(t * 1.6 + p.phase) * 0.006;
        p.g.position.y = b;
        if (p.status === 'waiting' || p.status === 'error') p.lamp.scale.setScalar(0.032 * (1 + 0.3 * Math.sin(t * 5 + p.phase)));
      }
      if (s.edge) {
        const wait = s.people.some((p) => p.status === 'waiting'), err = s.people.some((p) => p.status === 'error');
        s.edge.material.emissive.setHex(err ? ST.error : ST.waiting);
        s.edge.material.color.setHex(err ? ST.error : ST.waiting);
        s.edge.visible = wait || err;
        s.edge.material.emissiveIntensity = 0.6 + 0.6 * Math.sin(t * 3);
      }
      if (s.cells) s.cells.forEach((c, k) => { c.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 2 + k * 1.7); });
    }
    // 电梯：停 2 秒，挑一层去，3 秒走到
    if (lift.wait > 0) { lift.wait -= dt; if (lift.wait <= 0) { lift.from = lift.at; lift.to = stops[Math.floor(Math.random() * (stops.length - 1))]; lift.t = 0; } }
    else {
      lift.t = Math.min(1, lift.t + dt / 3);
      const k = lift.t < 0.5 ? 2 * lift.t * lift.t : 1 - (-2 * lift.t + 2) ** 2 / 2;
      lift.at = lift.from + (lift.to - lift.from) * k;
      if (lift.t >= 1) lift.wait = 1.5 + Math.random() * 2;
    }
    car.position.y = lift.at;
  }

  // 某层的小人换状态（拍板之后，等你的那个人回去干活）
  function setStatus(id, idx, status) {
    const p = byId[id]?.people[idx];
    if (!p) return;
    p.status = status;
    p.lamp.material = glow(ST[status], 1.1);
    p.lamp.scale.setScalar(0.032);
  }

  return { root, byId, tick, setStatus, topY, W, D };
}
