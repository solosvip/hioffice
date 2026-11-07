// 今天每个 AI 干活的时间段。真实系统里由状态钩子记（开始干活、停下来），存进本机数据库；这里先用示例数据排几段，
// 之后看每个人现在是不是在干活，接着记：开始干活就开一段，停下来（等你、等组长、空闲）就把这段收尾。
// 对外：createWorkLog() → { sync(views, now), totals(now), bins(n, now) }
//   totals 给两个数（分钟）：span 工作时长（有 AI 在干活的时间合起来，几个同时干只算一次）、sum 总工时（每个 AI 干活的时间加起来）
//   bins 把今天 0 点到 24 点分成 n 格，每格平均有几个 AI 同时在干活（画工作曲线用）
const MIN = 60e3;
const today0 = (now) => new Date(now).setHours(0, 0, 0, 0);

// 同一个名字每次排出来一样（示例数据用，不用随机数）
function seq(key) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 1000) / 1000;
}

// 早些时候干过的几段：假定今天开工 4 个半小时了（不早于半夜 0 点），一半的人早些时候干过一两段，最晚在 20 分钟前结束
function history(key, now) {
  const r = seq(key), start = Math.max(today0(now), now - 270 * MIN), end = now - 20 * MIN;
  const out = [];
  if (r() < 0.5) return out;
  let t = start + r() * 40 * MIN;
  for (let k = 0; k < 2 && t < end; k++) {
    const len = (15 + r() * 40) * MIN;
    out.push({ from: t, to: Math.min(t + len, end) });
    t += len + (40 + r() * 80) * MIN;
  }
  return out;
}

export function createWorkLog() {
  const people = new Map(); // 「组 id/名字」→ { done: [段], open: 开始时间 | null }

  function sync(views, now = Date.now()) {
    for (const g of views) for (const p of g.people) {
      const key = `${g.id}/${p.name}`, working = p.status === 'working';
      let w = people.get(key);
      if (!w) {
        w = { done: history(key, now), open: null };
        people.set(key, w);
        if (working) w.open = now - (10 + seq(key + '/开')() * 30) * MIN; // 一打开页面就在干的，假定已经干了一阵
      }
      if (working && w.open == null) w.open = now;
      if (!working && w.open != null) { w.done.push({ from: w.open, to: now }); w.open = null; }
    }
  }

  // 今天的所有段（正在干的那段算到现在）
  const today = (now) => {
    const from = today0(now);
    return [...people.values()].flatMap((w) => [...w.done, ...(w.open != null ? [{ from: w.open, to: now }] : [])])
      .map((s) => ({ from: Math.max(s.from, from), to: Math.min(s.to, now) })).filter((s) => s.to > s.from);
  };

  function bins(n, now = Date.now()) {
    const from = today0(now), len = (24 * 60 * MIN) / n, out = new Array(n).fill(0);
    for (const s of today(now)) {
      for (let k = Math.floor((s.from - from) / len); k < n && from + k * len < s.to; k++) {
        const a = Math.max(s.from, from + k * len), z = Math.min(s.to, from + (k + 1) * len);
        if (z > a) out[k] += (z - a) / len;
      }
    }
    return out;
  }

  function totals(now = Date.now()) {
    const segs = today(now);
    const sum = segs.reduce((a, s) => a + s.to - s.from, 0);
    // 合起来：按开始时间排，重叠的并成一段
    let span = 0, cur = null;
    for (const s of segs.sort((a, b) => a.from - b.from)) {
      if (cur && s.from <= cur.to) cur.to = Math.max(cur.to, s.to);
      else { if (cur) span += cur.to - cur.from; cur = { ...s }; }
    }
    if (cur) span += cur.to - cur.from;
    return { span: Math.round(span / MIN), sum: Math.round(sum / MIN) };
  }

  return { sync, totals, bins };
}
