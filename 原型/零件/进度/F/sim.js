// 让示例数据动起来：每隔几秒发生一件事——某人做完一小步、一项做完换下一项、有组来问你、停住的组又动了。
// 先按剧本走一遍（每种变化都能看到），剧本走完后随机挑在推进的组继续。
// 用法：const sim = createSim(groups, (ev) => …); sim.start(6000); sim.step() 立刻推进一步
import { doing, state, lead } from './data.js';

const SCRIPT = [
  ['vc', 'bit', '第 3 批 400 张'],
  ['models', 'bit', '长文本第 2 本书'],
  ['vc', 'next'],
  ['hioffice', 'bit', '进度方案 B 的第一版', 'Claude 2'],
  ['models', 'need', '长文本测下来差距不大，文章里要不要放分数？'],
  ['topics', 'next'],
  ['rongyue', 'wake', '辨认测试找好 5 个人', '设计助手'],
  ['histyle', 'bit', '4 张工单测试结论汇总完', '测试助手'],
  ['vc', 'bit', '核对第 1 批来源'],
];

export function createSim(groups, onEvent) {
  const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
  let i = 0, timer = null, n = 0;

  function bit(g, text, who) {
    const now = Date.now();
    const person = (who && g.people.find((x) => x.name === who)) || g.people.find((x) => x.status === 'working') || lead(g);
    g.recent.unshift({ t: text, who: person.name, at: now });
    g.recent.length = Math.min(g.recent.length, 8);
    g.last = now;
    return { kind: 'bit', g, text, who: person.name };
  }
  function next(g) {
    const now = Date.now(), cur = doing(g);
    if (!cur) return null;
    cur.s = 'done'; cur.at = now;
    const nx = g.plan.find((it) => it.s === 'todo');
    if (nx) { nx.s = 'doing'; nx.since = now; }
    g.recent.unshift({ t: cur.t, who: lead(g).name, at: now, item: true });
    g.last = now;
    for (const x of g.people) if (x.status === 'idle' && nx) { x.status = 'working'; x.doing = nx.t; break; }
    lead(g).doing = nx ? `带着做：${nx.t}` : '总计划全部做完';
    return { kind: 'next', g, item: cur, next: nx };
  }
  function need(g, what) {
    const l = lead(g);
    g.need = { who: l.name, what };
    l.status = 'you'; l.doing = '等你回复';
    return { kind: 'need', g, text: what };
  }
  function wake(g, text, who) {
    for (const x of g.people) if (x.status === 'idle') x.status = 'working';
    const ev = bit(g, text, who);
    return { ...ev, kind: 'wake' };
  }

  function step() {
    n++;
    let ev = null;
    if (i < SCRIPT.length) {
      const [id, kind, a, b] = SCRIPT[i++], g = byId[id];
      ev = kind === 'bit' ? bit(g, a, b) : kind === 'next' ? next(g) : kind === 'need' ? need(g, a) : wake(g, a, b);
    } else {
      const moving = groups.filter((g) => state(g) === 'move');
      if (!moving.length) return null;
      const g = moving[n % moving.length], cur = doing(g);
      ev = n % 3 === 0 ? next(g) : bit(g, `${cur.t}：又推进一步`);
    }
    if (ev) onEvent(ev);
    return ev;
  }

  return {
    step,
    start(ms = 6000) { this.stop(); timer = setInterval(step, ms); },
    stop() { clearInterval(timer); timer = null; },
    get running() { return !!timer; },
  };
}

// 一句话说清刚发生了什么（给提示条用）
export function describe(ev) {
  const g = ev.g;
  if (ev.kind === 'next') return ev.next ? `${g.floor} ${g.name} 做完「${ev.item.t}」，开始「${ev.next.t}」` : `${g.floor} ${g.name} 总计划全部做完`;
  if (ev.kind === 'need') return `${g.floor} ${g.name} 来问你：${ev.text}`;
  if (ev.kind === 'wake') return `${g.floor} ${g.name} 又动起来了：${ev.text}`;
  return `${g.floor} ${ev.who} 做完一小步：${ev.text}`;
}
