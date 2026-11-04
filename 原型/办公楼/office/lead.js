// 组长：什么时候坐在桌前、什么时候起来巡视和休息、有人来汇报时怎么碰面。
// 规则：
//   在安排任务（工作中）、等你、出错 → 坐在组长桌；人在外面就马上回桌（正在和人说话的话先说完）
//   闲下来（空闲、做完了）GET_UP 秒 → 起身巡视：沿过道绕长桌一圈，走过每个工位后面，有人坐着就停下看一会儿；
//     巡视完去休息区（沙发、扶手椅）找空位坐着；休息区坐满了找别的空位（吧台、茶水台…）；都有人就回桌
//   有人做完活来汇报：组长在桌前 → 来人走到组长桌前的汇报位，一起开心一下；
//     组长不在桌前 → 组长走到下一个路口（或在休息的地方）停下，来人走到他跟前，面对面开心一下，
//     说完组长接着做他的事，来人原路回工位
// 对外：leadDecide(crew, 组长, dt) 组长手上没事时每帧来问一次；askReport(crew, 来人) 有人要汇报
import * as THREE from 'three';
import { SPOTS, PATROL, lookSeat, approach, placeAt } from './routes.js';

const GET_UP = 8;      // 闲下来多久起身
const LOOK_T = 1.6;    // 巡视时在一个人身后看多久
const LOOK_SIDE = -0.55, LOOK_BACK = 0.6; // 看的时候站哪：离那个人横着偏多少、往身后退多少（肩膀斜后方，约 0.8 远）
const FACE_GAP = 0.95; // 面对面说话时两个人隔多远
const LANE = 0.3;      // 巡视时靠右走，偏出过道中线多远（和大家走路的规矩一样，迎面来的人能错开）
const BUSY = new Set(['working', 'waiting', 'error']);
const LOUNGE = ['sofaL', 'sofaR', 'armL', 'armR']; // 休息区的座位：组长休息先坐这里
const still = (m) => !m.leg && !m.legs.length;
const faceTo = (m, o) => { const a = m.f.root.position, b = o.f.root.position; m.f.baseYaw = Math.atan2(b.x - a.x, b.z - a.z); };
const V = (p, y = 0) => new THREE.Vector3(p[0], y, p[1]);

export function leadDecide(crew, m, dt) {
  const mt = crew.meeting, atDesk = !!m.place.lead, busy = BUSY.has(m.status);
  // 有人在汇报：正在说就等说完；还没开始的，组长来活了就先回桌，在桌前听
  if (mt?.state === 'on') return;
  if (mt && (atDesk || !busy)) { start(crew, mt); return; }
  if (busy) {
    m.idleFor = 0; m.patrol = null;
    if (!atDesk) { m.idleSpot = null; crew.go(m, { lead: true }); }
    return;
  }
  if (atDesk) {
    m.idleFor = (m.idleFor ?? 0) + dt;
    if (m.idleFor >= GET_UP) { m.idleFor = 0; m.patrol = { i: 0 }; crew.go(m, { node: PATROL[0] }); }
    return;
  }
  if (m.patrol) { patrolStep(crew, m); return; }
  if (m.place.spot) return; // 在休息
  const spot = crew.freeIdleSpot(m, LOUNGE) ?? crew.freeIdleSpot(m);
  if (spot) { m.idleSpot = spot; crew.go(m, { spot }); } else crew.go(m, { lead: true });
}

// 巡视：一次只走到下一个点，到了再看下一步（这样半路来活了、有人来汇报，最多走完这一小段就能停）
function patrolStep(crew, m) {
  const P = m.patrol, here = PATROL[P.i];
  if (m.place.node !== here) { walkRight(m, here); return; }
  P.i++;
  if (P.i >= PATROL.length) m.patrol = null;
  const seat = lookSeat(here);
  const who = seat !== undefined && crew.members.find((o) => o.place?.seat === seat && still(o));
  if (who) lookOver(m, who, here);
}

