// 楼体：楼板、地面铺装、落地玻璃幕墙（带窗帘）、核心筒墙、下面一层的外立面。家具不在这里
import * as THREE from 'three';
import { C, mat, metal, glow, put, box, group, rboxGeo, canvasTex, hex, FONT, roundRect } from './kit.js';
import { FLOOR, X0, X1, Z0, Z1, ZONES } from './layout.js';

const MULLION = 0x80848b;

export function buildShell(scene, accent) {
  const root = group(scene);
  slab(root);
  floors(root, accent);
  curtainWall(root);
  coreWall(root);
  lowerFacade(root);
  return root;
}

// —— 楼板：一块厚板，前沿和右沿露出断面；前沿贴楼层号 ——
function slab(root) {
  const { w, d, slab: t } = FLOOR;
  box(root, w + 0.5, t, d + 0.5, mat(C.white, { rough: 0.85 }), 0, -t, -0.25 + 0.25, 0.05);
  // 楼板和下层玻璃之间一道暗缝，让楼板显得“浮”起来、轮廓清楚
  box(root, w + 0.36, 0.05, d + 0.36, mat(0x9b9ea4, { rough: 0.9 }), 0, -t - 0.05, 0, 0.01, { cast: false });
  // 楼层号：前沿右侧
  const tex = canvasTex(512, 128, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#8e9299';
    g.font = `600 64px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.fillText('12F', W - 12, H / 2 + 2);
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  plate.position.set(X1 - 0.9, -t / 2, Z1 + 0.251);
  root.add(plate);
}

// —— 地面：工作区方块地毯（相邻两块纹理方向相反，写字楼常见做法），核心筒前一条石材 ——
function floors(root, accent) {
  const carpet = canvasTex(256, 256, (g, W, H) => {
    const half = W / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = hex(C.carpet);
      g.fillRect(i * half, j * half, half, half);
      g.strokeStyle = (i + j) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.03)';
      g.lineWidth = 1;
      for (let k = 2; k < half; k += 4) {
        g.beginPath();
        if ((i + j) % 2) { g.moveTo(i * half + k, j * half); g.lineTo(i * half + k, j * half + half); }
        else { g.moveTo(i * half, j * half + k); g.lineTo(i * half + half, j * half + k); }
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.035)';
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
    g.beginPath(); g.moveTo(half, 0); g.lineTo(half, H); g.moveTo(0, half); g.lineTo(W, half); g.stroke();
  }, { repeat: [FLOOR.w / 1.2, FLOOR.d / 1.2] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.w, FLOOR.d), new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;
  root.add(floor);

  // 石材：大板，细缝
  const lw = ZONES.lobby.w;
  const stone = canvasTex(256, 512, (g, W, H) => {
    g.fillStyle = hex(C.stone); g.fillRect(0, 0, W, H);
    // 很淡的石纹
    g.strokeStyle = 'rgba(160,150,135,0.10)'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      const y = (i + 0.3) * H / 5;
      g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y - 30, W * 0.6, y + 40, W, y - 10);
      g.stroke();
    }
    g.strokeStyle = 'rgba(120,112,100,0.22)'; g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H - 2);
  }, { repeat: [1, FLOOR.d / 2.4] });
  const lobby = new THREE.Mesh(new THREE.PlaneGeometry(lw, FLOOR.d), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.45 }));
  lobby.rotation.x = -Math.PI / 2;
  lobby.position.set(X0 + lw / 2, 0.004, 0);
  lobby.receiveShadow = true;
  root.add(lobby);
  // 地毯和石材之间的金属收边条
  box(root, 0.03, 0.012, FLOOR.d, metal(C.brass, 0.4), X0 + lw, 0, 0, 0.004, { cast: false });
}

// 窗外天空的三段颜色（上、中、下）；楼层重建时沿用最后一次的颜色
let skyTex = null, skyStops = ['#cfe3f1', '#e7f1f6', '#f6f3ec'];
function drawSky(g, [top, mid, bot]) {
  const H = g.canvas.height, gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, g.canvas.width, H);
}
export function paintSky(stops) {
  if (stops.join() === skyStops.join()) return;
  skyStops = stops;
  if (!skyTex) return;
  drawSky(skyTex.image.getContext('2d'), stops);
  skyTex.needsUpdate = true;
}

// —— 幕墙：天光、玻璃、竖梃、横梁、地面暖风槽、窗帘盒和几副放下一半的卷帘 ——
function curtainWall(root) {
  const { w, h, bay } = FLOOR;
  const z = Z0;
  // 玻璃外面的天光：上浅蓝、往下渐白，不画风景；颜色随时间由 paintSky 换
  skyTex = canvasTex(16, 256, (g) => drawSky(g, skyStops));
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
  skyPlane.position.set(0, h / 2, z - 0.16);
  root.add(skyPlane);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: C.glass, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16,
    envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h - 0.1), glassMat);
  glass.position.set(0, h / 2, z - 0.02);
  root.add(glass);

  const mm = mat(MULLION, { metal: 0.45, rough: 0.42 });
  const n = Math.round(w / bay);
  for (let i = 0; i <= n; i++) {
    const x = X0 + i * bay;
    box(root, 0.055, h - 0.1, 0.2, mm, x, 0, z + 0.04, 0.008); // 顶端藏进窗帘盒，不和盒顶齐平（齐平会闪）
  }
  box(root, w, 0.09, 0.22, mm, 0, 0, z + 0.04, 0.01);              // 地梁
  box(root, w, 0.14, 0.26, mat(C.white, { rough: 0.8 }), 0, h - 0.14, z + 0.08, 0.01); // 顶部窗帘盒

  // 卷帘：第几格放下多少（0~1）
  const blinds = { 1: 0.32, 2: 0.32, 6: 0.5, 9: 0.22, 10: 0.22 };
  const fabric = new THREE.MeshStandardMaterial({ color: C.warmWhite, roughness: 0.95, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  for (const [k, v] of Object.entries(blinds)) {
    const x = X0 + (Number(k) + 0.5) * bay;
    const len = (h - 0.2) * v;
    const p = put(root, new THREE.PlaneGeometry(bay - 0.1, len), fabric, x, h - 0.14 - len / 2, z + 0.13, { receive: false });
    p.castShadow = true;
    box(root, bay - 0.08, 0.035, 0.035, metal(C.steel), x, h - 0.14 - len - 0.03, z + 0.13, 0.012);
  }

  // 地面暖风槽：沿玻璃一条细长格栅
  const grille = canvasTex(512, 16, (g, W, H) => {
    g.fillStyle = '#6f7379'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3d4046';
    for (let x = 0; x < W; x += 6) g.fillRect(x, 2, 3, H - 4);
  }, { repeat: [w / 1.5, 1] });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, 0.2), new THREE.MeshStandardMaterial({ map: grille, roughness: 0.5, metalness: 0.4 }));
  gr.rotation.x = -Math.PI / 2;
  gr.position.set(0.2, 0.006, z + 0.32);
  gr.receiveShadow = true;
  root.add(gr);
}

// —— 核心筒：左面一整面墙；从后往前依次是茶水台背墙、冰箱、木格栅标识墙、两部电梯 ——
function coreWall(root) {
  const { h, d, core } = FLOOR;
  const x = X0 - core / 2;
  const plaster = mat(C.warmWhite, { rough: 0.9 });
  box(root, core, h, d, plaster, x, 0, 0, 0.02);
  // 墙顶断面：浅灰，像建筑模型的剖切面
  box(root, core + 0.02, 0.02, d + 0.02, mat(C.putty, { rough: 1 }), x, h, 0, 0.005, { cast: false });
  // 踢脚线
  box(root, 0.025, 0.08, d, mat(C.putty), X0 + 0.012, 0, 0, 0.006, { cast: false });

  featureWall(root);
  for (const zc of ZONES.lifts) lift(root, zc);
  liftButtons(root, (ZONES.lifts[0] + ZONES.lifts[1]) / 2);
  // 电梯口的地垫
  const L0 = ZONES.lifts;
  for (const zc of L0) box(root, 0.75, 0.012, 1.25, mat(0xb3ada4, { rough: 1 }), X0 + 0.6, 0.004, zc, 0.04, { cast: false });
  // 电梯厅墙面：两部电梯所在那段换成浅石材
  const L = ZONES.lifts;
  box(root, 0.04, h, L[1] - L[0] + 1.9, mat(0xe4dacb, { rough: 0.55 }), X0 + 0.02, 0, (L[0] + L[1]) / 2, 0.01);
  // 顶棚线：沿墙顶一条暖光灯槽
  box(root, 0.06, 0.03, d - 0.2, glow(0xfff3dc, 0.6), X0 + 0.05, h - 0.06, 0, 0.01, { cast: false });
}

function featureWall(root) {
  const { z0, z1 } = ZONES.feature;
  const h = FLOOR.h;
  const slat = mat(C.oak, { rough: 0.6 });
  box(root, 0.03, h, z1 - z0 + 0.12, mat(C.walnutDark, { rough: 0.8 }), X0 + 0.015, 0, (z0 + z1) / 2, 0.005);
  for (let z = z0; z <= z1 + 1e-6; z += 0.09) box(root, 0.06, h - 0.04, 0.05, slat, X0 + 0.06, 0.02, z, 0.012);
  // 标识：项目名和楼层，装在格栅前的一块哑光白板上
  const tex = canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = hex(C.white); roundRect(g, 0, 0, W, H, 28); g.fill();
    g.fillStyle = '#9aa0a8'; g.font = `500 52px ${FONT}`; g.textBaseline = 'alphabetic';
    g.fillText('hioffice', 70, 140);
    g.fillStyle = '#23262c'; g.font = `650 120px ${FONT}`;
    g.fillText('示例项目', 66, 300);
    g.fillStyle = '#9aa0a8'; g.font = `500 52px ${FONT}`;
    g.fillText('12F · 工作楼层', 70, 410);
  });
  const sign = new THREE.Group();
  sign.position.set(X0 + 0.14, 1.55, (z0 + z1) / 2);
  sign.rotation.y = Math.PI / 2;
  root.add(sign);
  put(sign, rboxGeo(1.6, 0.8, 0.04, 0.03), mat(C.white, { rough: 0.7 }), 0, 0, -0.02);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  face.position.z = 0.004;
  sign.add(face);
}

function lift(root, zc) {
  const w = 1.15, hh = 2.25;
  const frame = mat(0xd9d6d0, { metal: 0.2, rough: 0.32 });
  const leaf = mat(0xe6e3de, { metal: 0.15, rough: 0.3 });
  const g = group(root, X0 + 0.05, 0, zc, Math.PI / 2);
  box(g, w + 0.16, hh + 0.1, 0.06, frame, 0, 0, 0, 0.01);
  box(g, w / 2 - 0.006, hh, 0.04, leaf, -w / 4, 0, 0.03, 0.006);
  box(g, w / 2 - 0.006, hh, 0.04, leaf, w / 4, 0, 0.03, 0.006);
  // 门上方的楼层显示
  const tex = canvasTex(256, 96, (c, W, H) => {
    c.fillStyle = '#16181c'; roundRect(c, 0, 0, W, H, 18); c.fill();
    c.fillStyle = '#f5f7fa'; c.font = `600 56px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillText('12', W / 2 + 14, H / 2 + 2);
    c.fillStyle = '#5fd39a';
    c.beginPath(); c.moveTo(60, 30); c.lineTo(74, 56); c.lineTo(46, 56); c.closePath(); c.fill();
  });
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: tex }));
  disp.position.set(0, hh + 0.3, 0.035);
  g.add(disp);
}

