// 走位：过道路网和小人能去的地方。小人只沿过道走（不穿桌椅），到了目的地附近再一跳坐上去。
// 所有坐标都是地面上的 x、z；“坐上去”的点带高度 y。
import { SEATS, ZONES, STOOL_TOP, RUG_TOP } from './layout.js';

const BZ = -2.0;   // 背面过道（靠玻璃那排椅子后面）
const FZ = 2.5;    // 前面过道（靠镜头那排椅子后面）
const RX = 2.55;   // 长桌右边的竖过道
const LX = -6.3;   // 长桌左边、电梯厅前的竖过道

// 排座顺序：先坐面朝镜头那排（每排先中间再两边），坐满了才坐背对镜头那排
export const SEAT_ORDER = [1, 0, 2, 4, 3, 5];
export const FACING_SEATS = new Set([0, 1, 2]);

// 上下座位都从椅子右手边侧着跳：从正后方跳会穿过椅背。椅子坐垫宽 0.5，侧边留出一个小人的位置
const SIDE = 0.65;
const seatSide = (i) => [SEATS[i].x + SIDE, SEATS[i].z];

// —— 路网：点 + 相邻关系 ——
const nodes = {
  LB: [LX, BZ], RB: [RX, BZ], RM: [RX, 0.9], RF: [RX, FZ], LF: [LX, FZ], S2: [ZONES.stand.x, FZ],
  LIFT: [-7.45, 2.2], LIFT2: [-7.45, 3.65], // 两部电梯门口：靠里那部下楼，靠外那部上来
};
SEATS.forEach((s, i) => { nodes['seat' + i] = [s.x + SIDE, s.z < ZONES.table.z ? BZ : FZ]; });
const edges = {};
const link = (a, b) => { (edges[a] ??= []).push(b); (edges[b] ??= []).push(a); };
// 同一条横过道上的点按 x 排好依次相连
for (const z of [BZ, FZ]) {
  const row = Object.keys(nodes).filter((k) => nodes[k][1] === z && !k.startsWith('LIFT')).sort((a, b) => nodes[a][0] - nodes[b][0]);
  for (let i = 1; i < row.length; i++) link(row[i - 1], row[i]);
}
link('RB', 'RM'); link('RM', 'RF'); link('LB', 'LF'); link('LF', 'LIFT'); link('LF', 'LIFT2');

const dist = (a, b) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
function shortest(from, to) {
  const d = { [from]: 0 }, prev = {}, todo = new Set(Object.keys(nodes));
  while (todo.size) {
    let u = null;
    for (const k of todo) if (d[k] !== undefined && (u === null || d[k] < d[u])) u = k;
    if (u === null || u === to) break;
    todo.delete(u);
    for (const v of edges[u] ?? []) {
      const nd = d[u] + dist(u, v);
      if (d[v] === undefined || nd < d[v]) { d[v] = nd; prev[v] = u; }
    }
  }
  const path = [to];
  while (path[0] !== from) path.unshift(prev[path[0]]);
  return path.map((k) => nodes[k]);
}

