// 一层楼里的小人：谁坐哪、状态变了去哪、怎么走过去。
// 规则写明在这里：
//   在干活 / 等你 / 出错 → 待在自己工位（等你时整个转过来朝着镜头）
//   做完了 → 去组长桌前的汇报位，和组长一起开心一下，再回工位
//   空闲   → 去休息区、站立圆桌或茶水台找个空位待着，来活了再回工位
//   排座   → 先坐面朝镜头那排，坐满才坐背对那排；前排空出来，后排的人挪过去补
//   走路   → 只沿过道走，互相避让（规则在 traffic.js）；从电梯出来一次一个
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { Figure, PALETTE } from '../figure.js';
import { SEATS, LEAD_SEAT } from './layout.js';
import { SEAT_ORDER, SPOTS, route, placeAt } from './routes.js';
import { keepRight, advance, jumpBlocked, liftClear } from './traffic.js';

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
  el.innerHTML = `<span>${name}</span>`;
  return el;
}

export class Crew {
  constructor(scene) {
    this.scene = scene;
    this.members = [];
    this.lead = null;
    this.reportBusy = false;
    this.showNames = true;
    this.onChange = null; // (kind, m)：'status' | 'join' | 'leave'，信息面板靠它同步
  }

  // 还在电梯里没出来的不算（不画、不能点）
  get figures() { return [this.lead, ...this.members].filter((m) => m && !m.inLift).map((m) => m.f); }
  memberOf(fig) { return [this.lead, ...this.members].find((m) => m && m.f === fig); }
  byName(name) { return [this.lead, ...this.members].find((m) => m && m.name === name); }