function liftButtons(root, zc) {
  const g = group(root, X0 + 0.05, 1.05, zc, Math.PI / 2);
  box(g, 0.16, 0.34, 0.025, metal(0xc6c9ce, 0.3), 0, 0, 0, 0.012);
  put(g, rboxGeo(0.07, 0.07, 0.02, 0.035), glow(0xffffff, 0.9), 0, 0.24, 0.025);
  put(g, rboxGeo(0.07, 0.07, 0.02, 0.035), mat(0xe4e6ea, { metal: 0.3, rough: 0.4 }), 0, 0.1, 0.025);
}

let facadeMat = null, facadeColor = 0xd3e1e6;
export function paintFacade(color) {
  facadeColor = color;
  facadeMat?.color.set(color);
}

// —— 下面一层：只露外立面（前面和右面的玻璃幕墙），越往下越淡，看得出是一栋楼 ——
function lowerFacade(root) {
  const { w, d, slab: t, bay } = FLOOR;
  const H = 2.6;
  const top = -t - 0.06;
  const fadeTex = canvasTex(4, 128, (g, W, Hh) => {
    const gr = g.createLinearGradient(0, 0, 0, Hh);
    gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.7, '#1c1c1c'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  }, { srgb: false });
  // 玻璃映着天色：不受屋里灯光影响，颜色由 paintFacade 跟着时间换，往下淡出到页面背景
  facadeMat = new THREE.MeshBasicMaterial({ color: facadeColor, alphaMap: fadeTex, transparent: true, depthWrite: false });
  const glassMat = facadeMat;
  const mullMat = new THREE.MeshStandardMaterial({ color: MULLION, roughness: 0.45, metalness: 0.3, alphaMap: fadeTex, transparent: true, depthWrite: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, H), glassMat);
  front.position.set(0, top - H / 2, Z1 + 0.1);
  root.add(front);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(d, H), glassMat);
  right.position.set(X1 + 0.1, top - H / 2, 0);
  right.rotation.y = Math.PI / 2;
  root.add(right);
  const mg = new THREE.PlaneGeometry(0.05, H);
  for (let i = 0; i <= Math.round(w / bay); i++) {
    const m = new THREE.Mesh(mg, mullMat);
    m.position.set(X0 + i * bay, top - H / 2, Z1 + 0.12);
    root.add(m);
  }
  const nz = Math.round(d / 1.5);
  for (let i = 0; i <= nz; i++) {
    const zz = Z0 + (i * d) / nz;
    const m = new THREE.Mesh(mg, mullMat);
    m.position.set(X1 + 0.12, top - H / 2, zz);
    m.rotation.y = Math.PI / 2;
    root.add(m);
  }
}
