// 一部电梯：门开多大、里面有谁、什么时候关门走、什么时候回来。只管电梯自己，小人怎么进出由 lift-ride.js 安排。
// 规则：
//   停在这层、有人要进出 → 开门
//   门开着：有人正在进出，或附近还有人往电梯走（且没满）→ 不关门等着；附近没人了再等 HOLD 秒关门；满了马上关
//   关门后里面有人（或楼下还有人等着上来）→ 电梯走，TRIP 秒后回到这层；关门中再来的人等下一趟
// 轿厢看得见（玻璃外挂电梯）：走的时候先用 MOVE 秒往下走出视野（onLeft），回来前 MOVE 秒从下面升上来（onRise），
//   停稳了才开门。y 是轿厢离这层地面多高（0 停在这层，往下是负的），carFade(y) 是它走到楼下时淡出去的程度
export const CAP = 4;      // 一次最多装几个人
export const NEAR = 2.0;   // 「附近」：离电梯门口这么近（约 3 个小人身长）
export const HOLD = 2;     // 附近没人了再等几秒关门
export const TRIP = 4;     // 电梯走了以后多久回来
export const DOOR_T = 0.9; // 开门、关门各用几秒
export const MOVE = 1.6;   // 轿厢在这层和看不见的楼下之间走一趟用几秒
export const DROP = 3.0;   // 走多远就看不见了（往下）
const FADE_FROM = 0.4;     // 往下走过这么远开始淡出

// 轿厢淡出的程度：1 看得清 ~ 0 看不见
export const carFade = (y) => Math.min(1, Math.max(0, (y + DROP) / (DROP - FADE_FROM)));
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export class Lift {
  constructor() {
    this.state = 'idle'; // idle 停在这层关着门 | opening | open | closing | away 不在这层
    this.open = 0;       // 门开了多少：0 关着 ~ 1 开到底
    this.riders = [];
    this.t = 0;
    this.trip = TRIP;
    this.onClosed = null; // 门关上时问一句：要不要走（返回 true 就走）
    this.onArrive = null; // 回到这层时
    this.onLeft = null;   // 往下走出视野时
    this.onRise = null;   // 从楼下开始往上升时
  }
  get full() { return this.riders.length >= CAP; }
  // 轿厢离这层地面多高：不在这层时，刚走那 MOVE 秒往下走，回来前那 MOVE 秒往上升，中间在看不见的楼下
  get y() {
    if (this.state !== 'away') return 0;
    const k = Math.min(1, this.t / MOVE, (this.trip - this.t) / MOVE);
    return -DROP * ease(Math.max(0, k));
  }

  // want：有人要进或出；busy：有人正在门口进出（这时不能关门）
  update(dt, { want = false, busy = false } = {}) {
    switch (this.state) {
      case 'idle':
        if (want) this.state = 'opening';
        break;
      case 'opening':
        this.open = Math.min(1, this.open + dt / DOOR_T);
        if (this.open >= 1) { this.state = 'open'; this.t = 0; }
        break;
      case 'open':
        if (busy || (want && !this.full)) { this.t = 0; break; }
        this.t += dt;
        if (this.full || this.t >= HOLD) this.state = 'closing';
        break;
      case 'closing':
        this.open = Math.max(0, this.open - dt / DOOR_T);
        if (this.open <= 0) {
          const leave = this.onClosed?.(this);
          this.state = leave ? 'away' : 'idle';
          this.t = 0; this.trip = TRIP;
        }
        break;
      case 'away': {
        const was = this.t;
        this.t += dt;
        if (was < MOVE && this.t >= MOVE) this.onLeft?.(this);
        const rise = this.trip - MOVE;
        if (was < rise && this.t >= rise) this.onRise?.(this);
        if (this.t >= this.trip) { this.state = 'idle'; this.onArrive?.(this); }
        break;
      }
    }
  }

  // 从别的楼层叫上来：停在这层关着门时，delay 秒后到（轿厢得先下去再上来，最快 2×MOVE 秒）
  call(delay) {
    if (this.state !== 'idle') return;
    this.state = 'away'; this.t = 0; this.trip = Math.max(delay, 2 * MOVE);
  }
}
