// 楼层号发光字：贴在楼板前沿右侧的灯箱字。白天是乳白色的字面加一圈细灰边（白楼板上也看得清），
// 夜里字面亮成暖白，四周一圈柔光（光晕画在贴图里，不用后期泛光）。亮不亮由 daylight.js 按天色调（材质标了 userData.night）。
// 楼层号从看板数据来：setFloorLabel('12F')；楼层重建时沿用最后一次的楼层号
// 别的楼层（比如下面那层）的字牌直接给楼层号：floorSign(root, x, y, z, '8F')，不跟着 setFloorLabel 换
// 对外：floorSign(root, x, y, z, text?)、setFloorLabel(label)
import * as THREE from 'three';
import { canvasTex, FONT } from './kit.js';

const W = 1024, H = 256;           // 贴图像素
const PW = 1.6, PH = 0.4;          // 字牌大小（米）
const HALO = 1.8;                  // 光晕那张比字牌大多少倍
let label = '12F';
let tex = null; // 当前楼层用着的三张贴图 { face, glow, halo }（楼层重建会换新的）

function letters(g, w, h, scale = 1) {
  g.font = `700 ${Math.round(132 * scale)}px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'right';
  return [w - (w - W * scale) / 2 - 24 * scale, h / 2 + 4 * scale];
}
// 字面：乳白亚克力，外面一圈灰色金属边，底下一点点投影
function drawFace(g, label) {
  g.clearRect(0, 0, W, H);
  const [x, y] = letters(g, W, H);
  g.shadowColor = 'rgba(40,44,52,0.25)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#8e9299'; g.strokeText(label, x, y);
  g.shadowColor = 'transparent';
  g.fillStyle = '#f7f3ea'; g.fillText(label, x, y);
}
// 发光的范围：只有字面
function drawGlow(g, label) {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const [x, y] = letters(g, W, H);
  g.fillStyle = '#fff'; g.fillText(label, x, y);
}
// 光晕：字周围一圈柔光，只画模糊的影子、不画字本身（字往画面外挪，影子挪回来）
function drawHalo(g, label) {
  const w = W * HALO, h = H * HALO;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const [x, y] = letters(g, w, h);
  g.shadowColor = '#fff'; g.shadowOffsetX = 4000;
  for (const blur of [110, 40]) { g.shadowBlur = blur; g.fillText(label, x - 4000, y); }
}

export function floorSign(root, x, y, z, text) {
  const own = text ?? label;
  const face = canvasTex(W, H, (g) => drawFace(g, own)), glowMap = canvasTex(W, H, (g) => drawGlow(g, own));
  const halo = canvasTex(W * HALO, H * HALO, (g) => drawHalo(g, own));
  if (text === undefined) tex = { face, glow: glowMap, halo };
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({
    map: face, transparent: true, depthWrite: false, roughness: 0.6, emissive: 0xfff1d6, emissiveMap: glowMap, emissiveIntensity: 1.6,
  }));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(PW * HALO, PH * HALO), new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffd9a8, emissiveMap: halo, emissiveIntensity: 2.2,
    transparent: true, depthWrite: false,
    // 只往画面上加光、不动透明度：画布是透明的（底下是网页背景），普通的叠加光会把透明度也写满，
    // 光晕板伸出楼板的那截就成了一块黑（白天光是 0，加上去还是黑）
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  for (const m of [plate, ring]) { m.material.userData.night = true; m.userData.noMerge = true; }
  // 往外离楼板面几毫米：贴得太近远看时会和楼板面抢着显示，光晕被盖住
  ring.position.set(x, y, z + 0.006);
  plate.position.set(x, y, z + 0.01);
  // 先画光晕、再画字；字牌透明的地方不占位置，不然后画的光晕会被它整块挡掉
  ring.renderOrder = 1;
  plate.renderOrder = 2;
  root.add(ring, plate);
}

export function setFloorLabel(next) {
  if (!next || next === label) return;
  label = next;
  if (!tex) return;
  for (const [t, draw] of [[tex.face, drawFace], [tex.glow, drawGlow], [tex.halo, drawHalo]]) { draw(t.image.getContext('2d'), label); t.needsUpdate = true; }
}
