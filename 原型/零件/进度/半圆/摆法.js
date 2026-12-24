// 摆法：给在工作的组排座位（用户 11-06）——1～4 组排成一排（照拍板：发言台在后面，一排人在前面），5 组以上围成马蹄形。
// 超过 8 组（真数据里能到十几个项目）圈按组数放大，座位之间还是一样宽。
// 只算位置，不碰 3D 物件，也不认识状态和发言顺序。order 是排好的组（同一工作分类挨着），eye 是镜头位置（马蹄形按屏幕上看着的距离分座位）。
// 对外：tightFor(会场宽, 高) → 有多挤（0 平时～1 最窄）；shapeAt(有多挤) → { wide, deep } 马蹄形左右收成几成、前后拉长几成；layoutFor(order, { eye, elev, wide, deep }) → {
//   kind: 'row' | 'arc'；labelR: 马蹄形里分类圆牌离台多远；size: 坐着的组长缩到几成（不写＝不缩）
//   stage: 发言台在哪；reach: 离台多远以外就是坐着的大小（越近越大，台上最大）
//   seats: Map(组 id → { pos, yaw, crew: [组员站哪], crewK: 组员比平时大几倍, rim: 脚下的进度环多大（名字牌挂在它下面） })
//   lines: [{ line, groups, kind: 'arc' | 'bar', labelAt: 分类圆牌的圆心（在分区的中线上，人蹦、换人都不动）, zone: 地上这个分类的分区多大, ...形状 }]
//   span: 取景至少要装下的点（人少时不把人放得特别大）
// }
import * as THREE from 'three';

export const ROW_MAX = 4; // 几组以内排一排

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SPOT_R = 0.46, STAGE_RIM = 0.83; // 座位圈、发言台光圈的外沿
// —— 马蹄形 ——
const UPDOWN = 0.7; // 上下挨着的两组按屏幕距离的几成算：算得短，分到的就开（中间要夹上面那组的名字牌和下面那组头顶的牌子；用户 11-07 四种牌子都挂以后）
const R = 3.4, SPAN = (250 * Math.PI) / 180, GAP = 0.55; // 座位离台多远；张开多大；两个工作分类之间多空几个座位
const ROOMY = 8; // 这么多组以内用上面的圈；再多就按组数放大
// 超过 CROWDED 组，两侧上下挨着的组里上面那组的名字牌会压到下面那组头上：马蹄形开口收窄、上下的距离算得更短（分到的座位更开）。
// 超过 PACKED 组光拉开还不够（1100 宽的窗口里），坐着的人和组员再缩一成（台上的人不缩）
const CROWDED = 10, CROWDED_SPAN = (300 * Math.PI) / 180, CROWDED_UPDOWN = 0.5;
const PACKED = 12, PACKED_SIZE = 0.9;
// 分类圆牌放在扇形中线上、座位和发言台之间（用户 11-07：台后那块被台上的人挡住一角也没关系，人本来就在圆牌上层）。
// 这里给的是正左、正右那样离台多远；台后的按屏幕上看着的再往外放，几块看起来离台边一样远（圆牌摆位.js）
const LABEL_IN = 1.8; // 圆牌离座位圈往里多远（圆牌 84 像素，11-07 加大）：再往台子收一点，不碰后排的名字牌
const ZONE_IN = 1.15, ZONE_PAST = 1.2; // 分区：从发言台光圈外面一点，到组员背后（座位圈再往外这么远）
// 一片扇形比自己两头的组多垫出去多少；挨着的两片之间至少露出多宽的底色（弧度）。组多时垫出去的边会撞上，叠的那条颜色深一截
const ZONE_EDGE = 0.28, ZONE_SEAM = 0.02;
// 组员在组长背后的一段弧上：离组长多远、往两边张开多大；正后方的那个站远一点，从头顶上露出来
const CREW_R = 0.68, CREW_BACK = 0.98, CREW_SPAN = (110 * Math.PI) / 180;
// 背后挨着别的座位时（会挡它的名字牌），组员整段排到圈外侧那一边（用户 11-06：不许进圈里压线名）：从斜后方 44° 排到侧边 110°（名字牌加了「几项/几项」变长了，不能再往前）
const SIDE_FROM = (44 * Math.PI) / 180, SIDE_TO = (110 * Math.PI) / 180, CREW_SIDE_R = 0.95;
// —— 一排 ——
const SLOT = 2.1, ROW_GAP = 0.5, STAGE_Z = -2.7; // 两组隔多远；两个工作分类之间多空一点；发言台在这排后面多远
const BAR_Z = 1.45; // 圆牌那一行在这排前面多远（名字牌下面）
const ZONE_BACK = 1.25, ZONE_FRONT = 0.95, ZONE_R = 0.35; // 分区：往组员背后多出多少、往圆牌前面多出多少、圆角
const BAR_LABEL = 0.4; // 一排时圆牌在线名那一行，离名字牌多远
const HERO_K = 1.05 / 0.6; // 只有一组时他就站在台上，组员跟着放大
// 一排时组员让出组长上台的路（用户 11-06）：组长到发言台走直线，组员不站在任何一条路的 CLEAR 以内（自己组长的、从旁边经过的别组组长的）。
// 组员都站到背向那条路的一侧（左边的组站左边，右边的组站右边，正中间的分站两边），从斜后方排到侧边；
// 想站的地方挡路，就往外挪到最近的不挡路、也不挨着别的组员的地方
const CLEAR = 0.66, ASIDE_R = 0.72, ASIDE_MAX = 125, ASIDE_GAP = 45; // CLEAR：组长半宽约 0.38（走近台时还会变大一点）、组员约 0.22，再留一点空；角度都用度，0 是正后方、正数往右
const ASIDE = { 1: [42], 2: [42, 90], 3: [42, 76, 110] }, ASIDE_MID = { 1: [80], 2: [-80, 80], 3: [-50, 50, 100] };
// 围一圈时组员站在组长背后的角度（0 是正后方，正数往右）：正后方的人会被头顶的「!」挡住，所以让到右后方，右边那个再往外让一点
const BEHIND = { 1: [30], 2: [-55, 55], 3: [-55, 22, 80] };

