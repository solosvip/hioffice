// 一层楼里的小人：谁坐哪、状态变了去哪、怎么走过去。
// 规则写明在这里：
//   在干活 / 等你 / 出错 → 待在自己工位（等你时整个转过来朝着镜头）
//   做完了 → 去找组长汇报：组长在桌前就去汇报位，不在就走到他跟前面对面（规则在 lead.js），再回工位
//   空闲   → 去休息区、站立圆桌或茶水台找个空位待着，来活了再回工位
//   排座   → 先坐面朝镜头那排，坐满才坐背对那排；前排空出来，后排的人挪过去补
//   走路   → 只沿过道走，互相避让（规则在 traffic.js）
//   来和走 → 坐电梯：走的人在门口排队进去，来的人一趟最多 4 个、一个一个出来（规则在 lift.js、lift-ride.js）
//   组长   → 忙的时候坐在桌前，闲了起来巡视、休息（规则在 lead.js）
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { Figure, PALETTE } from '../figure.js';
import { SEATS, LEAD_SEAT } from './layout.js';
import { SEAT_ORDER, SPOTS, route, placeAt } from './routes.js';
import { keepRight, advance, jumpBlocked } from './traffic.js';
import { leadDecide, askReport } from './lead.js';
import { setupLifts, rideUp, dropPending, leaveByLift, unqueue, forget, tickLifts } from './lift-ride.js';

const STEP = 0.4; // 走路时一跳多远
const NAME_FAR = 30; // 镜头比这更远就不显示名字
// 楼层里的小人比样品页小：身宽和椅子坐垫差不多（组长在这个基础上再大 16%）
export const FIG_SCALE = 0.66;
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const rand = (a, b) => a + Math.random() * (b - a);

// 把一串点加密成一跳一跳的小步
function steps(from, pts) {
  const out = [];
  let px = from.x, pz = from.z;
  for (const [x, z] of pts) {
    const n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / STEP));
    for (let k = 1; k <= n; k++) out.push(new THREE.Vector3(px + ((x - px) * k) / n, 0, pz + ((z - pz) * k) / n));
    px = x; pz = z;
  }
  return out;
}

function nameTag(name) {
  const el = document.createElement('div');
  el.className = 'name-tag';
  const span = document.createElement('span');
  span.textContent = name; // 名字是别人起的（真数据里是窗口名），当文字放进去
  el.appendChild(span);
  return el;
}

export class Crew {
  constructor(scene) {
    this.scene = scene;
    this.members = [];
    this.lead = null;
    this.reportBusy = false;
    this.meeting = null; // 正在进行的汇报：{ reporter, state: 'wait' 等组长停下 | 'on' 进行中 }
    this.lifts = setupLifts(this);
    this.showNames = true;
    this.keepSeats = false; // 真数据：有人走了别人不挪座位（快照变了只动变了的地方）
    this.onChange = null; // (kind, m)：'status' | 'join' | 'leave'，信息面板靠它同步
  }

  // 还在楼下没上来的、关着门的轿厢里的不算（不画、不能点）
  get figures() { return [this.lead, ...this.members].filter((m) => m && !m.inLift && m.f.root.visible).map((m) => m.f); }
  memberOf(fig) { return [this.lead, ...this.members].find((m) => m && m.f === fig); }
  byName(name) { return [this.lead, ...this.members].find((m) => m && m.name === name); }

  make(def, lead = false) {
    // gazeDepth：鼠标靠近时眼睛跟着慢慢转，不一偏就甩到最边上（拉近看时最明显；用户 11-06）
    const f = new Figure({ shape: def.shape, color: PALETTE[def.color].hex, lead, status: def.status ?? 'working', eyeStyle: 'pill', gazeDepth: 1.5 });
    // 办公室的主光从小人身后的窗户进来，朝镜头这面偏暗；给身体加一点自己颜色的亮度，颜色鲜一点（图鉴页不受影响）
    f.body.material.emissive.set(PALETTE[def.color].hex);
    f.body.material.emissiveIntensity = 0.1;
    f.root.scale.multiplyScalar(FIG_SCALE);
    const tag = new CSS2DObject(nameTag(def.name));
    // 状态牌、名字牌的底边贴着头顶摆，往上的空隙按像素算（写在 office.css），缩小镜头时不会压到脑袋上
    f.badge.center.set(0.5, 1);
    f.badge.position.set(0, f.shape.top, 0);
    tag.center.set(0.5, 1);
    tag.position.set(0, f.shape.top, 0);
    tag.element.hidden = !this.showNames;
    f.hopper.add(tag);
    this.scene.add(f.root);
    return { f, def, tag, name: def.name, status: def.status ?? 'working', place: null, legs: [], leg: null, reported: true };
  }

