// 小摆件：屏幕画面、杯子、书、台灯、绿植……每个函数把一件东西摆到 parent 的局部坐标里，底面贴 y
import * as THREE from 'three';
import { C, mat, metal, glow, put, box, cyl, ball, group, rboxGeo, cylGeo, sphGeo, torGeo, capGeo, latheGeo, canvasTex, hex, roundRect, seeded } from './kit.js';

// —— 显示器屏幕内容：几种浅色界面，像在干活 ——
const screenTex = new Map();
export function screen(kind, accent) {
  const k = kind + accent;
  if (screenTex.has(k)) return screenTex.get(k);
  const rnd = seeded(kind.length * 31 + accent);
  const t = canvasTex(512, 300, (g, W, H) => {
    g.fillStyle = kind === 'code' ? '#20242b' : '#fbfbfa'; g.fillRect(0, 0, W, H);
    const dark = kind === 'code';
    g.fillStyle = dark ? '#2b3038' : '#eef0f2'; g.fillRect(0, 0, W, 26);
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#ef6b5e', '#f3be4f', '#5cc66f'][i]; g.beginPath(); g.arc(16 + i * 16, 13, 4.5, 0, 7); g.fill(); }
    if (kind === 'code') {
      const cols = ['#7fb2ff', '#c59cf5', '#7fd6a7', '#e9c477', '#9aa3ad'];
      for (let y = 46; y < H - 10; y += 17) {
        let x = 22 + Math.floor(rnd() * 3) * 18;
        const n = 2 + Math.floor(rnd() * 4);
        for (let j = 0; j < n; j++) {
          const len = 20 + rnd() * 70;
          g.fillStyle = cols[Math.floor(rnd() * cols.length)];
          roundRect(g, x, y, len, 7, 3.5); g.fill();
          x += len + 9;
        }
      }
    } else if (kind === 'board') {
      for (let c = 0; c < 3; c++) {
        g.fillStyle = '#f0f1f3'; roundRect(g, 18 + c * 162, 42, 148, H - 58, 10); g.fill();
        for (let r = 0; r < 2 + c; r++) {
          g.fillStyle = '#ffffff'; roundRect(g, 28 + c * 162, 56 + r * 58, 128, 48, 8); g.fill();
          g.fillStyle = r === 0 ? hex(accent) : '#d5d8dd'; roundRect(g, 38 + c * 162, 68 + r * 58, 60, 7, 3.5); g.fill();
          g.fillStyle = '#e3e5e9'; roundRect(g, 38 + c * 162, 84 + r * 58, 96, 6, 3); g.fill();
        }
      }
    } else if (kind === 'doc') {
      g.fillStyle = '#22252b'; roundRect(g, 60, 52, 220, 16, 6); g.fill();
      for (let y = 86; y < H - 20; y += 16) { g.fillStyle = '#d9dce1'; roundRect(g, 60, y, 280 + rnd() * 110, 7, 3.5); g.fill(); }
      g.fillStyle = hex(accent); roundRect(g, 380, 52, 90, 90, 10); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
    } else {
      g.strokeStyle = hex(accent); g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 10; i++) { const x = 40 + i * 43, y = 210 - i * 9 - rnd() * 50; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      for (let i = 0; i < 4; i++) { g.fillStyle = '#eceef1'; roundRect(g, 40 + i * 112, 42, 100, 44, 8); g.fill(); g.fillStyle = '#9aa1aa'; roundRect(g, 52 + i * 112, 56, 50, 8, 4); g.fill(); }
    }
  });
  screenTex.set(k, t);
  return t;
}

export function mug(parent, x, y, z, color = C.white, ry = 0) {
  const g = group(parent, x, y, z, ry);
  const m = mat(color, { rough: 0.45 });
  put(g, latheGeo('mug', [[0, 0], [0.05, 0], [0.055, 0.01], [0.055, 0.11], [0.05, 0.11], [0.05, 0.015], [0, 0.015]]), m, 0, 0, 0);
  put(g, torGeo(0.03, 0.009, Math.PI * 1.2), m, 0.056, 0.058, 0, { rz: -Math.PI * 0.6 });
  // 咖啡液面
  put(g, cylGeo(0.049, 0.049, 0.004), mat(0x6b4632, { rough: 0.3 }), 0, 0.09, 0);
  return g;
}

export function notebook(parent, x, y, z, color, ry = 0) {
  const g = group(parent, x, y, z, ry);
  box(g, 0.22, 0.02, 0.3, mat(color, { rough: 0.85 }), 0, 0, 0, 0.006);
  box(g, 0.205, 0.008, 0.29, mat(0xfbfaf6, { rough: 0.95 }), 0.008, 0.016, 0, 0.002);
  // 压在本子上的一支笔
  put(g, capGeo(0.007, 0.16), mat(C.graphite, { rough: 0.4 }), 0.03, 0.03, 0, { rx: Math.PI / 2, ry: 0.3 });
  return g;
}

