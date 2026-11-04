// 看板快照：信息面板只读这一份数据，不直接碰 3D 场景。
// 原型里由示例数据 + 本层小人的状态变化维护；以后换成汇总程序给的快照，形状不变：
//   floors   [{ id, label, name, accent, members: [...], plan }]   accent：这层的主题色（可以不给）
//     members [{ name, tool, status, since, doing, lead, ask, queue }]
//            ask：它在问你什么 { page: 「查看」页地址（还没做好为空）, raw: 它在终端里的原话, item: 属于总计划第几项, permit: 是不是只有你能点的确认 }
//            queue：原型用，回答完之后它接着要问的
//     plan   这一组的总计划（组长维护）{ title, items: [{ title, status: done|doing|todo, who: [名字], decisions: [{ at, text }] }] }
//   finished [{ name, floor, what, at }]       最近做完一轮的
//   activity [{ at, name, floor, text, status }] 状态变化流水，新的在前
//   locks    [{ res, holder, until, note, queue }] 占用白板
import { STATUS_NAME } from '../badge.js';

const MAX_LOG = 40;
const MAX_DONE = 12;

export class Board {
  constructor({ floors, finished = [], activity = [], locks = [], current }) {
    Object.assign(this, { floors, finished, activity, locks, current });
    this.subs = new Set();
    this.changes = new Set(); // 有人状态变了：(floorId, member) → 用来弹「需要你」提醒
  }

  onStatus(fn) { this.changes.add(fn); }
  subscribe(fn) { this.subs.add(fn); fn(this); return () => this.subs.delete(fn); }
  emit() { for (const fn of this.subs) fn(this); }

  floor(id) { return this.floors.find((f) => f.id === id); }
  member(floorId, name) { return this.floor(floorId)?.members.find((m) => m.name === name); }

  // 有人状态变了：更新这个人，记一条流水；做完了顺带记进「已完成」
  setStatus(floorId, name, status, now = Date.now()) {
    const m = this.member(floorId, name);
    if (!m || m.status === status) return;
    m.status = status;
    m.since = now;
    this.log({ at: now, name, floor: floorId, status, text: STATUS_TEXT[status] });
    if (status === 'done') {
      this.finished.unshift({ name, floor: floorId, what: m.doing, at: now });
      this.finished.length = Math.min(this.finished.length, MAX_DONE);
    }
    for (const fn of this.changes) fn(floorId, m);
    this.emit();
  }

  join(floorId, member, now = Date.now()) {
    const f = this.floor(floorId);
    if (!f || f.members.some((m) => m.name === member.name)) return;
    f.members.push({ since: now, ...member });
    this.log({ at: now, name: member.name, floor: floorId, status: member.status, text: '进了这层楼' });
    this.emit();
  }

  leave(floorId, name, now = Date.now()) {
    const f = this.floor(floorId);
    if (!f) return;
    f.members = f.members.filter((m) => m.name !== name);
    this.log({ at: now, name, floor: floorId, status: 'idle', text: '下楼了' });
    this.emit();
  }

  log(e) {
    this.activity.unshift(e);
    this.activity.length = Math.min(this.activity.length, MAX_LOG);
  }

  // —— 面板要用的汇总 ——
  get all() { return this.floors.flatMap((f) => f.members.map((m) => ({ ...m, floor: f.id }))); }
  counts(members = this.all) {
    const c = { working: 0, waiting: 0, done: 0, idle: 0, error: 0 };
    for (const m of members) c[m.status]++;
    return c;
  }
  // 需要你：所有楼层里需要你本人的，等得最久的排最前（组员等组长审的不算，见 needsYou）
  get attention() { return this.all.filter(needsYou).sort((a, b) => a.since - b.since); }

  // 你回复了：记进总计划对应那一项「你定过的事」
  decide(floorId, item, text, to, now = Date.now()) {
    const it = this.floor(floorId)?.plan?.items[item];
    if (it) it.decisions.push({ at: now, text, to });
  }
}

// 需要你本人的只有两种：组长在等你 / 组长出错了；任何人卡在只有你能点的确认上（比如「要不要允许运行这条命令」）。
// 组员交了活在等、组员出错，都是组长去处理，算「等组长」
export const needsYou = (m) => (m.status === 'waiting' || m.status === 'error') && (m.lead || !!m.ask?.permit);
export const waitsLead = (m) => m.status === 'waiting' && !needsYou(m);
// 面板上显示的状态字：组员在等，写「等组长」
export const statusText = (m) => (waitsLead(m) ? '等组长' : STATUS_NAME[m.status]);

const STATUS_TEXT = { working: '开始干活', waiting: '在等你', done: '做完了一轮', idle: '闲下来了', error: '出错了' };

// 「3 分钟」「2 小时」：面板上所有相对时间都用这个
export function ago(t, now = Date.now()) {
  const s = Math.max(0, (now - t) / 1000);
  if (s < 50) return '刚刚';
  if (s < 3600) return `${Math.round(s / 60)} 分钟`;
  if (s < 86400) return `${Math.round(s / 3600)} 小时`;
  return `${Math.round(s / 86400)} 天`;
}
export const clock = (t) => new Date(t).toTimeString().slice(0, 5);