  // 组长：直接坐在组长桌（默认），或者先坐电梯上来再走过去
  setLead(def, { fromLift = false } = {}) {
    const m = this.make(def, true);
    this.lead = m;
    if (fromLift) rideUp(this, m);
    else {
      m.place = { lead: true };
      this.sit(m, LEAD_SEAT);
    }
    return m;
  }

  // 组长下班：和组员一样走到电梯下楼，桌子空出来
  dismissLead() {
    const m = this.lead;
    if (!m) return;
    this.lead = null;
    m.leaving = true;
    m.seat = null;
    this.members.push(m);
  }

  // 马上拿掉一个人（不坐电梯），连同它头顶的网页元素和自己的显卡内存
  drop(m) {
    this.scene.remove(m.f.root);
    m.f.root.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
    m.f.body.material.dispose();
    m.f.shadow.geometry.dispose();
    m.f.shadow.material.dispose();
  }

  // 只拿掉某一个（换座位、换组长时用）
  take(m) {
    if (this.lead === m) this.lead = null;
    this.members = this.members.filter((o) => o !== m);
    forget(this, m);
    this.drop(m);
  }

  // 整层换人：所有人马上拿掉，电梯回到初始状态
  clear() {
    for (const m of [this.lead, ...this.members]) if (m) this.drop(m);
    this.lead = null;
    this.members = [];
    this.meeting = null;
    this.reportBusy = false;
    this.lifts = setupLifts(this);
  }

  // 新来一个：一开始就坐好（first）或从电梯出来走过去
  add(def, { fromLift = false } = {}) {
    const m = this.make(def);
    this.members.push(m);
    const seat = this.freeSeat(m);
    m.seat = seat;
    if (seat === undefined) { this.scene.remove(m.f.root); this.members.pop(); return null; }
    if (fromLift) rideUp(this, m);
    else {
      m.place = { seat };
      this.sit(m, SEATS[seat]);
    }
    m.reported = m.status !== 'done';
    this.onChange?.('join', m);
    return m;
  }

  // 闲着的直接摆到休息区的空位上（换层、第一次打开时用）；没空位就留在工位
  settle(m) {
    const spot = m.status === 'idle' && this.freeIdleSpot(m);
    if (!spot) return;
    m.idleSpot = spot;
    m.place = { spot };
    this.sit(m, SPOTS[spot].at);
  }

  // 走一个：回电梯口，然后消失
  remove(m) {
    if (!m) return;
    // 正在走的这一趟走完再离开
    m.leaving = true;
    m.seat = null;
    this.rebalance();
  }

  // 正往电梯走的人被叫回来：转身回工位（已经进了轿厢的叫不回来，返回 false）
  recall(m) {
    if (!unqueue(this, m)) return false;
    m.leaving = false;
    m.seat = this.freeSeat(m);
    return true;
  }

  // 按排座顺序找第一个没人占的工位
  freeSeat(except) {
    const used = new Set(this.members.filter((o) => o !== except && !o.leaving && o.seat != null).map((o) => o.seat));
    return SEAT_ORDER.find((i) => !used.has(i));
  }

  // 排在前面的位子空出来、后面还有人时，最后面那个人挪过来补上
  rebalance() {
    if (this.keepSeats) return;
    const active = this.members.filter((m) => !m.leaving);
    const rank = (s) => SEAT_ORDER.indexOf(s);
    for (;;) {
      const used = new Set(active.map((m) => m.seat));
      const free = SEAT_ORDER.find((s) => !used.has(s));
      if (free === undefined) break;
      const last = active.filter((m) => rank(m.seat) > rank(free)).sort((a, b) => rank(b.seat) - rank(a.seat))[0];
      if (!last) break;
      last.seat = free;
    }
  }