// φ=0 在圈的最里面（离你最远），往两边张开。
// 马蹄形左右收成八成（用户 11-08：在 MacBook 上整个场子太扁、两侧铺到边上）：地上是一个竖一点的椭圆，镜头取景时空出来的地方用来把人放大。
// 座位、分类圆牌、地上的分区都按它摆（圆牌摆位.js、分区.js、会议.js 用 onGround / WIDE）
export const WIDE = 0.8;
// 会场又窄又高（嵌在「我的办公室」里、右边翻开一页时）：左右再收一点、前后拉开一点。左右省下来的，镜头用来把人放大，不收人只剩一点点大；
// 前后拉开，上面那组的名字牌才不压下面那组头上。宽高比到 0.68 都照旧，再窄就收，到 0.64 收到底
const WIDE_MIN = 0.54, DEEP_MAX = 1.3, NARROW = 0.68, NARROWEST = 0.64;
export const tightFor = (w, h) => (w && h ? Math.min(1, Math.max(0, (NARROW - w / h) / (NARROW - NARROWEST))) : 0);
export const shapeAt = (k) => ({ wide: WIDE + (WIDE_MIN - WIDE) * k, deep: 1 + (DEEP_MAX - 1) * k });
export const onGround = (v, phi, r, wide = WIDE, deep = 1) => v.set(wide * r * Math.sin(phi), 0, -deep * r * Math.cos(phi));

