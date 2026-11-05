// 建一层楼：楼体、家具、绿植摆进 root（root 的原点就是这层的地面）。换主题色时整层重建
// 对外：buildFloor(root, accent) → { lifts }（两部电梯的门和轿厢，每帧 show(电梯) 照着电梯的状态摆）
import { C, mat, put, group, box, cylGeo, torGeo } from './kit.js';
import { X0, Z0, ZONES } from './layout.js';
import { buildShell } from './shell.js';
import { longTable, leadArea, lounge, pantry, phoneBooth, standTable, windowBar } from './furniture.js';
import { bigScreen } from './bigscreen.js';
import { leafyPlant, puffTree, snakePlant, bins, robotVacuum } from './props.js';

export function buildFloor(root, accent) {
  const { lifts } = buildShell(root, accent);
  longTable(root, accent);
  leadArea(root, accent);
  lounge(root, accent);
  bigScreen(root);
  pantry(root, accent, X0);
  for (const x of ZONES.booths.xs) phoneBooth(root, accent, x, ZONES.booths.z, 0); // 两个电话间靠玻璃，门朝屋里
  standTable(root, accent);
  windowBar(root, accent);
  decor(root);
  return { lifts };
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
