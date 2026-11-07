// 俯视里的一间办公室：屋顶揭掉，矮墙围一圈（前墙靠右开门），地上铺这组的主题色、写着组名；
// 中间两排桌子对着坐，每人一把椅子、一台笔记本；空闲的人不坐，在门这边的过道上溜达。角落两盆植物。
// 对外：buildRoom(parent, { f, x, z, w, d }, seed) → { g, people, tick(dt, t) }
import * as THREE from 'three';
import { C, ACCENTS, mat, glow, box, cyl, put, sphGeo, canvasTex, FONT, hex } from '../../../办公楼/office/kit.js';
import { PALETTE } from '../../../办公楼/figure.js';
import { tiny } from './tiny.js';
import { SEAT } from './campus.js';

const WALL_H = 0.7, WALL_T = 0.14, DOOR = 1.1;
const BODY = ['coral', 'ocean', 'matcha', 'lemon', 'grape', 'teal', 'peach', 'haze', 'apricot', 'mint', 'cherry', 'lavender'];

function plant(g, x, z, s = 1) {
  cyl(g, 0.16 * s, 0.13 * s, 0.26 * s, mat(C.pot), x, 0.06, z);
  put(g, sphGeo(14), mat(C.leaf), x, 0.42 * s, z, { s: 0.3 * s });
  put(g, sphGeo(14), mat(C.leafLight), x - 0.08 * s, 0.56 * s, z - 0.08 * s, { s: 0.16 * s });
}

// 地上的组名：白天地毯上一行字，像地贴
function nameplate(g, f, w, d) {
  const A = ACCENTS[f.accent] ?? ACCENTS.sage;
  const tex = canvasTex(1024, 128, (c, W, H) => {
    c.font = `700 72px ${FONT}`; c.fillStyle = hex(A.deep); c.textBaseline = 'middle';
    c.fillText(f.name, 8, H / 2);
    const nw = c.measureText(f.name).width;
    c.font = `500 44px ${FONT}`; c.globalAlpha = 0.75;
    c.fillText(`${f.label} · ${f.line}`, nw + 36, H / 2 + 6);
  });
  const pw = Math.min(w - 0.8, 3.6), ph = pw * (128 / 1024);
  put(g, new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    -w / 2 + 0.4 + pw / 2, 0.085, -d / 2 + 0.42, { rx: -Math.PI / 2, cast: false, receive: false });
}

export function buildRoom(parent, { f, x, z, w, d }, seed = 0) {
  const A = ACCENTS[f.accent] ?? ACCENTS.sage;
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const wall = mat(C.warmWhite, { rough: 0.9 });
  // 地面：一块米白的底，里面铺主题色地毯
  box(g, w, 0.06, d, mat(C.white, { rough: 0.85 }), 0, 0, 0, 0.04);
  box(g, w - 0.5, 0.012, d - 0.5, mat(A.soft, { rough: 0.95 }), 0, 0.06, 0, 0.1);
  // 墙：后、左、右三面整墙，前墙靠右开一个门
  box(g, w, WALL_H, WALL_T, wall, 0, 0, -d / 2 + WALL_T / 2, 0.02);
  for (const s of [-1, 1]) box(g, WALL_T, WALL_H, d, wall, s * (w / 2 - WALL_T / 2), 0, 0, 0.02);
  const doorX = w / 2 - 0.5 - DOOR / 2;
  const leftLen = doorX - DOOR / 2 + w / 2, rightLen = w / 2 - (doorX + DOOR / 2);
  box(g, leftLen, WALL_H, WALL_T, wall, -w / 2 + leftLen / 2, 0, d / 2 - WALL_T / 2, 0.02);
  box(g, rightLen, WALL_H, WALL_T, wall, w / 2 - rightLen / 2, 0, d / 2 - WALL_T / 2, 0.02);
  nameplate(g, f, w, d);
  plant(g, -w / 2 + 0.45, d / 2 - 0.45, 1);
  plant(g, w / 2 - 0.45, -d / 2 + 0.5, 0.85);

  // 桌子和人：两排对坐（后排面朝前、前排面朝后），一人一张桌、一把椅子、一台笔记本
  const people = [];
  f.members.forEach((m, k) => {
    const row = k % 2, col = Math.floor(k / 2);
    const sx = -w / 2 + 0.8 + (col + 0.5) * SEAT;
    const dz = row ? 0.32 : -0.32, pz = row ? 1.0 : -1.0, ry = row ? Math.PI : 0;
    box(g, SEAT - 0.24, 0.05, 0.62, mat(C.oak, { rough: 0.6 }), sx, 0.42, dz, 0.02);           // 桌面
    box(g, 0.42, 0.02, 0.28, mat(C.steel, { metal: 0.6, rough: 0.35 }), sx, 0.47, dz + (row ? -0.06 : 0.06), 0.01); // 笔记本底
    const scr = box(g, 0.42, 0.02, 0.1, glow(m.status === 'working' ? 0x9fd4ff : C.screen, m.status === 'working' ? 0.9 : 0.2), sx, 0.49, dz + (row ? 0.15 : -0.15), 0.01);
    scr.userData.noMerge = true; // 屏幕亮不亮跟着状态变，不拼进大网格
    cyl(g, 0.24, 0.24, 0.26, mat(C.graphite, { rough: 0.7 }), sx, 0.06, pz);                    // 椅子
    const p = tiny(g, { color: PALETTE[BODY[(seed * 5 + k) % BODY.length]].hex, status: m.status });
    if (m.status === 'idle') p.stroll(-w / 2 + 0.6, w / 2 - 0.6, d / 2 - 0.62);
    else p.sit(sx, pz, ry);
    p.member = m;
    people.push(p);
  });
  return { g, people, f, tick: (dt, t) => { for (const p of people) p.tick(dt, t); } };
}