// —— 能去的地方：从哪个路口进、沿途经过哪些点、最后落在哪、朝哪 ——
const facing = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const ST = ZONES.stand; // 站立小圆桌
const BAR = ZONES.bar;  // 窗边吧台
const SOFA_X = ZONES.lounge.x;     // 休息区的横向位置：沙发、扶手椅的落座点都跟着它走
const stool = (i) => {
  const a = ST.angles[i];
  const x = ST.x + Math.cos(a) * ST.r, z = ST.z + Math.sin(a) * ST.r;
  return { x, y: STOOL_TOP, z, ry: facing(x, z, ST.x, ST.z) };
};
// 吧台凳：从背面过道离它最近的路口进，走到凳子正后方，往前一跳坐上去，面朝窗外
const BACK_ROW = SEATS.map((s, i) => i).filter((i) => SEATS[i].z < ZONES.table.z); // 背对窗、坐在背面过道边的那排
const barNode = (x) => 'seat' + BACK_ROW.reduce((b, i) => (Math.abs(SEATS[i].x + SIDE - x) < Math.abs(SEATS[b].x + SIDE - x) ? i : b));
const barSpot = (x) => ({ node: barNode(x), via: [[x, BAR.seatZ + 0.75]], at: { x, y: STOOL_TOP, z: BAR.seatZ, ry: Math.PI }, kind: 'idle' });
export const SPOTS = {
  report: { node: 'RM', via: [[5.2, 0.9]], at: { x: ZONES.report.x, y: RUG_TOP, z: -0.1, ry: Math.PI }, kind: 'stand' },
  // 沙发和扶手椅有靠背和扶手：走到座位正前方，转身背对座位，往后一跳坐上去（backIn）
  // 沙发从沙发和茶几之间那条缝过去；扶手椅从茶几靠窗那一侧绕到椅子正前方
  sofaL: { node: 'RF', via: [[3.2, 2.88], [SOFA_X - 0.73, 2.88]], at: { x: SOFA_X - 0.73, y: 0.39 + RUG_TOP, z: 2.21, ry: 0 }, kind: 'idle', backIn: true },
  sofaR: { node: 'RF', via: [[2.55, 4.55], [SOFA_X + 2.4, 4.55], [SOFA_X + 2.4, 2.88], [SOFA_X + 0.73, 2.88]], at: { x: SOFA_X + 0.73, y: 0.39 + RUG_TOP, z: 2.21, ry: 0 }, kind: 'idle', backIn: true },
  armL: { node: 'RF', via: [[2.55, 4.55], [SOFA_X - 1.0, 4.45], [SOFA_X - 1.0, 3.55]], at: { x: SOFA_X - 1.65, y: 0.35 + RUG_TOP, z: 3.55, ry: Math.PI / 2 }, kind: 'idle', backIn: true },
  armR: { node: 'RF', via: [[2.55, 4.55], [SOFA_X + 1.0, 4.45], [SOFA_X + 1.0, 3.55]], at: { x: SOFA_X + 1.65, y: 0.35 + RUG_TOP, z: 3.55, ry: -Math.PI / 2 }, kind: 'idle', backIn: true },
  // 站立圆桌：右前那张从桌子右边绕过去，左前那张从电梯厅那条竖过道上去，后面那张从前面过道直接上
  stool0: { node: 'seat1', via: [[ST.x + 1.6, 2.9], [ST.x + 1.6, stool(0).z]], at: stool(0), kind: 'idle' },
  stool1: { node: 'LF', via: [[LX, stool(1).z]], at: stool(1), kind: 'idle' },
  stool2: { node: 'S2', via: [], at: stool(2), kind: 'idle' },
  ...Object.fromEntries(BAR.seats.map((x, i) => ['bar' + i, barSpot(x)])),
  pantry: { node: 'LB', via: [], at: { x: -7.3, y: 0, z: -3.2, ry: -Math.PI / 2 }, kind: 'idle' },
  // 进出各用一部电梯，进的人和出的人不在门口撞上
  lift: { node: 'LIFT', via: [], at: { x: -8.05, y: 0, z: 2.0, ry: -Math.PI / 2 }, kind: 'lift' },
  liftOut: { node: 'LIFT2', via: [], at: { x: -8.05, y: 0, z: 3.85, ry: Math.PI / 2 }, kind: 'lift' },
};
// seat1 是前排节点名的占位：stool0 从前面过道最靠左的工位口进
SPOTS.stool0.node = 'seat' + SEATS.findIndex((s) => s.z > ZONES.table.z && s.x < ZONES.table.x - 1);


// 地点 → 路网节点名
const placeNode = (p) => (p.seat !== undefined ? 'seat' + p.seat : SPOTS[p.spot].node);
// 进出某个地方的这几个点紧挨着家具，标成 fixed：走路时不往右偏
const fixed = (pts) => pts.map((q) => Object.assign([...q], { fixed: true }));
const placeVia = (p) => fixed(p.seat !== undefined ? [seatSide(p.seat)] : SPOTS[p.spot].via);
export const placeAt = (p) => (p.seat !== undefined ? SEATS[p.seat] : SPOTS[p.spot].at);

// 从一个地方走到另一个地方：返回地面上依次经过的点（不含起点和最后那一跳）
export function route(from, to) {
  const out = [...placeVia(from)].reverse();
  out.push(...shortest(placeNode(from), placeNode(to)));
  out.push(...placeVia(to));
  // 去掉相邻重复点
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05);
}