// 组员站哪：tilt 0 是在组长背后排一段弧，±1 是整段排到左边 / 右边
function crewOf(pos, n, tilt, k = 1) {
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const a = tilt ? tilt * (SIDE_FROM + (SIDE_TO - SIDE_FROM) * t) : n > 1 ? -CREW_SPAN / 2 + CREW_SPAN * t : 0;
    const r = (tilt ? CREW_SIDE_R : Math.abs(a) < 0.2 ? CREW_BACK : CREW_R) * k;
    return V(pos.x + Math.sin(a) * r, 0, pos.z - Math.cos(a) * r);
  });
}
function behind(pos, n) {
  return (BEHIND[n] ?? []).map((d) => {
    const a = (d * Math.PI) / 180, r = Math.abs(d) < 40 ? CREW_BACK : CREW_R; // 后面的站远一点，从头顶上露出来
    return V(pos.x + Math.sin(a) * r, 0, pos.z - Math.cos(a) * r);
  });
}
// 点 p 离线段 a→b 多远（地面上）
function toSeg(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
// 一排时的组员站法：all 是这一排所有组长的座位（每个都有一条上台的路）
function aside(pos, n, stage, all) {
  // 斜后方的站远一点，从头顶的「!」旁边露出来；侧边的站近一点，不挤到隔壁组
  const spot = (d) => { const a = (d * Math.PI) / 180, r = Math.abs(d) < 60 ? CREW_BACK : ASIDE_R; return V(pos.x + Math.sin(a) * r, 0, pos.z - Math.cos(a) * r); };
  const room = (d) => Math.min(...all.map((q) => toSeg(spot(d), q, stage)));
  const ok = (d, taken) => Math.abs(d) >= 20 && Math.abs(d) <= ASIDE_MAX && room(d) >= CLEAR && taken.every((t) => Math.abs(d - t) >= ASIDE_GAP);
  const side = stage.x - pos.x > 0.3 ? -1 : stage.x - pos.x < -0.3 ? 1 : 0; // 路往右去就站左边
  const want = (side ? ASIDE[n]?.map((d) => d * side) : ASIDE_MID[n]) ?? []; // 只有组长、没有组员的组：没人要站
  const taken = [];
  for (const d0 of want) {
    const out = side || Math.sign(d0); // 先往外挪
    let got = null;
    for (let k = 0; k <= 2 * ASIDE_MAX && got === null; k++) for (const d of k ? [d0 + out * k, d0 - out * k] : [d0]) if (ok(d, taken)) { got = d; break; }
    // 实在没地方（组太挤）：站在离路最远的地方
    if (got === null) got = Array.from({ length: 2 * ASIDE_MAX + 1 }, (_, i) => i - ASIDE_MAX).sort((a, b) => room(b) - room(a))[0];
    taken.push(got);
  }
  return taken.map(spot);
}
const crewCount = (g) => Math.min(3, g.people.filter((p) => !p.lead).length);
const byLine = (order) => [...new Set(order.map((g) => g.line))].map((line) => ({ line, groups: order.filter((g) => g.line === line) }));

export function layoutFor(order, { eye, elev = 0.68, wide = WIDE, deep = 1 }) {
  return order.length <= ROW_MAX ? row(order) : arc(order, eye, elev, wide, deep);
}

function row(order) {
  const seats = new Map(), lines = [];
  const stage = V(0, 0, STAGE_Z);
  if (order.length === 1) {
    // 只有一组：不开会，他一直站在台上，组员围着他
    const g = order[0];
    // 他的进度环放大到发言台光圈那么大；名字牌挂在环下面（台上的人比坐着大，挂在小圈下面会压身子）
    seats.set(g.id, { pos: stage.clone(), yaw: 0, crew: crewOf(stage, crewCount(g), 0, HERO_K), crewK: 1.4, rim: STAGE_RIM });
    lines.push(bar(g.line, [g], -SLOT / 2, SLOT / 2, STAGE_Z + BAR_Z + 0.5, STAGE_Z - ZONE_BACK - 0.3));
  } else {
    const width = (order.length - 1) * SLOT + (byLine(order).length - 1) * ROW_GAP;
    let x = -width / 2;
    const at = order.map((g, i) => {
      if (i && order[i - 1].line !== g.line) x += ROW_GAP;
      const pos = V(x, 0, 0);
      x += SLOT;
      return pos;
    });
    order.forEach((g, i) => {
      const pos = at[i];
      seats.set(g.id, { pos, yaw: Math.atan2(-pos.x, -STAGE_Z) * 0.3, crew: aside(pos, crewCount(g), stage, at), crewK: 1, rim: SPOT_R });
    });
    for (const { line, groups } of byLine(order)) {
      const xs = groups.map((g) => seats.get(g.id).pos.x);
      lines.push(bar(line, groups, Math.min(...xs) - SLOT * 0.42, Math.max(...xs) + SLOT * 0.42, BAR_Z, -ZONE_BACK));
    }
  }
  // 取景至少按 4 组排开算：组少时人不会被放得特别大（拍板也这样）
  const half = ((ROW_MAX - 1) * SLOT) / 2 + 0.9;
  return { kind: 'row', stage, reach: -STAGE_Z * 0.95, seats, lines, span: [V(-half, 0, 0), V(half, 0, 0)] };
}

function bar(line, groups, x0, x1, z, back) {
  return { line, groups, kind: 'bar', x0, x1, z, labelAt: V((x0 + x1) / 2, 0, z + BAR_LABEL),
    zone: { x0, x1, z0: back, z1: z + ZONE_FRONT, r: ZONE_R } };
}

function arc(order, eye, elev, wide, deep) {
  const at = (phi, r) => onGround(V(0, 0, 0), phi, r, wide, deep);
  const r = R * Math.max(1, order.length / ROOMY), crowded = order.length > CROWDED, size = order.length > PACKED ? PACKED_SIZE : 1;
  const span = crowded ? CROWDED_SPAN : SPAN, updown = crowded ? CROWDED_UPDOWN : UPDOWN;
  // 座位角度按屏幕上看起来的距离平均分：离镜头远的（圈的最里面）看着小、挤，角度上要分得开一点
  const groupsOf = byLine(order);
  const units = order.length - 1 + (groupsOf.length - 1) * GAP;
  const N = 400, phis = [], len = [0];
  for (let i = 0; i <= N; i++) phis.push(-span / 2 + (span * i) / N);
  for (let i = 1; i <= N; i++) {
    const a = at(phis[i - 1], r), b = at(phis[i], r);
    len.push(len[i - 1] + Math.hypot(b.x - a.x, (b.z - a.z) * Math.sin(elev) * updown) / a.distanceTo(eye)); // 前后方向在屏幕上被镜头压扁
  }
  const angleAt = (k) => { const want = k * len[N]; let i = 1; while (i < N && len[i] < want) i++; return phis[i - 1] + (phis[i] - phis[i - 1]) * ((want - len[i - 1]) / (len[i] - len[i - 1] || 1)); };
  const angles = new Map();
  let u = 0;
  order.forEach((g, i) => {
    if (i && order[i - 1].line !== g.line) u += GAP;
    angles.set(g.id, angleAt(u / (units || 1)));
    u += 1;
  });
  // 背后（离镜头更远）挨着别的座位时，组员排到圈外侧（左半边的往左、右半边的往右）
  const posOf = (g) => at(angles.get(g.id), r), plain = (g) => onGround(V(0, 0, 0), angles.get(g.id), r); // plain：没收没拉的位置，会场变宽变窄时组员不换边
  const crewSide = (g) => {
    const p = plain(g), 挨着 = order.some((o) => { const q = plain(o); return q.z < p.z - 0.1 && q.distanceTo(p) < R; });
    return 挨着 ? Math.sign(p.x) || 1 : 0;
  };
  const seats = new Map();
  for (const g of order) {
    const pos = posOf(g);
    const side = crewSide(g), crew = side ? crewOf(pos, crewCount(g), side) : behind(pos, crewCount(g));
    seats.set(g.id, { pos, yaw: Math.atan2(-pos.x, -pos.z) * 0.45, crew, crewK: size, rim: SPOT_R }); // 面朝发言台，再往你这边偏一点
  }
  const edges = groupsOf.map(({ groups }) => ({ a0: angles.get(groups[0].id) - ZONE_EDGE, a1: angles.get(groups.at(-1).id) + ZONE_EDGE }));
  // 撞上了（或只剩一丝）的两片，从两边挨着的那两组正中间切开、各让半道缝；间距够的一点不动
  edges.slice(1).forEach((next, i) => {
    const prev = edges[i];
    if (next.a0 - prev.a1 >= ZONE_SEAM) return;
    const cut = (prev.a1 + next.a0) / 2;
    prev.a1 = cut - ZONE_SEAM / 2; next.a0 = cut + ZONE_SEAM / 2;
  });
  const lines = groupsOf.map(({ line, groups }, i) => {
    const { a0, a1 } = edges[i], mid = (a0 + a1) / 2;
    return { line, groups, kind: 'arc', a0, a1, labelAt: at(mid, r - LABEL_IN), zone: { rIn: ZONE_IN, rOut: r + ZONE_PAST, wide, deep } };
  });
  return { kind: 'arc', wide, deep, stage: V(0, 0, 0), reach: r, labelR: r - LABEL_IN, size, seats, lines, span: [] };
}

export { SPOT_R, STAGE_RIM, ZONE_IN };
