// 小人坐电梯。电梯自己什么时候开门、关门、走、回来，规则在 lift.js；这里管人怎么进出：
//   离开的人：走到下楼那部电梯门口排队（第一个站门口，后面的往标识墙方向排）；门开着又没满，门口那个就走进去站好，
//            后面的人往前挪一个位置；门关上，里面的人就走了
//   新来的人：坐上来那部电梯到这层（一趟最多 4 个），门开了，靠门的先出来，门口空了下一个再出来，出来后去自己的工位；
//            轿厢里的人没出完，门不关（门口被人挡着就等，不把人带下去）
//   轿厢是玻璃的：里面的人跟着轿厢上下、隔着玻璃看得见；走的人等轿厢往下走出视野才算走了，来的人在轿厢升上来时就站在里面
// 对外：setupLifts(crew) → { down, up }；rideUp(crew, m) 新来的人上电梯；leaveByLift(crew, m) 离开的人去排队；
//      unqueue(crew, m) 被叫回来的人出队；forget(crew, m) 马上拿掉的人从两部电梯里除名；tickLifts(crew, dt) 每帧推进
//   被叫回来的几个人从队尾开始一个一个离开，隔 OUT_GAP 秒走一个，免得一起挤向过道
import * as THREE from 'three';
import { X0, FLOOR, ZONES } from './layout.js';
import { SPOTS, QUEUE, fixed } from './routes.js';
import { Lift, CAP, NEAR, carFade } from './lift.js';
import { fadeFigure } from './fade.js';
import { liftClear } from './traffic.js';

const SILL = X0 - FLOOR.core / 2;  // 门洞正中（墙厚的一半）
const INSIDE = Math.PI / 2;        // 站在轿厢里，面朝门
// 轿厢里站人的四个位置：先站里面两个、再站靠门两个；出来时靠门的先出
const slots = (zc) => [[X0 - 1.55, zc - 0.42], [X0 - 1.55, zc + 0.42], [X0 - 0.85, zc - 0.42], [X0 - 0.85, zc + 0.42]];
const queueSpot = (k) => (k === 0 ? 'lift' : 'liftQ' + k);
const still = (m) => !m.leg && !m.legs.length;
const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const OUT_GAP = 0.8; // 被叫回来的人隔多久走一个
// 站第几个位置：挑没人的（里面有人被拿掉过，按人数往后排会站到别人身上）
const freeSlot = (L) => [0, 1, 2, 3].find((k) => !L.riders.some((o) => o.slot === k));

export function setupLifts(crew) {
  const down = Object.assign(new Lift(), { zc: ZONES.lifts[0], queue: [], boarding: null, out: [], outGap: 0, seq: 0 });
  const up = Object.assign(new Lift(), { zc: ZONES.lifts[1], pending: [], exiting: null });
  // 下楼那部关上门：里面有人就走一趟；轿厢往下走出视野，里面的人就走了
  down.onClosed = (L) => L.riders.length > 0;
  down.onLeft = (L) => {
    for (const m of L.riders) { fadeFigure(m.f, 1); m.gone = true; }
    L.riders = [];
  };
  // 上来那部关上门：楼下还有人等着上来，就下去接；接上的人从楼下开始往上升时就站在轿厢里
  up.onClosed = (L) => L.pending.length > 0;
  up.onRise = (L) => load(crew, L);
  return { down, up };
}

// 新来的人：先在楼下等电梯（不画），电梯到了站进轿厢
export function rideUp(crew, m) {
  const L = crew.lifts.up;
  m.inLift = true;
  crew.scene.remove(m.f.root);
  L.pending.push(m);
}

// 还在楼下没上来就被叫走了：直接不来了
export function dropPending(crew, m) {
  const P = crew.lifts.up.pending, i = P.indexOf(m);
  if (i >= 0) P.splice(i, 1);
  m.gone = true;
}

// 马上拿掉某个人时（换座位、换组长），两部电梯也得忘掉他：不然门口一直算有人在进出，门关不上，
// 后来的人永远出不来、要走的人永远走不掉；还在楼下等着的，电梯到了还会把他放回场里
export function forget(crew, m) {
  const { down, up } = crew.lifts;
  for (const list of [up.pending, up.riders, down.queue, down.out, down.riders]) {
    const i = list.indexOf(m);
    if (i >= 0) list.splice(i, 1);
  }
  if (up.exiting === m) up.exiting = null;
  if (down.boarding === m) down.boarding = null;
}

function load(crew, L) {
  const S = slots(L.zc);
  // 只接装得下的，剩下的等下一趟
  for (const m of L.pending.splice(0, CAP - L.riders.length)) {
    m.slot = freeSlot(L);
    const [x, z] = S[m.slot];
    m.inLift = false; m.riding = L; m.place = { riding: true };
    m.f.placeAt(x, z, INSIDE);
    m.f.root.position.y = L.y;
    crew.scene.add(m.f.root);
    L.riders.push(m);
  }
}