  setStatus(m, status) {
    if (m.status === status) return;
    m.status = status;
    m.f.setStatus(status);
    this.onChange?.('status', m);
    if (status === 'done') m.reported = false;
    if (m.place?.seat !== undefined && status !== 'waiting') m.f.baseYaw = SEATS[m.place.seat].ry;
    if (m.place?.lead && status !== 'waiting') m.f.baseYaw = LEAD_SEAT.ry;
  }

  setShowNames(v) {
    this.showNames = v;
    for (const m of [this.lead, ...this.members]) if (m) m.tag.element.hidden = !v;
  }

  // —— 坐下 / 起身 / 走 的基本动作 ——
  sit(m, at) {
    m.f.placeAt(at.x, at.z, at.ry);
    m.f.root.position.y = at.y;
  }
  // 安排一趟：从现在的位置去 to（地点的写法见 routes.js）
  go(m, to, then) {
    const from = m.place;
    const pts = route(from, to);
    const legs = [];
    const pos = m.f.root.position;
    let cur = [pos.x, pos.z];
    if (placeAt(from).y > 0.1) {
      // 坐着：先从座位上跳下来，落到第一个过道点
      cur = pts.shift();
      legs.push({ type: 'jump', to: new THREE.Vector3(cur[0], 0, cur[1]), height: 0.28 });
    }
    // 站着：直接走（脚下就是第一个点的话跳过它）
    while (pts.length && Math.hypot(pts[0][0] - cur[0], pts[0][1] - cur[1]) < 0.05) pts.shift();
    if (pts.length) legs.push({ type: 'walk', from: { x: cur[0], z: cur[1] }, pts });
    const at = placeAt(to);
    const end = pts.length ? pts[pts.length - 1] : cur;
    // 最后一跳坐上去（或跳到站的地方）；终点就在路上的话不用跳
    if (at.y > 0.1 || Math.hypot(at.x - end[0], at.z - end[1]) > 0.05) {
      legs.push({ type: 'jump', to: new THREE.Vector3(at.x, at.y, at.z), height: at.y > 0.1 ? 0.4 : 0.16, face: at.ry, back: !!SPOTS[to.spot]?.backIn });
    }
    legs.push({ type: 'call', fn: () => { m.place = to; then && then(); } });
    m.place = { moving: true, from };
    m.legs = legs;
  }

  // —— 每帧：先推进正在走的那一步，空下来再按状态决定下一步 ——
  update(dt, camera) {
    for (const m of this.members) this.tick(m, dt, camera);
    if (this.lead) this.tick(this.lead, dt, camera);
    tickLifts(this, dt);
    // 镜头拉远看全楼时名字会叠成一团，这时只留头顶的状态牌（名字在信息面板里）
    for (const m of [this.lead, ...this.members]) {
      if (!m) continue;
      const far = camera.position.distanceTo(m.f.root.position) > NAME_FAR;
      const hide = !this.showNames || far;
      if (m.tag.element.hidden !== hide) m.tag.element.hidden = hide;
    }
    if (this.lead) this.faceCamera(this.lead, camera);
    // 走完离开的从场景里拿掉
    const gone = this.members.filter((o) => o.gone);
    this.members = this.members.filter((o) => !o.gone);
    for (const m of gone) {
      this.drop(m);
      this.onChange?.('leave', m);
    }
    if (this.demo) this.runDemo(dt);
  }