  make(def, lead = false) {
    const f = new Figure({ shape: def.shape, color: PALETTE[def.color].hex, lead, status: def.status ?? 'working', eyeStyle: 'pill' });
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

  setLead(def) {
    const m = this.make(def, true);
    m.place = { lead: true };
    this.sit(m, LEAD_SEAT);
    this.lead = m;
  }

  // 新来一个：一开始就坐好（first）或从电梯出来走过去
  add(def, { fromLift = false } = {}) {
    const m = this.make(def);
    this.members.push(m);
    const seat = this.freeSeat(m);
    m.seat = seat;
    if (seat === undefined) { this.scene.remove(m.f.root); this.members.pop(); return null; }
    if (fromLift) {
      m.place = { spot: 'liftOut' };
      const a = SPOTS.liftOut.at;
      m.f.placeAt(a.x, a.z, a.ry);
      // 先待在电梯里，电梯口空了再出来
      m.inLift = true;
      this.scene.remove(m.f.root);
    } else {
      m.place = { seat };
      this.sit(m, SEATS[seat]);
    }
    m.reported = m.status !== 'done';
    this.onChange?.('join', m);
    return m;
  }

  // 走一个：回电梯口，然后消失
  remove(m) {
    if (!m) return;
    // 正在走的这一趟走完再离开
    m.leaving = true;
    m.seat = null;
    this.rebalance();
  }

  // 正往电梯走的人被叫回来：转身回工位
  recall(m) {
    m.leaving = false;
    m.seat = this.freeSeat(m);
  }

  // 按排座顺序找第一个没人占的工位
  freeSeat(except) {
    const used = new Set(this.members.filter((o) => o !== except && !o.leaving && o.seat != null).map((o) => o.seat));
    return SEAT_ORDER.find((i) => !used.has(i));
  }

  // 排在前面的位子空出来、后面还有人时，最后面那个人挪过来补上
  rebalance() {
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
  // 安排一趟：从现在的位置去 to（{seat} 或 {spot}）
  go(m, to, then) {
    const from = m.place;
    const pts = route(from, to);
    const legs = [];
    const fromAt = placeAt(from);
    // 先从座位上跳下来，落到第一个过道点
    const first = pts.shift();
    legs.push({ type: 'jump', to: new THREE.Vector3(first[0], 0, first[1]), height: fromAt.y > 0.1 ? 0.28 : 0.16 });
    if (pts.length) legs.push({ type: 'walk', from: { x: first[0], z: first[1] }, pts });
    const at = placeAt(to);
    legs.push({ type: 'jump', to: new THREE.Vector3(at.x, at.y, at.z), height: at.y > 0.1 ? 0.4 : 0.16, face: at.ry, back: !!SPOTS[to.spot]?.backIn });
    legs.push({ type: 'call', fn: () => { m.place = to; then && then(); } });
    m.place = { moving: true, from };
    m.legs = legs;
  }

  // —— 每帧：先推进正在走的那一步，空下来再按状态决定下一步 ——
  update(dt, camera) {
    for (const m of this.members) this.tick(m, dt, camera);
    // 镜头拉远看全楼时名字会叠成一团，这时只留头顶的状态牌（名字在信息面板里）
    for (const m of [this.lead, ...this.members]) {
      if (!m) continue;
      const far = camera.position.distanceTo(m.f.root.position) > NAME_FAR;
      const hide = !this.showNames || far;
      if (m.tag.element.hidden !== hide) m.tag.element.hidden = hide;
    }
    if (this.lead) this.faceCamera(this.lead, camera);
    // 走完离开的从场景里拿掉
    for (const m of this.members.filter((o) => o.gone)) {
      this.onChange?.('leave', m);
      this.scene.remove(m.f.root);
      m.f.root.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
    }
    this.members = this.members.filter((o) => !o.gone);
    if (this.demo) this.runDemo(dt);
  }

  tick(m, dt, camera) {
    const f = m.f;
    if (m.inLift) {
      if (m.leaving) { m.gone = true; return; }
      if (!liftClear(this, m, SPOTS.liftOut.at)) return;
      m.inLift = false;
      this.scene.add(f.root);
      f.hop({ height: 0.2 });
      return;
    }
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
          if (!f.jump && Math.abs(angleTo(f.yaw, f.baseYaw + f.turn)) < 0.3 && !jumpBlocked(this, m, L.to, L, dt)) {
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
    this.decide(m);
    this.faceCamera(m, camera);
  }

  // 空闲时按状态决定去哪
  decide(m) {
    const p = m.place;
    if (m.leaving) {
      if (p.spot === 'lift') { m.gone = true; return; }
      this.go(m, { spot: 'lift' });
      return;
    }
    const atSeat = p.seat !== undefined && p.seat === m.seat;
    if (m.status === 'idle') {
      if (p.spot && SPOTS[p.spot].kind === 'idle') return;
      const spot = this.freeIdleSpot(m);
      if (spot) { m.idleSpot = spot; this.go(m, { spot }); }
      return;
    }
    if (m.status === 'done' && !m.reported) {
      if (!atSeat && p.spot !== 'report') { this.go(m, { seat: m.seat }); return; }
      if (this.reportBusy) return;
      this.reportBusy = true;
      this.reporter = m;
      this.go(m, { spot: 'report' }, () => {
        // 到了：两个一起开心一下，再回工位
        m.f.happyUntil = m.f.t + 2.2;
        m.f.hop({ height: 0.3 });
        if (this.lead) { this.lead.f.happyUntil = this.lead.f.t + 2.2; this.lead.f.hop({ height: 0.22 }); }
        m.legs.push({ type: 'wait', time: 0.7 });
        m.legs.push({ type: 'call', fn: () => m.f.hop({ height: 0.24 }) });
        m.legs.push({ type: 'wait', time: 1.2 });
        m.legs.push({ type: 'call', fn: () => { m.reported = true; this.reportBusy = false; } });
      });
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

  freeIdleSpot(m) {
    const taken = new Set(this.members.filter((o) => o !== m).map((o) => o.idleSpot ?? o.place?.spot));
    const free = Object.keys(SPOTS).filter((k) => SPOTS[k].kind === 'idle' && !taken.has(k));
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  // —— 自动演示：隔一会儿随机给一个小人换状态 ——
  runDemo(dt) {
    this.demoT = (this.demoT ?? 2) - dt;
    if (this.demoT > 0) return;
    this.demoT = rand(3.5, 7);
    const calm = this.members.filter((m) => !m.leaving && !m.asking && !m.leg && !m.legs.length); // 正在问你的人不随机换状态
    if (!calm.length) return;
    const m = calm[Math.floor(Math.random() * calm.length)];
    const next = { working: ['waiting', 'done', 'done', 'idle', 'error'], waiting: ['working'], done: ['working', 'idle'], idle: ['working'], error: ['working'] }[m.status];
    this.setStatus(m, next[Math.floor(Math.random() * next.length)]);
  }
}
