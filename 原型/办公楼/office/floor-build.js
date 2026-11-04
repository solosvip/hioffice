// 建一层楼：楼体、家具、绿植摆进 root（root 的原点就是这层的地面）。上面这层和下面那层都用它，布局一样，只换主题色和楼层号。
// 下面那层（lower）多两样：前面和右面是落地玻璃（隔着玻璃看进去），楼板下面再露一截往下淡出的外立面；
// 它的大屏只是一块亮着的屏（能点、会画计划的只有上面这层那块）；夜里屋里另外点几盏灯。
// 对外：buildFloor(root, accent, { lower, label }) → { doors }（两部电梯的门，每帧照着电梯的开关状态摆）
import * as THREE from 'three';
import { C, mat, put, group, box, cylGeo, torGeo } from './kit.js';
import { X0, Z0, ZONES } from './layout.js';
import { buildShell } from './shell.js';
import { longTable, leadArea, lounge, pantry, phoneBooth, standTable, windowBar } from './furniture.js';
import { bigScreen } from './bigscreen.js';
import { leafyPlant, puffTree, snakePlant, bins, robotVacuum } from './props.js';

export function buildFloor(root, accent, { lower = false, label } = {}) {
  const { doors } = buildShell(root, accent, { lower, label });
  longTable(root, accent);
  leadArea(root, accent);
  lounge(root, accent);
  bigScreen(root, { live: !lower });
  pantry(root, accent, X0);
  for (const x of ZONES.booths.xs) phoneBooth(root, accent, x, ZONES.booths.z, 0); // 两个电话间靠玻璃，门朝屋里
  standTable(root, accent);
  windowBar(root, accent);
  decor(root);
  if (lower) nightLamps(root);
  return { doors };
}

function decor(root) {
  // 沿玻璃的绿植，和一棵靠角落的小树
  leafyPlant(root, -2.7, 0, Z0 + 0.75, 1.0, 3);
  leafyPlant(root, 2.35, 0, Z0 + 0.75, 0.9, 11);
  puffTree(root, 7.85, 0, Z0 + 0.8, 1.0, 5);
  snakePlant(root, X0 + 0.3, 0, 4.76, 1.0, 8); // 贴墙放在电梯和墙角之间，不挡电梯门
  bins(root, -4.9, 0, -1.2, Math.PI / 2);
  robotVacuum(root, 7.95, 4.5, Math.PI);
  // 标识墙上方的挂钟
  const clock = group(root, X0 + 0.1, 2.45, (ZONES.feature.z0 + ZONES.feature.z1) / 2, Math.PI / 2);
  put(clock, cylGeo(0.22, 0.22, 0.04), mat(C.white, { rough: 0.4 }), 0, 0, 0.02, { rx: Math.PI / 2 });
  put(clock, torGeo(0.22, 0.018), mat(C.charcoal, { rough: 0.4 }), 0, 0, 0.03);
  const hands = [[0.12, 0.016, -0.9], [0.17, 0.01, 0.7]];
  for (const [l, w, a] of hands) {
    const h = group(clock, 0, 0, 0.05);
    h.rotation.z = a;
    box(h, w, l, 0.008, mat(C.charcoal), 0, 0, 0, 0.004, { cast: false });
  }
}

// 下面那层夜里的灯：长桌、组长桌、休息区各一盏，白天关着（亮度由 daylight.js 按 userData.k 调）。
// 上面这层的灯装在 daylight.js 里；下层只放三盏，隔着玻璃看是亮着的就够，灯多了整栋楼都要多算
function nightLamps(root) {
  const T = ZONES.table, L = ZONES.lead, S = ZONES.lounge;
  for (const [x, y, z, k] of [[T.x, 2.5, T.z, 10], [L.x, 2.4, L.z + 0.4, 7], [S.x, 2.4, S.z - 0.4, 7]]) {
    const p = new THREE.PointLight(0xffd6a0, 0, 7, 2);
    p.position.set(x, y, z);
    p.userData.k = k;
    root.add(p);
  }
}