// 离开的人（手上没事时每帧来问一次）：没排队就排到队尾；前面的人进电梯了就往前挪
export function leaveByLift(crew, m) {
  if (m.riding) return; // 已经在轿厢里，等关门
  const L = crew.lifts.down;
  if (m.holdOut) { L.out.splice(L.out.indexOf(m), 1); m.holdOut = false; } // 叫回来还没走又要离开
  const k = L.queue.indexOf(m);
  if (k < 0) {
    m.qseq = ++L.seq; // 第几个排进来的：叫回来时后排进来的先走
    const at = Math.min(L.queue.push(m) - 1, QUEUE.length - 1);
    crew.go(m, { spot: queueSpot(at) }, () => { if (m.leaving) m.qpos = at; });
    return;
  }
  const want = Math.min(k, QUEUE.length - 1);
  if (m.qpos === undefined || m.qpos <= want) return;
  const pts = [];
  for (let j = m.qpos - 1; j >= want; j--) pts.push([QUEUE[j].x, QUEUE[j].z]);
  const p = m.f.root.position;
  m.place = { moving: true };
  m.legs = [
    { type: 'walk', from: { x: p.x, z: p.z }, pts: fixed(pts) },
    { type: 'call', fn: () => { m.qpos = want; m.place = { spot: queueSpot(want) }; m.f.baseYaw = SPOTS[queueSpot(want)].at.ry; } },
  ];
}

// 被叫回来：从队里出来（已经进了轿厢的叫不回来，返回 false）
export function unqueue(crew, m) {
  if (m.riding || crew.lifts.down.boarding === m) return false;
  const L = crew.lifts.down, i = L.queue.indexOf(m);
  if (i >= 0) { L.queue.splice(i, 1); L.out.push(m); m.holdOut = true; }
  m.qpos = undefined;
  return true;
}

function board(L, m) {
  L.queue.shift();
  L.boarding = m;
  m.slot = freeSlot(L);
  const [sx, sz] = slots(L.zc)[m.slot];
  const p = m.f.root.position;
  m.place = { moving: true };
  m.qpos = undefined;
  m.legs = [
    { type: 'walk', free: true, from: { x: p.x, z: p.z }, pts: fixed([[X0 + 0.15, L.zc], [SILL, L.zc], [sx, sz]]) },
    { type: 'call', fn: () => { m.f.baseYaw = INSIDE; L.riders.push(m); L.boarding = null; m.riding = L; m.place = { riding: true }; } },
  ];
}

function exit(L, m) {
  L.exiting = m;
  const p = m.f.root.position, D = SPOTS.liftOut.at;
  m.legs = [
    { type: 'walk', free: true, from: { x: p.x, z: p.z }, pts: fixed([[X0 - 0.6, L.zc], [SILL, L.zc], [D.x, D.z]]) },
    { type: 'call', fn: () => {
      L.riders.splice(L.riders.indexOf(m), 1);
      L.exiting = null; m.riding = null;
      m.place = { spot: 'liftOut' };
    } },
  ];
}

export function tickLifts(crew, dt) {
  const { down, up } = crew.lifts;
  // 下楼：排在最前、已经站到门口的人，门开着又没满就进去
  const head = down.queue[0];
  if (down.state === 'open' && !down.boarding && head?.qpos === 0 && still(head) && down.riders.length < CAP) board(down, head);
  // 附近：已经在排队的，或离门口不到 NEAR 正往这边走的
  const near = down.queue.some((m) => m.qpos !== undefined || flat(m.f.root.position, SPOTS.lift.at) < NEAR);
  down.update(dt, { want: near, busy: !!down.boarding });
  // 被叫回来的人：最后排进来的（队尾）先走，隔一会儿再走下一个
  down.outGap = Math.max(0, down.outGap - dt);
  if (!down.outGap && down.out.length) {
    const far = down.out.reduce((b, m) => (m.qseq > b.qseq ? m : b));
    down.out.splice(down.out.indexOf(far), 1);
    far.holdOut = false;
    down.outGap = OUT_GAP;
  }

  // 上来：门开着，靠门的先出；门口空了下一个再出
  const last = up.riders[up.riders.length - 1];
  if (up.state === 'open' && !up.exiting && last && liftClear(crew, last, SPOTS.liftOut.at)) exit(up, last);
  // 轿厢里还有人就算「正在进出」：电梯自己的规矩是满了马上关（下行那部照旧），上来的这部不能关着人走
  up.update(dt, { want: up.riders.length > 0, busy: up.riders.length > 0 });
  if (up.state === 'idle' && !up.riders.length && up.pending.length) up.call(1.2);

  // 轿厢里的人跟着轿厢上下；轿厢走到楼下淡出去时人也一起淡
  for (const L of [down, up]) {
    const y = L.y, k = carFade(y);
    for (const m of L.riders) { m.f.root.position.y = y; m.f.root.visible = k > 0.01; fadeFigure(m.f, k); }
  }
  // 头顶的状态牌和名字是网页元素，会透过墙显示：人走进门洞以里就收起来
  for (const m of [crew.lead, ...crew.members]) {
    if (!m) continue;
    const inside = m.f.root.position.x < X0 - 0.15;
    if (m.tag.visible === inside) m.f.badge.visible = m.tag.visible = !inside;
  }
}
