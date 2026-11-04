// 桌上的苹果设备：Pro Display XDR（带 Pro 支架）、Mac mini、妙控键盘、妙控板。
// 每个函数把一件东西摆到 parent 的局部坐标里，底面贴 y；屏幕正面朝局部 +z
import * as THREE from 'three';
import { mat, metal, put, box, cyl, group, rboxGeo, cylGeo, sphGeo, canvasTex, roundRect } from './kit.js';
import { screen } from './props.js';

const ALU = metal(0xd9dbde, 0.32);           // 银色阳极氧化铝
const ALU_DARK = metal(0xb9bcc1, 0.38);
const GLASS = mat(0x0f1013, { rough: 0.18 }); // 屏幕外圈的黑玻璃

// 贴在表面上的花纹：用深度偏移压在表面前面，转镜头时不闪
function decal(w, h, tex, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

// XDR 背面那片标志性的圆孔格栅：一排排交错的小圆坑
let latticeTex = null;
function lattice() {
  if (latticeTex) return latticeTex;
  latticeTex = canvasTex(512, 288, (c, W, H) => {
    c.fillStyle = '#d6d8db'; c.fillRect(0, 0, W, H);
    const r = 7.2, dx = 17, dy = 15;
    for (let row = 0, y = 12; y < H - 8; row++, y += dy) {
      for (let x = 12 + (row % 2) * (dx / 2); x < W - 8; x += dx) {
        const g = c.createRadialGradient(x - 1.5, y - 1.5, 1, x, y, r);
        g.addColorStop(0, '#8d9095'); g.addColorStop(0.7, '#b5b8bc'); g.addColorStop(1, '#eceef0');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    }
  });
  return latticeTex;
}

// 顶上的苹果标：一颗有缺口的苹果 + 一片叶子；底是透明的，只有苹果本身贴在机身上
const logoTex = new Map();
function appleLogo(fg) {
  if (logoTex.has(fg)) return logoTex.get(fg);
  const t = canvasTex(128, 128, (c, W, H) => {
    const s = document.createElement('canvas'); s.width = W; s.height = H;
    const a = s.getContext('2d');
    a.fillStyle = fg;
    for (const [x, y, r] of [[64, 70, 30], [52, 86, 20], [76, 86, 20], [50, 62, 22], [78, 62, 22]]) { a.beginPath(); a.arc(x, y, r, 0, 7); a.fill(); }
    a.globalCompositeOperation = 'destination-out';
    a.beginPath(); a.arc(64, 40, 8, 0, 7); a.fill();     // 顶上的小凹
    a.beginPath(); a.arc(100, 66, 14, 0, 7); a.fill();   // 咬掉的一口
    a.globalCompositeOperation = 'source-over';
    a.beginPath(); a.ellipse(70, 26, 6, 13, 0.7, 0, 7); a.fill(); // 叶子
    c.drawImage(s, 0, 0);
  });
  logoTex.set(fg, t);
  return t;
}

// Pro Display XDR：薄铝屏，四周一圈均匀的窄黑边；背面整片圆孔格栅；Pro 支架是一块底座 + 一根宽臂
export function proDisplay(parent, x, y, z, ry = 0, { w = 0.6, kind = 'code', accent = 0x8fb39a, lift = 0.07 } = {}) {
  const g = group(parent, x, y, z, ry);
  const h = w * 0.5625, t = 0.026;
  const cy = lift + h / 2;
  // 支架：扁圆角底座，臂从底座后部升起，到屏幕背后的转轴
  box(g, w * 0.36, 0.014, 0.16, ALU, 0, 0, -0.06, 0.01);
  const arm = group(g, 0, 0.012, -0.1);
  arm.rotation.x = 0.1;
  box(arm, w * 0.15, cy - 0.02, 0.022, ALU, 0, 0, 0, 0.01);
  put(g, cylGeo(0.017, 0.017, w * 0.17), ALU_DARK, 0, cy - 0.01, -0.052, { rz: Math.PI / 2 });
  // 屏幕本体
  put(g, rboxGeo(w, h, t, 0.008), ALU, 0, cy, -0.03);
  put(g, rboxGeo(w - 0.006, h - 0.006, 0.004, 0.006), GLASS, 0, cy, -0.03 + t / 2, { cast: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.022, h - 0.022), new THREE.MeshStandardMaterial({
    map: screen(kind, accent), emissive: 0xffffff, emissiveMap: screen(kind, accent), emissiveIntensity: 0.55, roughness: 0.3,
  }));
  face.position.set(0, cy, -0.03 + t / 2 + 0.0035);
  g.add(face);
  // 背面格栅：比铝壳小一圈，四周留一道光边
  const back = decal(w - 0.03, h - 0.03, lattice(), { metalness: 0.45, roughness: 0.35 });
  back.position.set(0, cy, -0.03 - t / 2 - 0.0008);
  back.rotation.y = Math.PI;
  g.add(back);
  return g;
}

// Mac mini（新款小方盒）：圆角铝盒，底下一圈深色的缝让它像浮在桌上；
// 正面左边两个 USB-C 口和一个耳机孔，右边一颗白色指示灯；顶上一个苹果标。
// 比真实比例放大一点，不然在画面里只是一个小灰点
const MINI = mat(0xe3e5e8, { rough: 0.36, metal: 0.2 }); // 亮一点的银：用哑光近似，不用全金属（全金属在这里会发暗）
const PORT = mat(0x1c1d21, { rough: 0.5 });
export function macMini(parent, x, y, z, ry = 0, { size = 0.16 } = {}) {
  const g = group(parent, x, y, z, ry);
  const hh = size * 0.39, lift = size * 0.06;
  put(g, rboxGeo(size * 0.82, lift + 0.002, size * 0.82, 0.01), mat(0x2a2c30, { rough: 0.7 }), 0, (lift + 0.002) / 2, 0, { cast: false });
  put(g, rboxGeo(size, hh, size, size * 0.1), MINI, 0, lift + hh / 2, 0);
  const top = decal(size * 0.34, size * 0.34, appleLogo('#a9adb3'), { transparent: true, metalness: 0.2, roughness: 0.36 });
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, lift + hh + 0.0006, 0);
  g.add(top);
  const fy = lift + hh * 0.42, fz = size / 2 + 0.0004;
  for (const px of [-0.32, -0.2]) box(g, size * 0.07, size * 0.03, 0.002, PORT, px * size, fy - size * 0.015, fz, 0.0012, { cast: false });
  put(g, cylGeo(size * 0.018, size * 0.018, 0.002, 16), PORT, -0.08 * size, fy, fz, { rx: Math.PI / 2, cast: false });
  put(g, sphGeo(), new THREE.MeshBasicMaterial({ color: 0xf6fff8 }), size * 0.36, fy, fz, { s: size * 0.012, cast: false });
  return g;
}

// 妙控键盘：一块前低后高的薄铝板，白键
let keysTex = null;
export function magicKeyboard(parent, x, y, z, ry = 0) {
  const g = group(parent, x, y, z, ry);
  const w = 0.4, d = 0.13;
  const plate = group(g, 0, 0, 0);
  plate.rotation.x = 0.05;
  box(plate, w, 0.012, d, ALU, 0, 0.004, 0, 0.006);
  keysTex ??= canvasTex(256, 84, (c, W, H) => {
    c.fillStyle = '#c9ccd0'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fbfbfa';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) { roundRect(c, 5 + k * 17.8, 5 + r * 15.6, 15, 13, 2.5); c.fill(); }
    c.fillStyle = '#c9ccd0'; c.fillRect(70, 68, 112, 16);
    c.fillStyle = '#fbfbfa'; roundRect(c, 72, 68, 108, 13, 2.5); c.fill();
  });
  const keys = decal(w - 0.016, d - 0.016, keysTex, { metalness: 0, roughness: 0.55 });
  keys.rotation.x = -Math.PI / 2;
  keys.position.y = 0.0165;
  plate.add(keys);
  return g;
}

// 妙控板：一块薄的圆角玻璃板，后面略高、前面略低；四周一圈银边，顶面是白色玻璃
export function magicTrackpad(parent, x, y, z, ry = 0) {
  const g = group(parent, x, y, z, ry);
  const w = 0.18, d = 0.13;
  const plate = group(g, 0, 0.004, 0);
  plate.rotation.x = 0.045; // 后面抬高一点
  put(plate, rboxGeo(w, 0.008, d, 0.004), ALU, 0, 0.004, 0);
  put(plate, rboxGeo(w - 0.006, 0.002, d - 0.006, 0.001), mat(0xf4f5f6, { rough: 0.22 }), 0, 0.0085, 0, { cast: false });
  return g;
}