// 站到这个人肩膀斜后方看他的屏幕，看完退回过道。站在椅子左手那边（按镜头看），
// 右手那边是他自己上下椅子的路，不挡他
function lookOver(m, who, node) {
  const p = m.f.root.position, s = who.f.root.position, lane = { x: p.x, z: p.z };
  const at = [s.x + LOOK_SIDE, s.z - Math.sign(s.z - p.z) * LOOK_BACK];
  m.place = { moving: true };
  m.legs.push(
    { type: 'walk', from: lane, pts: [at] },
    { type: 'call', fn: () => faceTo(m, who) },
    { type: 'wait', time: LOOK_T },
    { type: 'walk', from: { x: at[0], z: at[1] }, pts: [[lane.x, lane.z]] },
    { type: 'call', fn: () => { m.place = { node }; } },
  );
}

// 沿过道走到下一个巡视点，靠右手边走（巡视路线绕长桌转一圈，右手边总是离桌子远的那一侧）
function walkRight(m, node) {
  const p = m.f.root.position, to = placeAt({ node });
  const dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz) || 1;
  m.place = { moving: true };
  m.legs.push(
    { type: 'walk', from: { x: p.x, z: p.z }, pts: [[to.x - (dz / l) * LANE, to.z + (dx / l) * LANE]] },
    { type: 'call', fn: () => { m.place = { node }; } },
  );
}

// 有人做完活要汇报：先登记，等组长停下来再叫他过去
export function askReport(crew, m) {
  if (!crew.lead) { m.reported = true; return; }
  crew.reportBusy = true;
  crew.meeting = { reporter: m, state: 'wait' };
}

// 碰上了：两个一起开心一下（来人跳一下、组长跳一下，过一会儿来人再跳一下），然后 then
function cheer(lead, r, then) {
  r.f.happyUntil = r.f.t + 2.2; r.f.hop({ height: 0.3 });
  lead.f.happyUntil = lead.f.t + 2.2; lead.f.hop({ height: 0.22 });
  r.legs.unshift({ type: 'wait', time: 0.7 }, { type: 'call', fn: () => r.f.hop({ height: 0.24 }) }, { type: 'wait', time: 1.2 }, { type: 'call', fn: then });
}

function finish(crew, r) {
  r.reported = true;
  crew.meeting = null;
  crew.reportBusy = false;
}

function start(crew, mt) {
  const lead = crew.lead, r = mt.reporter;
  // 等组长的这会儿，来人可能已经换了状态或要走了：这次汇报作废
  if (r.leaving || r.status !== 'done' || r.reported || r.place?.seat === undefined) { crew.meeting = null; crew.reportBusy = false; return; } // 不算汇报过
  mt.state = 'on';
  if (lead.place.lead) atDesk(crew, r); else faceToFace(crew, r);
}

// 组长在桌前：来人走到汇报位，两个一起开心一下，再回工位
function atDesk(crew, m) {
  const lead = crew.lead;
  crew.go(m, { spot: 'report' }, () => cheer(lead, m, () => finish(crew, m)));
}

// 组长不在桌前：来人走到组长跟前，面对面开心一下，原路回工位
function faceToFace(crew, r) {
  const lead = crew.lead;
  const seat = r.place.seat, home = placeAt(r.place);
  const pts = approach(r.place, lead.place, FACE_GAP, lead.f.root.position);
  const [first, ...rest] = pts;
  const legs = [{ type: 'jump', to: V(first), height: 0.28 }];
  if (rest.length) legs.push({ type: 'walk', from: { x: first[0], z: first[1] }, pts: rest });
  legs.push({ type: 'call', fn: () => {
    faceTo(r, lead); faceTo(lead, r);
    cheer(lead, r, () => {
      finish(crew, r);
      const s = lead.place.spot && SPOTS[lead.place.spot]; // 坐着休息的组长转回原来的朝向
      if (s) lead.f.baseYaw = s.at.ry;
    });
  } });
  const back = [...pts].reverse();
  if (back.length > 1) legs.push({ type: 'walk', from: { x: back[0][0], z: back[0][1] }, pts: back.slice(1) });
  legs.push({ type: 'jump', to: V([home.x, home.z], home.y), height: 0.4, face: home.ry });
  legs.push({ type: 'call', fn: () => { r.place = { seat }; } });
  r.place = { moving: true, from: r.place };
  r.legs = legs;
}