export function books(parent, x, y, z, n, ry = 0, seed = 3) {
  const g = group(parent, x, y, z, ry);
  const rnd = seeded(seed);
  const cols = [0xd9cbb3, 0x8fa9c9, 0xe3a07c, 0x9cb592, 0xefe6d6, 0xb39bd0, 0x6f7d8f];
  let px = 0;
  for (let i = 0; i < n; i++) {
    const t = 0.035 + rnd() * 0.03, h = 0.22 + rnd() * 0.08, d = 0.16 + rnd() * 0.03;
    const lean = i === n - 1 ? -0.18 : 0;
    box(g, t, h, d, mat(cols[Math.floor(rnd() * cols.length)], { rough: 0.85 }), px + t / 2 + (lean ? 0.03 : 0), 0, 0, 0.006, { rz: lean });
    px += t + 0.004;
  }
  return g;
}

// 台灯：圆底座 → 斜着往上的下臂 → 关节 → 往前伸的上臂 → 灯罩挂在上臂末端，灯罩下面微微发光。
// 三个连接点先定好，每段臂都从一个点连到下一个点，保证接得上
export function deskLamp(parent, x, y, z, ry = 0) {
  const g = group(parent, x, y, z, ry);
  const m = mat(C.white, { rough: 0.45 }), brass = metal(C.brass, 0.35);
  const BASE = [0, 0.03], JOINT = [0.07, 0.46], HEAD = [0.3, 0.56];
  const rod = ([x0, y0], [x1, y1]) => {
    const dx = x1 - x0, dy = y1 - y0;
    put(g, capGeo(0.012, Math.hypot(dx, dy)), brass, (x0 + x1) / 2, (y0 + y1) / 2, 0, { rz: -Math.atan2(dx, dy) });
  };
  cyl(g, 0.09, 0.1, 0.03, m, 0, 0, 0);
  rod(BASE, JOINT);
  rod(JOINT, HEAD);
  ball(g, 0.02, brass, ...JOINT, 0);
  // 灯罩：顶端正好接在上臂末端
  // 灯罩：白色，夜里开灯后微微透出暖光（发光的部分夜里自动调亮）
  put(g, latheGeo('shade', [[0.01, 0.1], [0.05, 0.095], [0.09, 0.04], [0.1, 0]]), mat(C.white, { rough: 0.5, side: THREE.DoubleSide, emissive: 0xffd9a8, emissiveIntensity: 0.12 }), HEAD[0], HEAD[1] - 0.1, 0);
  put(g, cylGeo(0.07, 0.07, 0.005), glow(0xfff1d6, 1.2), HEAD[0], HEAD[1] - 0.095, 0, { cast: false });
  // 灯光：从灯罩里往下打到桌面。userData.k 是夜里的亮度，白天关着，由 daylight.js 统一开关
  // 光圈开得很大、边缘全柔化，衰减放缓：像真台灯那样铺开一大片，不是一个亮点
  const light = new THREE.SpotLight(0xffd6a0, 0, 3.2, 1.25, 1, 1.2);
  light.position.set(HEAD[0], HEAD[1] - 0.1, 0);
  light.target.position.set(HEAD[0] + 0.08, -y, 0);
  light.userData.k = 0.9;
  g.add(light, light.target);
  return g;
}

// —— 绿植 ——
// 圆鼓鼓的盆
export function pot(parent, x, y, z, r, h, color = C.pot) {
  const k = `pot${r},${h}`;
  put(parent, latheGeo(k, [[0, 0], [r * 0.78, 0], [r * 0.86, 0.02], [r, h * 0.85], [r * 1.02, h], [r * 0.9, h], [r * 0.9, h * 0.92], [0, h * 0.92]]), mat(color, { rough: 0.7 }), x, y, z);
  put(parent, cylGeo(r * 0.9, r * 0.9, 0.01), mat(0x6e5848, { rough: 1 }), x, y + h * 0.9, z, { cast: false });
}

// 大叶子的盆栽（龟背竹一类）：每片叶子是压扁的椭球，从中心向外一圈圈伸出
export function leafyPlant(parent, x, y, z, size = 1, seed = 1, potColor) {
  const g = group(parent, x, y, z);
  const rnd = seeded(seed);
  const pr = 0.24 * size, ph = 0.42 * size;
  pot(g, 0, 0, 0, pr, ph, potColor);
  const leafMats = [mat(C.leaf, { rough: 0.6 }), mat(C.leafDark, { rough: 0.6 }), mat(C.leafLight, { rough: 0.6 })];
  const stem = mat(0x6e9a52, { rough: 0.7 });
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + rnd() * 0.4;
    const t = i / n;
    const reach = (0.18 + 0.32 * t) * size;
    const hgt = ph + (0.95 - 0.45 * t + rnd() * 0.25) * size;
    const lx = Math.cos(a) * reach, lz = Math.sin(a) * reach;
    // 叶柄：从盆心到叶子
    const mid = new THREE.Vector3(lx / 2, (ph + hgt) / 2, lz / 2);
    const len = Math.hypot(lx, hgt - ph, lz);
    const st = put(g, capGeo(0.012 * size, len), stem, mid.x, mid.y, mid.z);
    st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(lx, hgt - ph, lz).normalize());
    const leaf = put(g, sphGeo(20), leafMats[i % 3], lx, hgt, lz, { s: [0.17 * size, 0.025 * size, 0.24 * size] });
    leaf.rotation.set(0.35 + t * 0.5, -a + Math.PI / 2, 0, 'YXZ');
  }
  return g;
}

