// 搭场景用的零件箱：配色、材质、圆角方块、旋转体、贴图。家具和楼体都从这里取，不各自定颜色
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

// —— 配色（场景里所有颜色只在这里定）——
export const C = {
  oak: 0xd9b88f, oakLight: 0xe6cba6, walnut: 0x9a6b4c, walnutDark: 0x7d543b,
  white: 0xf7f5f1, warmWhite: 0xefebe4, putty: 0xdcd6cc, stone: 0xe9e5de, stoneDark: 0xd4cec4,
  carpet: 0xc3beb6,
  graphite: 0x3a3d44, charcoal: 0x2b2e34, steel: 0xb9bdc3, brass: 0xc9a46a,
  screen: 0x1f2329, glass: 0xdfeef0, sky: 0xe4f0f6,
  mullion: 0x80848b, // 幕墙竖梃的深灰
  leaf: 0x7fae5f, leafDark: 0x5f9150, leafLight: 0x9cc475, terracotta: 0xd58d6a, pot: 0xf2efe9,
  fabric: 0xd9d3c8, felt: 0xb8c4b1,
};

// 每层楼的主题色：地毯、坐垫、隔板、标识跟着换
export const ACCENTS = {
  sage: { name: '鼠尾草', main: 0x8fb39a, soft: 0xc6d8c9, deep: 0x5f8a6f },
  ocean: { name: '海湾蓝', main: 0x7ea3d6, soft: 0xc4d5ec, deep: 0x4f76b0 },
  apricot: { name: '杏子橙', main: 0xe9a46b, soft: 0xf3d2b4, deep: 0xc57a42 },
  lavender: { name: '薰衣草', main: 0xab98d9, soft: 0xd8cff0, deep: 0x7f6bb8 },
};

// —— 材质：哑光为主，金属和玻璃少量点缀；同一颜色同一参数只建一次 ——
const matCache = new Map();
export function mat(color, opt = {}) {
  const k = color + JSON.stringify(opt);
  if (!matCache.has(k)) {
    const { metal = 0, rough = 0.72, ...rest } = opt;
    matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...rest }));
  }
  return matCache.get(k);
}
export const metal = (color = C.steel, rough = 0.32) => mat(color, { metal: 0.75, rough });
export const glow = (color, intensity = 1) => mat(color, { emissive: color, emissiveIntensity: intensity, rough: 0.5 });

// —— 几何体：同尺寸只建一次 ——
const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
// 圆角方块；r 是圆角半径（自动不超过最短边的一半）
export function rboxGeo(w, h, d, r = 0.03, seg = 4) {
  const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  return cached(`rb${w},${h},${d},${rr},${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, rr));
}
export const cylGeo = (rt, rb, h, seg = 32) => cached(`cy${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const sphGeo = (seg = 24) => cached(`sp${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)));
export const capGeo = (r, len, seg = 16) => cached(`ca${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 6, seg));
export const torGeo = (R, r, arc = Math.PI * 2) => cached(`to${R},${r},${arc}`, () => new THREE.TorusGeometry(R, r, 10, 32, arc));
// 旋转体：pts 是 [半径, 高度] 列表，从下往上
export const latheGeo = (key, pts, seg = 40) => cached(`la${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
// 圆角矩形平板（地毯、标牌）：俯视是圆角矩形，带一点厚度
export function slabGeo(w, d, r, h = 0.02) {
  return cached(`sl${w},${d},${r},${h}`, () => {
    const s = new THREE.Shape();
    const x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: h * 0.4, bevelSize: h * 0.4, bevelSegments: 3, curveSegments: 12 });
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

// —— 放置：生成网格并摆好，默认投影也接收投影 ——
export function put(parent, geo, material, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.receive ?? true;
  parent.add(m);
  return m;
}
// 圆角方块按“底面贴在 y”摆放，最常用
export const box = (parent, w, h, d, material, x, y, z, r = 0.03, o) => put(parent, rboxGeo(w, h, d, r), material, x, y + h / 2, z, o);
export const cyl = (parent, rt, rb, h, material, x, y, z, o) => put(parent, cylGeo(rt, rb, h), material, x, y + h / 2, z, o);
export const ball = (parent, r, material, x, y, z, o = {}) => put(parent, sphGeo(), material, x, y, z, { ...o, s: o.s ?? r });

export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

// —— 画布贴图：屏幕内容、地毯纹理、标识文字 ——
export function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const FONT = '-apple-system, "SF Pro Display", "PingFang SC", "Helvetica Neue", sans-serif';
export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
let pad; // 量字用的草稿纸
/** 这串字实际画到哪：[左, 右, 上, 下]，左右从左对齐的起笔点量，上下从基线（textBaseline 默认的那条）量。画一遍逐点找：
 *  measureText 报的字形范围，在 WebKit（应用用的内核）里对中文能差出好几个像素。 */
export function inkSpan(font, text) {
  pad ??= document.createElement('canvas');
  const g = pad.getContext('2d', { willReadFrequently: true });
  const size = Number(font.match(/([\d.]+)px/)[1]);
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + size), h = Math.ceil(size * 2), x0 = size / 2;
  pad.width = w; pad.height = h;  // 改尺寸会清空纸面和字体设置
  g.font = font;
  const y0 = Math.round(size * 1.4);
  g.fillText(text, x0, y0);
  const d = g.getImageData(0, 0, w, h).data;
  let l = w, r = -1, t = h, b = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] <= 80) continue;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  return r < 0 ? [0, 0, 0, 0] : [l - x0, r + 1 - x0, t - y0, b + 1 - y0];
}
// 确定的伪随机，每次刷新摆设都一样
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
