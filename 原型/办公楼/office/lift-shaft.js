// 电梯井：核心筒墙（开两个门洞）、墙后面实心的楼芯和挖在里面的两个轿厢、门框、会开关的门、门上的楼层显示和按钮。
// 门是两扇从中间往两边滑的，开的时候滑进墙里藏起来。
// 对外：liftCore(root) → 两部电梯的门 [{ set(开多大 0~1) }]，顺序同 ZONES.lifts
import * as THREE from 'three';
import { C, mat, metal, glow, put, box, group, rboxGeo, canvasTex, FONT, roundRect } from './kit.js';
import { FLOOR, X0, Z0, Z1, ZONES, LIFT, CORE_OUT } from './layout.js';

// [a, b] 去掉 cuts 里那几段（cuts 从小到大、都在 [a, b] 里），剩下的每一段交给 fn
function spans(a, b, cuts, fn) {
  let at = a;
  for (const [c0, c1] of cuts) { if (c0 > at) fn(at, c0); at = c1; }
  if (b > at) fn(at, b);
}

export function liftCore(root) {
  const { h, core } = FLOOR;
  const L = ZONES.lifts, { door: DW, doorH: DH, width: CW, back, carH } = LIFT;
  const plaster = mat(C.warmWhite, { rough: 0.9 });
  const doorCuts = L.map((zc) => [zc - DW / 2, zc + DW / 2]);
  const carCuts = L.map((zc) => [zc - CW / 2, zc + CW / 2]);
  const slab = (w, hh, z0, z1, m, x, y, r = 0.005, o) => box(root, w, hh, z1 - z0, m, x, y, (z0 + z1) / 2, r, o);

  // 核心筒墙：门洞两边到顶，门洞上面一段过梁
  const wx = X0 - core / 2;
  spans(Z0, Z1, doorCuts, (z0, z1) => slab(core, h, z0, z1, plaster, wx, 0, 0.02));
  for (const [z0, z1] of doorCuts) slab(core, h - DH, z0, z1, plaster, wx, DH);
  // 踢脚线（门洞处断开）
  spans(Z0, Z1, doorCuts, (z0, z1) => slab(0.025, 0.08, z0, z1, mat(C.putty), X0 + 0.012, 0, 0.006, { cast: false }));

  // 楼芯：墙后面一整条实心，轿厢的顶上、后面和两部之间都是实心的
  const mw = X0 - core - CORE_OUT, mx = (CORE_OUT + X0 - core) / 2;
  spans(Z0, Z1, carCuts, (z0, z1) => slab(mw, h, z0, z1, plaster, mx, 0));
  for (const [z0, z1] of carCuts) {
    slab(mw, h - carH, z0, z1, plaster, mx, carH);
    slab(back - CORE_OUT, carH, z0, z1, plaster, (back + CORE_OUT) / 2, 0);
  }
  // 墙顶断面：浅灰，像建筑模型的剖切面（盖住核心筒墙和楼芯）
  box(root, X0 - CORE_OUT + 0.02, 0.02, FLOOR.d + 0.02, mat(C.putty, { rough: 1 }), (X0 + CORE_OUT) / 2, h, 0, 0.005, { cast: false });

  for (const zc of L) car(root, zc);

  // 电梯厅墙面：两部电梯所在那段贴浅石材（门洞处断开）
  const stone = mat(0xe4dacb, { rough: 0.55 });
  spans(L[0] - 0.95, L[L.length - 1] + 0.95, doorCuts, (z0, z1) => slab(0.04, h, z0, z1, stone, X0 + 0.02, 0, 0.01));
  for (const [z0, z1] of doorCuts) slab(0.04, h - DH, z0, z1, stone, X0 + 0.02, DH);
  buttons(root, (L[0] + L[1]) / 2);
  return L.map((zc) => doorway(root, zc));
}

// 轿厢里面：浅色壁板、扶手、顶灯（夜里跟着屋里的灯一起亮）
function car(root, zc) {
  const { width: CW, back, carH } = LIFT;
  const x0 = X0 - FLOOR.core, depth = x0 - back, cx = (x0 + back) / 2;
  const panel = mat(0xe9e1d4, { rough: 0.5, emissive: 0xfff1dc, emissiveIntensity: 0.08 });
  box(root, depth, 0.02, CW, mat(0xcfc8bd, { rough: 0.6 }), cx, 0, zc, 0.005, { cast: false });
  box(root, 0.02, carH, CW - 0.02, panel, back + 0.011, 0, zc, 0.005);
  for (const s of [-1, 1]) box(root, depth, carH, 0.02, panel, cx, 0, zc + s * (CW / 2 - 0.011), 0.005);
  box(root, 0.03, 0.03, CW - 0.3, metal(C.steel, 0.3), back + 0.06, 0.82, zc, 0.012);
  box(root, depth - 0.3, 0.02, CW - 0.4, glow(0xfff4e0, 0.9), cx, carH - 0.021, zc, 0.005, { cast: false });
}

// 门洞：门框、门槛、门上的楼层显示，和两扇会动的门
function doorway(root, zc) {
  const { door: DW, doorH: DH } = LIFT;
  const frame = mat(0xd9d6d0, { metal: 0.2, rough: 0.32 });
  for (const s of [-1, 1]) box(root, 0.07, DH + 0.07, 0.07, frame, X0 + 0.035, 0, zc + s * (DW / 2 + 0.035), 0.01);
  box(root, 0.07, 0.07, DW + 0.14, frame, X0 + 0.035, DH, zc, 0.01);
  box(root, FLOOR.core + 0.04, 0.012, DW, metal(C.steel, 0.3), X0 - FLOOR.core / 2 + 0.02, 0, zc, 0.004, { cast: false });
  display(root, zc);
  // 两扇门藏在墙面里面一点，从中间往两边滑；开到底时整扇滑进墙里。会动，不拼进大网格
  const leaf = mat(0xe6e3de, { metal: 0.15, rough: 0.3 });
  const g = group(root, X0 - 0.05, 0, zc);
  g.userData.noMerge = true;
  const leaves = [-1, 1].map((s) => box(g, 0.04, DH, DW / 2 - 0.006, leaf, 0, 0, s * DW / 4, 0.006));
  return {
    set(k) { leaves.forEach((m, i) => { m.position.z = (i ? 1 : -1) * (DW / 4 + k * DW / 2 * 1.02); }); },
  };
}

function display(root, zc) {
  const tex = canvasTex(256, 96, (c, W, H) => {
    c.fillStyle = '#16181c'; roundRect(c, 0, 0, W, H, 18); c.fill();
    c.fillStyle = '#f5f7fa'; c.font = `600 56px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillText('12', W / 2 + 14, H / 2 + 2);
    c.fillStyle = '#5fd39a';
    c.beginPath(); c.moveTo(60, 30); c.lineTo(74, 56); c.lineTo(46, 56); c.closePath(); c.fill();
  });
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: tex }));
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