  tick(m, dt, camera) {
    const f = m.f;
    // 还在楼下等电梯：被叫走就不来了
    if (m.inLift) { if (m.leaving) dropPending(this, m); return; }
    // 鼠标停在它的气泡上：这一跳落地后原地站住，不起新的一跳、不开始新动作
    if (m.hold) return;
    if (!m.leg && m.legs.length) m.leg = m.legs.shift();
    const L = m.leg;
    if (L) {
      if (L.type === 'walk') {
        // 一跳一跳地喂给小人，每跳之前先看路通不通
        L.queue ??= steps(L.from, keepRight(L.from, L.pts));
        if (!f.path && !f.jump) {
          if (!L.queue.length) m.leg = null;
          else advance(this, m, L, dt);
        }
      } else if (L.type === 'jump') {
        if (!L.started) {
          const p = f.root.position;
          // 沙发、扶手椅：先转成坐下后的朝向，背对着座位往后跳；其余朝着落点跳
          if (L.back) f.baseYaw = L.face;
          else if (Math.hypot(L.to.x - p.x, L.to.z - p.z) > 0.05) f.baseYaw = Math.atan2(L.to.x - p.x, L.to.z - p.z);
          // 鼠标在旁边时它会偏头看，所以按“它想朝的方向”判断转好没有
          if (!f.jump && Math.abs(angleTo(f.yaw, f.baseYaw + f.turn)) < 0.3 && (L.free || !jumpBlocked(this, m, L.to, L, dt))) {
            L.started = f.hop({ height: L.height, to: L.to, onLand: () => { L.landed = true; } });
          }
        } else if (L.landed) {
          if (L.face !== undefined) f.baseYaw = L.face;
          m.leg = null;
        }
      } else if (L.type === 'wait') {
        L.t = (L.t ?? L.time) - dt;
        if (L.t <= 0) m.leg = null;
      } else if (L.type === 'call') { L.fn(); m.leg = null; }
      return;
    }
    if (m.legs.length) return;
    this.decide(m, dt);
    this.faceCamera(m, camera);
  }

  // 空闲时按状态决定去哪
  decide(m, dt) {
    if (m.riding) return; // 在轿厢里
    if (m === this.lead) { leadDecide(this, m, dt); return; }
    const p = m.place;
    if (m.leaving) { leaveByLift(this, m); return; }
    if (m.holdOut) return; // 刚从队里叫回来，等后面的人先走
    const atSeat = p.seat !== undefined && p.seat === m.seat;
    if (m.status === 'idle') {
      if (p.spot && SPOTS[p.spot].kind === 'idle') return;
      const spot = this.freeIdleSpot(m);
      if (spot) { m.idleSpot = spot; this.go(m, { spot }); }
      return;
    }
    if (m.status === 'done' && !m.reported) {
      if (!atSeat && p.spot !== 'report') { this.go(m, { seat: m.seat }); return; }
      if (!this.reportBusy) askReport(this, m);
      return;
    }
    if (!atSeat) { m.idleSpot = null; this.go(m, { seat: m.seat }); }
  }

  // 等你：坐在工位上整个转过来朝着镜头；其余时候朝自己的桌子
  faceCamera(m, camera) {
    const p = m.place;
    if (m.status !== 'waiting' || !p || (p.seat === undefined && !p.lead) || m.legs.length || m.leg) return;
    const r = m.f.root.position;
    m.f.baseYaw = Math.atan2(camera.position.x - r.x, camera.position.z - r.z);
  }

  // 找一个没人的空闲去处（among：只在这几个里找）
  freeIdleSpot(m, among = Object.keys(SPOTS)) {
    const taken = new Set([this.lead, ...this.members].filter((o) => o && o !== m).map((o) => o.idleSpot ?? o.place?.spot));
    const free = among.filter((k) => SPOTS[k].kind === 'idle' && !taken.has(k));
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  // —— 自动演示：隔一会儿随机给一个小人换状态 ——
  runDemo(dt) {
    this.demoLead(dt);
    this.demoT = (this.demoT ?? 2) - dt;
    if (this.demoT > 0) return;
    this.demoT = rand(3.5, 7);
    const calm = this.members.filter((m) => !m.leaving && !m.asking && !m.riding && !m.inLift && !m.leg && !m.legs.length); // 正在问你的人不随机换状态
    if (!calm.length) return;
    const m = calm[Math.floor(Math.random() * calm.length)];
    const next = { working: ['waiting', 'done', 'done', 'idle', 'error'], waiting: ['working'], done: ['working', 'idle'], idle: ['working'], error: ['working'] }[m.status];
    this.setStatus(m, next[Math.floor(Math.random() * next.length)]);
  }

  // 组长也换换状态：忙一会儿（等你 / 安排任务），闲下来一阵子（够他巡视一圈再歇会儿）
  demoLead(dt) {
    const L = this.lead;
    if (!L || (this.leadT = (this.leadT ?? 10) - dt) > 0) return;
    const next = { waiting: ['working'], working: ['idle', 'idle', 'waiting'], idle: ['working'], done: ['working'], error: ['working'] }[L.status];
    this.setStatus(L, next[Math.floor(Math.random() * next.length)]);
    this.leadT = L.status === 'idle' ? rand(45, 70) : rand(8, 14);
  }
}
