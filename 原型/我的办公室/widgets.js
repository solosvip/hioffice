// 拍板排队以外的几块卡片：出问题、AI 用量、今天、定时任务、各组进度、等你验收、动态。
// 每块只讲一件事：一个大数字或一张小图配一两行字；第一次出现时数字往上跳、条和圈长出来，之后跟着数据变。
// 只管画，点了什么交给 main.js（按钮带 data-act）
// 对外：drawProblems、drawQuota、drawToday、drawRoutines、drawProgress、drawAccepts、drawFeed（(卡片, 状态) → 画好）；countUp(根元素)
import { esc, ago, hm, floorTag, floorOf } from './fmt.js';

const body = (card) => card.querySelector('.body');
const setCount = (card, n) => { const c = card.querySelector('.count'); if (c) c.textContent = n ? String(n) : ''; };
const empty = (t) => `<p class="empty">${t}</p>`;

// 数字往上跳：带 data-to 的元素从上次显示的数跳到新值（第一次从 0 开始）；data-key 认是哪个数
const shownNum = new Map();
export function countUp(root) {
  for (const el of root.querySelectorAll('[data-to]')) {
    const to = +el.dataset.to, key = el.dataset.key, from = shownNum.get(key) ?? 0;
    shownNum.set(key, to);
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; continue; }
    const t0 = performance.now(), dur = 900;
    el.textContent = from;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
// 条和圈：第一次先画成 0、下一帧再变到目标值，让它们长出来；之后重画直接是新值，不再从 0 长一遍
function grow(card) {
  const set = () => { for (const el of card.querySelectorAll('[data-w]')) el.style.setProperty('--w', el.dataset.w); };
  if (card.dataset.grown) return set();
  card.dataset.grown = '1';
  requestAnimationFrame(() => requestAnimationFrame(set));
}

const LEVEL = { error: ['error', '!'], stuck: ['waiting', '…'], quota: ['waiting', '%'] };
export function drawProblems(card, s) {
  setCount(card, s.problems.length);
  body(card).innerHTML = s.problems.length ? s.problems.map((p) => {
    const [st, mark] = LEVEL[p.level];
    return `<article class="pb" data-status="${st}" data-id="${p.id}">
      <span class="ic">${mark}</span>
      <div><h3>${esc(p.title)}</h3><p>${floorTag(s.floors, p.floor)} ${esc(p.detail)} · ${ago(p.since, s.now)}</p>
      <button class="pill" data-act="fix" data-id="${p.id}">按建议办：${esc(p.fix)}</button></div>
    </article>`;
  }).join('') : empty('没有出问题的。');
}

export function drawQuota(card, s) {
  body(card).innerHTML = s.quota.map((q) => `
    <div class="bat" data-low="${q.left < 0.2}">
      <div class="bat-h"><b>${esc(q.tool)}</b><em>${Math.round(q.left * 100)}%</em></div>
      <span class="bar"><i data-w="${q.left * 100}%"></i></span><small>${esc(q.note)}</small>
    </div>`).join('');
  grow(card);
}

const DAYS = '日一二三四五六';
export function drawToday(card, s) {
  const max = Math.max(...s.week, 1), today = new Date(s.now).getDay();
  body(card).innerHTML = `
    <div class="big"><b data-key="today" data-to="${s.week.at(-1)}">${s.week.at(-1)}</b><span>件做完</span></div>
    <p class="sub">你今天定了 ${s.decidedToday} 件 · 验收 ${s.passedToday} 件</p>
    <div class="cols">${s.week.map((n, i) => `<span class="col${i === s.week.length - 1 ? ' now' : ''}"><i data-w="${(n / max) * 100}%"></i><em>${DAYS[(today - 6 + i + 7) % 7]}</em></span>`).join('')}</div>`;
  countUp(card); grow(card);
}

// 定时任务：下一个要跑的倒计时放大，下面列接下来几次；今天跑了几次、失败几次
export function drawRoutines(card, s) {
  const d0 = new Date(s.now); d0.setHours(0, 0, 0, 0);
  const at = (day, h, m) => d0.getTime() + day * 86400000 + (h * 60 + m) * 60000;
  const runs = s.routines.flatMap((r) => r.runs.map(([h, m, res]) => ({ r, t: at(0, h, m), res })));
  // 接下来的几次：今天剩下的，不够就接着明天的
  const tomorrow = s.routines.flatMap((r) => r.runs.map(([h, m]) => ({ r, t: at(1, h, m) })));
  const past = runs.filter((x) => x.t <= s.now), next = [...runs, ...tomorrow].filter((x) => x.t > s.now).sort((a, b) => a.t - b.t);
  const failed = past.filter((x) => x.res === 'fail').length;
  const n0 = next[0], mins = n0 ? Math.ceil((n0.t - s.now) / 60000) : 0;
  card.querySelector('.count').textContent = `今天跑了 ${past.length} 次${failed ? ` · 失败 ${failed}` : ''}`;
  body(card).innerHTML = n0 ? `
    <div class="next"><span class="in">${mins < 60 ? `${mins} 分钟后` : `${Math.floor(mins / 60)} 小时 ${mins % 60} 分后`}</span><b>${esc(n0.r.name)}</b><small>${n0.t >= at(1, 0, 0) ? '明天 ' : ''}${hm(n0.t)} · ${esc(n0.r.tool)}</small></div>
    <ul class="runs">${next.slice(1, 4).map((x) => `<li><time>${hm(x.t)}</time><span>${x.t >= at(1, 0, 0) ? '明天 · ' : ''}${esc(x.r.name)}</span></li>`).join('')}</ul>` : empty('今天的都跑完了。');
}

// 各组进度：一组一个圈，圈里是做完几项，下面写正在做什么
export function drawProgress(card, s) {
  const C = 2 * Math.PI * 22;
  body(card).innerHTML = `<div class="rings">${s.progress.map((p) => {
    const f = floorOf(s.floors, p.floor), k = p.done / p.total;
    return `<button class="ring" data-act="go" data-floor="${p.floor}" title="${esc(f?.name)}：正在做 ${esc(p.now)}">
      <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" class="bg"/><circle cx="26" cy="26" r="22" class="fg" stroke-dasharray="${C}" data-w="${C * (1 - k)}" style="--w:${C}"/></svg>
      <span class="pct"><b data-key="ring-${p.floor}" data-to="${Math.round(k * 100)}">0</b>%</span>
      <b class="nm">${esc(f?.name ?? '')}</b><small>${p.done}/${p.total} · ${esc(p.now)}</small>
    </button>`;
  }).join('')}</div>`;
  countUp(card); grow(card);
}

export function drawAccepts(card, s) {
  setCount(card, s.accepts.length);
  body(card).innerHTML = s.accepts.length ? s.accepts.map((a) => `
    <article class="ac" data-id="${a.id}">
      <h3>${floorTag(s.floors, a.floor)}<span>${esc(a.title)}</span></h3>
      <p title="怎么验：${esc(a.how)}">${esc(a.who)} · ${ago(a.since, s.now)}前 · ${esc(a.how)}</p>
      <div class="row"><button class="pill rec" data-act="pass" data-id="${a.id}">验收通过</button><button class="pill ghost" data-act="go" data-floor="${a.floor}">去看看</button></div>
    </article>`).join('') : empty('没有等你验收的。');
}

export function drawFeed(card, s) {
  body(card).innerHTML = s.feed.slice(0, 30).map((e) => `
    <div class="fd${e.fresh ? ' new' : ''}${e.me ? ' me' : ''}">
      <time>${hm(e.at)}</time><i class="dot" data-status="${e.status}"></i>
      <span>${floorTag(s.floors, e.floor)} <b>${esc(e.who)}</b> ${esc(e.text)}</span>
    </div>`).join('');
  for (const e of s.feed) e.fresh = false;
}
