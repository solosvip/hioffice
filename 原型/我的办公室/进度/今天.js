// 侧栏总览最上面「今天」这一小块：上面一行左边时间和日期、右边今天的工作曲线（0 点到 24 点，哪段时间同时在干活的 AI 越多柱子越高）；
// 下面一行四个数：已完成 / 待完成（总计划里的一项算 1 件）、工作时长和总工时（见 工时.js）。
// 用户 11-06：页面底色跟着时间变，要等整个「我的办公室」页面做起来再说（M 只是其中一块），这里先不做。
// 时间先用电脑的时间；以后设置页里选所在地（工单 19），按那里的时间算。
// 对外：todayHtml(groups, log, now)、tickToday(root)（每秒更新时间）
const DAY = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const BINS = 96; // 工作曲线一格 15 分钟

function clock(now = Date.now()) {
  const d = new Date(now);
  const h = d.getHours();
  const hm = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { day: DAY[d.getDay()], date: `${d.getMonth() + 1}月${d.getDate()}日`, hm, frac: (h * 60 + d.getMinutes()) / 1440 };
}

const today0 = (now) => new Date(now).setHours(0, 0, 0, 0);
const hm = (m) => `<b>${Math.floor(m / 60)}</b><i>小时</i><b>${String(m % 60).padStart(2, '0')}</b><i>分</i>`;
const hmText = (m) => `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
const TICKS = [0, 6, 12, 18, 24];

export function todayHtml(groups, log, now = Date.now()) {
  const items = groups.flatMap((g) => g.plan);
  const done = items.filter((it) => it.s === 'done' && it.at >= today0(now)).length;
  const left = items.filter((it) => it.s !== 'done').length;
  const { span, sum } = log.totals(now);
  const c = clock(now);
  // 工作曲线：现在之前没人干活的格子画成浅底，现在之后的格子更淡（用户 11-06：不要标「现在」的竖线，靠深浅分界）
  const bins = log.bins(BINS, now), top = Math.max(3, ...bins), nowAt = Math.floor(c.frac * BINS);
  const bars = bins.map((v, k) => (k > nowAt ? '<i class="f"></i>' : v > 0.02 ? `<i style="--v:${(v / top).toFixed(3)}"></i>` : '<i class="z"></i>')).join('');
  // 四个数一样大：前两个是件数，后两个是时长，中间一条细线隔开
  const kpi = (k, value, label, tip) => `<div class="k" data-k="${k}" role="listitem" title="${tip}"><span class="v">${value}</span><span class="l">${label}</span></div>`;
  return `<header class="today">
      <div class="t-top">
      <div class="t-when"><time class="t-clock">${c.hm}</time><span class="t-date">${c.day} · ${c.date}</span></div>
      <div class="t-day" role="img" aria-label="今天的工作曲线：柱子越高，那段时间同时在干活的 AI 越多" title="今天 0 点到 24 点：柱子越高，那段时间同时在干活的 AI 越多">
        <div class="t-bars">${bars}</div>
        <div class="t-axis" aria-hidden="true">${TICKS.map((h) => `<span style="--x:${h / 24}">${h}</span>`).join('')}</div>
      </div>
      </div>
      <div class="t-kpis" role="list">
        ${kpi('done', `<b>${done}</b><i>件</i>`, '<span class="t-ico" aria-hidden="true"></span>已完成', '今天做完的总计划项（一项的所有步骤都走完算 1 件）')}
        ${kpi('left', `<b>${left}</b><i>件</i>`, '<span class="t-ico" aria-hidden="true"></span>待完成', '所有组的总计划里还没做完的项')}
        <span class="sep" aria-hidden="true"></span>
        ${kpi('span', hm(span), '<span class="t-ico" aria-hidden="true"></span>工作时长', `有 AI 在干活就算，几个同时干只算一次：${hmText(span)}`)}
        ${kpi('sum', hm(sum), '<span class="t-ico" aria-hidden="true"></span>总工时', `每个 AI 干活的时间加起来：${hmText(sum)}`)}
      </div>
    </header>`;
}

// 时间一分钟一变，不用等整个侧栏重画
export function tickToday(root) {
  const tick = () => {
    const c = clock();
    const el = root.querySelector('.today');
    if (!el) return;
    el.querySelector('.t-clock').textContent = c.hm;
  };
  tick();
  setInterval(tick, 1000);
}
