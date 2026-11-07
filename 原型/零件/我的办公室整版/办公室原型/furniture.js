// 房间和家具零件：办公室和各楼层共用
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

export const ROOM = { w: 16, d: 13, h: 5.2 };
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

export function at(m, x, y, z) {
  m.position.set(x, y, z);
  return m;
}

export function box(w, h, d, color, r = 0.06) {
  const m = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d), mat(color));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// 地板 + 后墙 + 左墙（像剖开的模型屋，从右前方看进去）
export function room({ floor = 0xdcc7a6, wall = 0xf6f1e9, wallSide = 0xece4d7 } = {}) {
  const g = new THREE.Group();
  const { w, d, h } = ROOM;
  const base = box(w + 0.4, 0.4, d + 0.4, 0xcbb592, 0);
  base.position.y = -0.2;
  g.add(base);
  const planks = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(floor));
  planks.rotation.x = -Math.PI / 2;
  planks.position.y = 0.005;
  planks.receiveShadow = true;
  g.add(planks);
  for (let i = 1; i < 10; i++) {
    const line = box(0.02, 0.01, d, 0xc9b38f, 0);
    line.position.set(-w / 2 + (w / 10) * i, 0.01, 0);
    g.add(line);
  }
  const back = box(w + 0.4, h, 0.3, wall, 0);
  back.position.set(0, h / 2, -d / 2 - 0.15);
  g.add(back);
  const left = box(0.3, h, d + 0.4, wallSide, 0);
  left.position.set(-w / 2 - 0.15, h / 2, 0);
  g.add(left);
  const skirt = box(w, 0.18, 0.06, 0xd8cdbd, 0);
  skirt.position.set(0, 0.09, -d / 2 + 0.02);
  g.add(skirt);
  return g;
}

export function desk(w = 2.6, d = 1.2, color = 0xf3ece0) {
  const g = new THREE.Group();
  const top = box(w, 0.1, d, color, 0.04);
  top.position.y = 1.0;
  g.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = box(0.08, 1.0, 0.08, 0x2c2f36, 0);
    leg.position.set(x * (w / 2 - 0.12), 0.5, z * (d / 2 - 0.12));
    g.add(leg);
  }
  return g;
}

export function laptop(screenColor = 0x1f2430, glow = 0) {
  const g = new THREE.Group();
  g.add(at(box(0.7, 0.04, 0.48, 0x3a3f4a, 0.02), 0, 1.07, 0));
  const scr = box(0.7, 0.46, 0.03, 0x3a3f4a, 0.02);
  scr.position.set(0, 1.3, -0.24);
  scr.rotation.x = -0.18;
  g.add(scr);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshStandardMaterial({ color: screenColor, emissive: screenColor, emissiveIntensity: glow }));
  face.position.set(0, 1.3, -0.22);
  face.rotation.x = -0.18;
  g.add(face);
  g.userData.face = face;
  return g;
}

export function chair(color = 0xffffff) {
  const g = new THREE.Group();
  g.add(at(box(0.7, 0.12, 0.7, color), 0, 0.6, 0));
  g.add(at(box(0.7, 0.8, 0.12, color), 0, 1.0, -0.32));
  g.add(at(box(0.08, 0.55, 0.08, 0x2c2f36, 0), 0, 0.3, 0));
  return g;
}

export function plant(scale = 1) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.6, 20), mat(0xf4f1ec));
  pot.position.y = 0.3;
  pot.castShadow = true;
  g.add(pot);
  const leaf = mat(0x5ba25d);
  for (const [x, y, z, r] of [[0, 1.0, 0, 0.42], [0.22, 1.3, 0.1, 0.3], [-0.2, 1.25, -0.1, 0.32], [0, 1.55, 0, 0.26]]) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf);
    s.position.set(x, y, z);
    s.castShadow = true;
    g.add(s);
  }
  g.scale.setScalar(scale);
  return g;
}

export function sofa(color = 0xd9d4cb) {
  const g = new THREE.Group();
  g.add(at(box(2.6, 0.45, 1.0, color, 0.12), 0, 0.45, 0));
  g.add(at(box(2.6, 0.7, 0.28, color, 0.12), 0, 0.85, -0.38));
  for (const x of [-1.2, 1.2]) g.add(at(box(0.26, 0.6, 1.0, color, 0.1), x, 0.6, 0));
  return g;
}

export function rug(w, d, color) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.receiveShadow = true;
  return m;
}

// 贴在左墙上的电梯门；楼层引导板挂在它旁边
export function elevator() {
  const g = new THREE.Group();
  const frame = box(0.1, 3.2, 2.2, 0xb9bec8, 0.02);
  frame.position.y = 1.6;
  g.add(frame);
  for (const z of [-0.5, 0.5]) {
    const door = box(0.12, 3.0, 0.96, 0xd7dbe2, 0.02);
    door.position.set(0.02, 1.5, z);
    g.add(door);
  }
  const light = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), new THREE.MeshStandardMaterial({ color: 0x9fe3b5, emissive: 0x4ade80, emissiveIntensity: 0.6 }));
  light.position.set(0.1, 3.45, 0);
  light.rotation.y = Math.PI / 2;
  g.add(light);
  return g;
}

// 用画布当贴图：大屏、楼层引导板、门牌都用它
export function canvasPanel(w, h, px = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round((px * h) / w);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { mesh, canvas, ctx: canvas.getContext('2d'), tex };
}
