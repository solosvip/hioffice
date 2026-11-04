// 走位：过道路网和小人能去的地方。小人只沿过道走（不穿桌椅），到了目的地附近再一跳坐上去。
// 所有坐标都是地面上的 x、z；“坐上去”的点带高度 y。
import { SEATS, LEAD_SEAT, ZONES, STOOL_TOP, RUG_TOP, X0 } from './layout.js';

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
  LB: [LX, BZ], LM: [LX, 0.4], RB: [RX, BZ], RM: [RX, 0.9], RF: [RX, FZ], LF: [LX, FZ], S2: [ZONES.stand.x, FZ],
  LIFT: [-7.45, 2.2], LIFT2: [-7.45, 3.65], // 两部电梯门口：靠里那部下楼，靠外那部上来
  LL: [3.35, BZ], // 背面过道往右走到头、组长桌左边的路口：组长从这里进出自己的座位
};
// 每个工位在过道上有两个点：seat 是上下椅子的路口（椅子右手边），look 是正后方（组长巡视时站在这儿看）
SEATS.forEach((s, i) => {
  const z = s.z < ZONES.table.z ? BZ : FZ;
  nodes['seat' + i] = [s.x + SIDE, z];
  nodes['look' + i] = [s.x, z];
});
const edges = {};
const link = (a, b) => { (edges[a] ??= []).push(b); (edges[b] ??= []).push(a); };
// 同一条横过道上的点按 x 排好依次相连
for (const z of [BZ, FZ]) {
  const row = Object.keys(nodes).filter((k) => nodes[k][1] === z && !k.startsWith('LIFT')).sort((a, b) => nodes[a][0] - nodes[b][0]);
  for (let i = 1; i < row.length; i++) link(row[i - 1], row[i]);
}
link('RB', 'RM'); link('RM', 'RF'); link('LB', 'LM'); link('LM', 'LF'); link('LF', 'LIFT'); link('LF', 'LIFT2');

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
// 电梯门口：离门 0.6 站着等。离开的人在下楼那部门口往标识墙方向排成一列，前后隔 0.65
export const DOOR_X = X0 + 0.6;
export const QUEUE = [0, 1, 2, 3, 4].map((k) => ({ x: DOOR_X, z: ZONES.lifts[0] - k * 0.65 }));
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
  // 进出各用一部电梯，进的人和出的人不在门口撞上。lift 是下楼那部的门口（排队的第一个位置），liftOut 是上来那部的门口
  lift: { node: 'LIFT', via: [], at: { x: QUEUE[0].x, y: 0, z: QUEUE[0].z, ry: -Math.PI / 2 }, kind: 'lift' },
  liftOut: { node: 'LIFT2', via: [], at: { x: DOOR_X, y: 0, z: ZONES.lifts[1], ry: Math.PI / 2 }, kind: 'lift' },
  // 排在后面的：从长桌左边的竖过道过来，面朝前面的人
  ...Object.fromEntries(QUEUE.slice(1).map((q, i) => ['liftQ' + (i + 1), { node: 'LM', via: [[q.x + 0.6, q.z]], at: { x: q.x, y: 0, z: q.z, ry: 0 }, kind: 'queue' }])),
};
// seat1 是前排节点名的占位：stool0 从前面过道最靠左的工位口进
SPOTS.stool0.node = 'seat' + SEATS.findIndex((s) => s.z > ZONES.table.z && s.x < ZONES.table.x - 1);


// 组长的座位：从桌子左边和背柜之间进到桌后，在椅子左手边跳上去
const LEAD_VIA = [[3.35, -3.25], [LEAD_SEAT.x - 0.8, -3.25]];

// 地点有四种：{ seat: 工位号 }、{ spot: SPOTS 里的名字 }、{ lead: true } 组长座位、{ node: 路口名 } 站在过道的某个路口
const placeNode = (p) => (p.seat !== undefined ? 'seat' + p.seat : p.lead ? 'LL' : p.node ?? SPOTS[p.spot].node);
// 进出某个地方的这几个点紧挨着家具，标成 fixed：走路时不往右偏
export const fixed = (pts) => pts.map((q) => Object.assign([...q], { fixed: true }));
const placeVia = (p) => fixed(p.seat !== undefined ? [seatSide(p.seat)] : p.lead ? LEAD_VIA : p.node ? [] : SPOTS[p.spot].via);
export function placeAt(p) {
  if (p.seat !== undefined) return SEATS[p.seat];
  if (p.lead) return LEAD_SEAT;
  if (p.node) return { x: nodes[p.node][0], y: 0, z: nodes[p.node][1] };
  return SPOTS[p.spot].at;
}

// 组长巡视的路线：从长桌右边进背面过道，从右往左走过面朝镜头那排每个人身后，从左边绕到前面过道，再从左往右走过另一排
export const PATROL = ['RB', 'look2', 'look1', 'look0', 'LB', 'LM', 'LF', 'look3', 'look4', 'look5', 'RF'];
// 巡视路线上的这个点在谁身后（不是工位后面就是 undefined）
export const lookSeat = (node) => (node?.startsWith('look') ? Number(node.slice(4)) : undefined);

// 从一个地方走到另一个地方：返回地面上依次经过的点（不含起点和最后那一跳）
export function route(from, to) {
  const out = [...placeVia(from)].reverse();
  out.push(...shortest(placeNode(from), placeNode(to)));
  out.push(...placeVia(to));
  // 去掉相邻重复点
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05);
}

// 走到 to 跟前、停在离它 gap 远的地方（两个人面对面说话用）：返回沿途的点，最后一个就是停下的地方。
// at：对方实际站的位置（默认就是这个地方本身）
export function approach(from, to, gap, at = placeAt(to)) {
  const pts = [...route(from, to), [at.x, at.z]];
  const d = (q) => Math.hypot(q[0] - at.x, q[1] - at.z);
  let j = pts.length - 1;
  while (j >= 0 && d(pts[j]) < gap) j--;
  if (j < 0) return [pts[0]];
  // 在 A→B 这一段上找离目标正好 gap 的点（A 在 gap 外，B 在 gap 里）
  const A = pts[j], B = pts[j + 1];
  const ax = A[0] - at.x, az = A[1] - at.z, bx = B[0] - A[0], bz = B[1] - A[1];
  const a = bx * bx + bz * bz, b = 2 * (ax * bx + az * bz), c = ax * ax + az * az - gap * gap;
  const t = a > 1e-9 ? (-b - Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a) : 0;
  return [...pts.slice(0, j + 1), [A[0] + bx * t, A[1] + bz * t]];
}
