// 屋外：办公室中间铺浅石板的小路，外面一圈草地和树；小路上有几个人走来走去；头顶的云影慢慢飘过。
// 对外：buildOutdoors(scene, layout) → { tick(dt, t) }
import * as THREE from 'three';
import { C, mat, put, sphGeo, canvasTex, seeded } from '../../../办公楼/office/kit.js';
import { PALETTE } from '../../../办公楼/figure.js';
import { tiny } from './tiny.js';
import { GAP } from './campus.js';

const PLAZA = 1.6;   // 石板地比房间多出去一圈
const WALKERS = ['cocoa', 'teal', 'peach'];

function tree(g, x, z, s) {
  put(g, sphGeo(16), mat(C.leafDark), x, 1.0 * s, z, { s: 0.75 * s });
  put(g, sphGeo(16), mat(C.leaf), x - 0.18 * s, 1.35 * s, z - 0.15 * s, { s: 0.55 * s });
  put(g, sphGeo(14), mat(C.leafLight), x - 0.3 * s, 1.6 * s, z - 0.28 * s, { s: 0.28 * s });
}

export function buildOutdoors(scene, { rooms, box }) {
  const g = new THREE.Group(); scene.add(g);
  const x0 = box.x0 - PLAZA, x1 = box.x1 + PLAZA, z0 = box.z0 - PLAZA, z1 = box.z1 + PLAZA;
  // 草地铺满看得到的地方；中间一块石板地
  put(g, new THREE.PlaneGeometry(400, 400), mat(C.felt, { rough: 1 }), 0, -0.02, 0, { rx: -Math.PI / 2, cast: false });
  const plaza = put(g, new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0), mat(C.stone, { rough: 0.95 }), (x0 + x1) / 2, 0, (z0 + z1) / 2, { cast: false });
  plaza.position.y = -0.02;
  // 树：石板地外面围一圈，疏密随机（每次刷新都一样）
  const rnd = seeded(7);
  for (let n = 0, tries = 0; n < 70 && tries < 2000; tries++) {
    const px = (rnd() - 0.5) * (x1 - x0 + 22), pz = (rnd() - 0.5) * (z1 - z0 + 16);
    if (px > x0 - 0.9 && px < x1 + 0.9 && pz > z0 - 0.9 && pz < z1 + 0.9) continue; // 不种到石板地上
    tree(g, px, pz, 0.7 + rnd() * 0.6); n++;
  }
  // 小路上的行人：绕着整块石板地走一圈；有人从中间那条横路穿过去
  const m = GAP / 2 + 0.2;
  const ring = [[box.x0 - m, box.z0 - m], [box.x1 + m, box.z0 - m], [box.x1 + m, box.z1 + m], [box.x0 - m, box.z1 + m]];
  const walkers = WALKERS.map((c, i) => {
    const p = tiny(g, { color: PALETTE[c].hex });
    const pts = i === 2 ? [[box.x0 - m, 0], [box.x1 + m, 0]] : i ? [...ring].reverse() : ring;
    p.walkLoop(pts, 0.55 + i * 0.1);
    p.seg = (i * 2) % pts.length; // 错开起点，不挤在一处
    return p;
  });
  // 云影：几块软边的淡影，从左往右慢慢飘，飘出去从另一边回来
  const shade = canvasTex(256, 256, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const span = x1 - x0 + 24;
  const clouds = [0, 1, 2].map((i) => {
    const cm = new THREE.MeshBasicMaterial({ color: C.charcoal, alphaMap: shade, transparent: true, opacity: 0.07, depthWrite: false });
    const o = put(g, new THREE.PlaneGeometry(10 + i * 3, 7 + i * 2), cm, x0 - 12 + (i * span) / 3, 3.2 + i * 0.1, z0 + (z1 - z0) * (0.25 + i * 0.3), { rx: -Math.PI / 2, cast: false, receive: false });
    o.userData.speed = 0.35 + i * 0.12;
    return o;
  });
  for (const o of [...walkers.map((w) => w.g), ...clouds]) o.userData.noMerge = true;
  return {
    walkers,
    tick(dt, t) {
      for (const w of walkers) w.tick(dt, t);
      for (const o of clouds) { o.position.x += o.userData.speed * dt; if (o.position.x > x1 + 12) o.position.x -= span; }
    },
  };
}
