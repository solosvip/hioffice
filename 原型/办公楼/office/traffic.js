// 过道交通：小人走路时互相不穿过去。三条规则：
//   1. 靠右走：每段路都往自己的右手边偏一点，迎面走来的两个人自然错开
//   2. 前面有人就等：下一跳要落的地方离别人太近，而且是往那人身上凑，就原地等
//   3. 让路：两个人互相堵住，后进门的那个往右边让一步；挡路的人站着不动，就从旁边绕过去
// 堵太久（GIVE_UP 秒）就不等了直接走，保证不会卡死
import * as THREE from 'three';
import { X0, X1, Z0, Z1, SEATS, ZONES } from './layout.js';

const LANE = 0.3;        // 靠右偏出路线中线多远
const GAP = 0.55;        // 两个小人中心至少隔多远
const YIELD_AFTER = 0.6; // 堵住多久开始让路（秒）
const GIVE_UP = 4;       // 堵这么久就不管了
const MARGIN = 0.4;      // 离墙和玻璃至少多远

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clampFloor = (x, z) => [Math.min(X1 - MARGIN, Math.max(X0 + MARGIN, x)), Math.min(Z1 - MARGIN, Math.max(Z0 + MARGIN, z))];
// 让路时不能让到桌椅上：长桌连同两排椅子（到椅背后面一点）围起来的那一块不能站。
// 两条过道靠桌子那一侧的走线刚好在这块外面，往桌子那边让一步就会进去，这时改往另一边让
const T = ZONES.table, SEAT_OUT = Math.max(...SEATS.map((s) => Math.abs(s.z - T.z))) + 0.42;
const onFurniture = (x, z) => Math.abs(x - T.x) < T.len / 2 + 0.3 && Math.abs(z - T.z) < SEAT_OUT;
// 朝 (dx, dz) 走时右手边的单位方向
const right = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };

// 把路线的拐点往右偏（起点、终点和标了 fixed 的点不动：它们紧挨着座位和家具）
export function keepRight(from, pts) {
  const all = [[from.x, from.z], ...pts];
  const out = pts.map((p) => [...p]);
  for (let i = 1; i < all.length - 1; i++) {
    const [ax, az] = all[i - 1], [bx, bz] = all[i], [cx, cz] = all[i + 1];
    const n1 = right(bx - ax, bz - az), n2 = right(cx - bx, cz - bz);
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (k < 0.3 || pts[i - 1].fixed) continue; // 掉头的点、紧挨家具的点不偏
    out[i - 1] = clampFloor(bx + ((n1[0] + n2[0]) / k) * LANE, bz + ((n1[1] + n2[1]) / k) * LANE);
  }
  return out;
}

// 场上其他看得见的小人
const others = (crew, m) => [crew.lead, ...crew.members].filter((o) => o && o !== m && !o.inLift);

// 谁挡着 m 落到 P：P 离那人（现在的位置、正在跳去的点、马上要跳的点）太近，而且这一跳是往它身上凑
export function blocker(crew, m, P) {
  const pos = m.f.root.position;
  for (const o of others(crew, m)) {
    for (const q of [o.f.root.position, o.f.jump?.to, o.f.path?.[0]]) {
      if (q && flat(P, q) < GAP && flat(P, q) < flat(pos, q) - 0.02) return o;
    }
  }
  return null;
}

const walking = (o) => o.leg?.type === 'walk';

// 走路这一段的下一跳：路通就跳，堵了就等、让或绕
export function advance(crew, m, L, dt) {
  const f = m.f;
  const P = L.queue[0];
  const o = L.free ? null : blocker(crew, m, P); // free：进出电梯轿厢这一小段，里面的人站得近，不用互相避让
  if (!o || (m.stuck ?? 0) > GIVE_UP) {
    f.path = [L.queue.shift()];
    m.stuck = 0; m.blockedBy = null;
    return;
  }
  m.stuck = (m.stuck ?? 0) + dt;
  m.blockedBy = o;
  if (m.stuck < YIELD_AFTER) return;
  const standing = !walking(o);
  const deadlock = o.blockedBy === m && crew.members.indexOf(m) > crew.members.indexOf(o);
  if (!standing && !deadlock) return;
  // 往右边让一步（让的那个先站到旁边，等对方过去再回到路线上）；右边是桌椅就往左让
  const p = f.root.position;
  const [rx, rz] = right(P.x - p.x, P.z - p.z);
  for (const side of [1, -1]) {
    const [sx, sz] = clampFloor(p.x + rx * side * GAP, p.z + rz * side * GAP);
    const S = new THREE.Vector3(sx, 0, sz);
    if (blocker(crew, m, S) || onFurniture(sx, sz)) continue;
    f.path = [S];
    m.stuck = YIELD_AFTER * 0.5; m.blockedBy = null;
    // 挡路的站着不动：绕过它，把挨着它的那几跳去掉（最后一跳要留着，它紧挨着目的地）
    if (standing) while (L.queue.length > 1 && flat(L.queue[0], o.f.root.position) < GAP) L.queue.shift();
    return;
  }
}

// 跳上座位 / 跳下座位之前：落点有人就先等一会儿
export function jumpBlocked(crew, m, to, L, dt) {
  if (!blocker(crew, m, to)) return false;
  L.wait = (L.wait ?? 0) + dt;
  return L.wait < GIVE_UP;
}

// 从电梯出来：电梯口没人了才出来，一次出来一个
export function liftClear(crew, m, at) {
  return !others(crew, m).some((o) => flat(at, o.f.root.position) < GAP * 1.2 || (o.f.path?.[0] && flat(at, o.f.path[0]) < GAP));
}