// 小树（橄榄树一类）：细树干，几团圆圆的树冠
export function puffTree(parent, x, y, z, size = 1, seed = 2) {
  const g = group(parent, x, y, z);
  const rnd = seeded(seed);
  pot(g, 0, 0, 0, 0.26 * size, 0.5 * size, C.terracotta);
  const trunk = mat(0x8a6a50, { rough: 0.8 });
  put(g, capGeo(0.03 * size, 1.0 * size), trunk, 0, 0.5 * size + 0.5 * size, 0);
  const leafMats = [mat(C.leaf, { rough: 0.75 }), mat(C.leafLight, { rough: 0.75 }), mat(C.leafDark, { rough: 0.75 })];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996;
    const r = (0.12 + rnd() * 0.18) * size;
    const hy = (1.45 + rnd() * 0.55) * size;
    ball(g, (0.2 + rnd() * 0.08) * size, leafMats[i % 3], Math.cos(a) * r, hy, Math.sin(a) * r);
  }
  return g;
}

// 桌上的小多肉
export function succulent(parent, x, y, z, seed = 4) {
  const g = group(parent, x, y, z);
  pot(g, 0, 0, 0, 0.055, 0.07, C.white);
  const rnd = seeded(seed);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996;
    put(g, sphGeo(14), mat(i % 2 ? C.leafLight : 0x8fbf9a, { rough: 0.6 }), Math.cos(a) * 0.025, 0.085 + rnd() * 0.02, Math.sin(a) * 0.025, { s: [0.022, 0.035, 0.022] });
  }
  return g;
}

// 虎尾兰：一丛竖着的尖叶
export function snakePlant(parent, x, y, z, size = 1, seed = 5) {
  const g = group(parent, x, y, z);
  const rnd = seeded(seed);
  pot(g, 0, 0, 0, 0.2 * size, 0.36 * size, C.charcoal);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996;
    const h = (0.55 + rnd() * 0.45) * size;
    const leaf = put(g, sphGeo(16), mat(i % 2 ? 0x5f8f55 : 0x7aa866, { rough: 0.6 }), Math.cos(a) * 0.07 * size, 0.33 * size + h / 2, Math.sin(a) * 0.07 * size, { s: [0.05 * size, h / 2, 0.016 * size] });
    leaf.rotation.set(Math.sin(a) * 0.15, a, Math.cos(a) * 0.15);
  }
  return g;
}

// 分类垃圾桶：两只圆角桶，盖子颜色区分
export function bins(parent, x, y, z, ry = 0) {
  const g = group(parent, x, y, z, ry);
  [[0x6f9fd8, -0.16], [0x8a8e95, 0.16]].forEach(([c, dx]) => {
    box(g, 0.28, 0.46, 0.32, mat(C.white, { rough: 0.5 }), dx, 0, 0, 0.06);
    box(g, 0.29, 0.04, 0.33, mat(c, { rough: 0.5 }), dx, 0.46, 0, 0.02);
    box(g, 0.12, 0.012, 0.03, mat(0x2a2d33), dx, 0.5, 0.06, 0.006, { cast: false });
  });
  return g;
}

// 扫地机器人和充电座：机器人身上一圈细缝、顶上一颗小灯
export function robotVacuum(parent, x, z, ry = 0) {
  const g = group(parent, x, 0, z, ry);
  put(g, latheGeo('vac', [[0, 0], [0.17, 0], [0.18, 0.015], [0.18, 0.06], [0.16, 0.075], [0, 0.075]], 48), mat(C.white, { rough: 0.35 }), 0, 0.005, 0);
  put(g, torGeo(0.175, 0.004), mat(0x9a9ea5), 0, 0.045, 0, { rx: Math.PI / 2, cast: false });
  put(g, cylGeo(0.05, 0.05, 0.012), mat(0xdfe2e6, { rough: 0.3 }), 0, 0.08, 0.04);
  put(g, cylGeo(0.012, 0.012, 0.006), glow(0x23b26d, 1.2), 0, 0.087, 0.04, { cast: false });
  const dock = group(g, 0, 0, -0.32);
  box(dock, 0.26, 0.14, 0.09, mat(C.white, { rough: 0.4 }), 0, 0, 0, 0.03);
  put(dock, rboxGeo(0.06, 0.012, 0.01, 0.005), glow(0x8fd3ff, 0.8), 0, 0.1, 0.047, { cast: false });
  return g;
}

export { sphGeo };
