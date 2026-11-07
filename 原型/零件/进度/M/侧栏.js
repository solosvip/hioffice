// 方案 D 的文字栏（从 D/侧栏.js 拷来；数据从 侧栏数据.js 来，它把 M 的数据翻成 D 的格式）：没选组时是「全部」——最上面「今天」（今天.js）、
// 各组分三栏（等你 / 停住了 / 在往前走，用 F 的卡片）、刚刚发生了什么；
// 选了一组就是这组的详情——谁在做、等你什么、总计划（正在做的那项写清为什么、前面定过什么）、最近做完、去那一层楼。
import { LINES, PERSON_STATE, STATE_NAME, doing, doneCount, lead, members, state, ago, dur, esc, floorUrl } from './侧栏数据.js';
import { cardHtml } from './卡片.js';
import { todayHtml, tickToday } from './今天.js';

// 总览里的三栏（用户 11-06：换成 F 的三栏卡片，比一条条列表清楚；侧栏窄，三栏上下排、卡片一排一张；标题都是三个字，说明放进悬停提示）
const COLS = [
  { id: 'you', name: '在等你', hint: '只有你能定的事', has: ['you'], none: { text: '没有要你定的', good: true } },
  { id: 'stall', name: '停住了', hint: '超过 1 小时没推进', has: ['stall'], none: { text: '都在推进', good: true } },
  { id: 'move', name: '往前走', hint: '不用管，看看就行', has: ['move', 'done'], none: { text: '暂时没有' } },
];

const FEED_N = 3; // 「刚刚」固定几条（用户 11-06：不要那么多条）
const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';
const HEED = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.8v4.8M12 16.2v.01"/></svg>'; // 空着要留意：圈里一个「!」
// 空着时的一句话：good 绿勾（空着是好事）、warn 橙色带「!」（空着要留意）
const noneHtml = (n) => `<span class="none"${n.good ? ' data-good' : n.warn ? ' data-warn' : ''}>${n.good ? CHECK : n.warn ? HEED : ''}${esc(n.text)}</span>`;

export function createSide(el, groups, { onSelect, onHover = () => {}, log }) {
  let id = null, hoverId = null;
  // 「调一调」打磨用（11-07）：empty 演示哪几块空着（you / stall / move / recent / done 详情里的最近做完）；
  // move、recent 是「往前走」「刚刚」空着时的那句话（row：「刚刚」收成一行还是留着白卡）。定稿后写死、删掉 tune
  let turn = null, empty = new Set(), moveNone = COLS[2].none, recentNone = { text: '今天还没有动静', row: true };
  tickToday(el);

  function overview() {
    // 用户 11-06：原来的「进度 · 7 组 / 几组在等你 / 今天做完几件」三行拿掉，换成「今天」这一块；
    // 各工作分类几组、几组等你那几行也拿掉——下面三栏已经分了等你 / 停住 / 往前走，再数一遍是重复
    return `${todayHtml(groups, log)}
      <div class="cols">${COLS.map((col) => {
        const gs = empty.has(col.id) ? [] : groups.filter((g) => col.has.includes(state(g))).sort((a, b) => b.last - a.last);
        // 这一栏空着：收成一行，右边一句话（在等你、停住了空着是好事，带个绿勾）
        if (!gs.length) return `<section class="col" data-col="${col.id}" data-empty><h3 title="${col.hint}"><b>${col.name}</b><span class="n" data-zero>0</span>
          ${noneHtml(col.id === 'move' ? moveNone : col.none)}</h3></section>`;
        return `<section class="col" data-col="${col.id}"><h3 title="${col.hint}"><b>${col.name}</b><span class="n">${gs.length}</span></h3>
          <div class="cards">${gs.map(cardHtml).join('')}</div></section>`;
      }).join('')}</div>
      ${recent()}`;
  }
  // 「刚刚」：还没有任何事时，收成一行（和三栏空着一样）或留着白卡、卡里一句话
  function recent() {
    const fs = empty.has('recent') ? [] : feed.filter((f) => groups.some((g) => g.id === f.id)).slice(0, FEED_N);
    if (!fs.length && recentNone.row) return `<section class="col recent" data-empty><h3><b>刚刚</b>${noneHtml(recentNone)}</h3></section>`;
    return `<section class="col recent"><h3><b>刚刚</b></h3><ul class="news">${fs.length ? fs.map(news).join('') : `<li class="quiet">${esc(recentNone.text)}</li>`}</ul></section>`;
  }
  // 「刚刚」一条两行（参考用户给的「已完成」列表）：第一行圆点、组名、楼层、多久前；第二行做了什么，放不下就省略，鼠标停上去看全文
  // 圆点颜色按这件事是什么：做完一项蓝、有进展绿、要你定橙
  function news(f) {
    const g = groups.find((x) => x.id === f.id);
    return `<li data-kind="${f.kind}" title="${esc(`${g.floor} ${g.name}：${f.text}`)}"><i class="dot" aria-hidden="true"></i><b>${esc(g.name)}<small>${g.floor}</small></b><time>${ago(f.at)}</time><span class="tx">${esc(f.text)}</span></li>`;
  }
  // 还没发生新鲜事时，「刚刚」先用各组最近做完的
  const seed = () => groups.flatMap((g) => g.recent.map((r) => ({ at: r.at, id: g.id, kind: 'finish', text: `做完「${r.t}」` }))).sort((a, b) => b.at - a.at);
  const feed = seed();

  function person(p) {
    return `<li class="pp" data-st="${p.status}"><i></i><span class="pn">${esc(p.name)}${p.lead ? '<em>组长</em>' : ''}<small>${esc(p.tool)}</small></span>
      <span class="pd"><b>${PERSON_STATE[p.status]}</b> · ${esc(p.doing)}</span></li>`;
  }

  function item(it, i) {
    const mark = it.s === 'done' ? CHECK : it.s === 'doing' ? '<i></i>' : i + 1;
    const right = it.s === 'done' && it.at ? `<time>${ago(it.at)}</time>` : it.s === 'doing' ? `<time>已做 ${dur(it.since)}</time>` : '';
    const more = it.s === 'doing' ? `<div class="why"><p><b>为什么做</b>${esc(it.why)}</p>
      ${it.before?.length ? `<p><b>前面定过</b></p><ul>${it.before.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>` : '';
    return `<li class="it" data-s="${it.s}"><span class="mk">${mark}</span><span class="tt">${esc(it.t)}${right}</span>${more}</li>`;
  }

  function detail(g) {
    const s = state(g), n = doneCount(g);
    return `<header class="s-head">
        <div class="s-top"><button class="back" data-back>← 全部 ${groups.length} 组</button>${turn ? `<span class="turn">早会 · ${turn}</span>` : ''}</div>
        <small><span class="dot" data-line="${g.line}"></span>${g.floor} · ${LINES.find((l) => l.id === g.line).name}</small>
        <h2>${esc(g.name)} <span class="st" data-state="${s}">${STATE_NAME[s]}</span></h2>
        <p>${esc(g.goal)} · 做完 ${n}/${g.plan.length} 项 · ${ago(g.last)}推进</p>
      </header>
      ${g.need ? `<div class="need"><b>${esc(g.need.who)} 在等你</b><span>${esc(g.need.what)}</span></div>` : ''}
      <section><h3>谁在做</h3><ul class="people">${[lead(g), ...members(g)].map(person).join('')}</ul></section>
      <section><h3>总计划</h3><ol class="plan">${g.plan.map(item).join('')}</ol></section>
      <section><h3>最近做完</h3>${(() => {
        const rs = empty.has('done') ? [] : g.recent.slice(0, 4);
        return rs.length ? `<ul class="feed">${rs.map((r) => `<li><time>${ago(r.at)}</time><span>${esc(r.who)}：${esc(r.t)}</span></li>`).join('')}</ul>` : '<p class="empty">还没做完过一项</p>';
      })()}</section>
      <a class="go" href="${floorUrl(g)}" target="_blank" rel="noopener">去 ${g.floor} 看看 →</a>`;
  }

  function render() {
    const keep = el.scrollTop;
    const before = new Map([...el.querySelectorAll('.card')].map((c) => [c.dataset.id, c.getBoundingClientRect()]));
    const g = id && groups.find((x) => x.id === id);
    el.innerHTML = g ? detail(g) : overview();
    el.dataset.mode = g ? 'group' : 'all';
    if (hoverId && !el.querySelector(`.card[data-id="${hoverId}"]`)) hover(null);
    el.scrollTop = keep;
    // 卡片换栏时从旧位置滑到新位置（F 的做法：先记下旧位置，重画后再从旧位置动画过去）
    for (const c of el.querySelectorAll('.card')) {
      const a = before.get(c.dataset.id), b = c.getBoundingClientRect();
      if (!a) continue;
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) > 2) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
    }
  }
  // 鼠标指着（或键盘选到）哪张卡，告诉外面是哪一组（左边那组的组长会蹦起来）；卡片没了就收回
  const hover = (next) => { if (next !== hoverId) { hoverId = next; onHover(next); } };
  el.addEventListener('pointerover', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('pointerleave', () => hover(null));
  el.addEventListener('focusin', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) hover(null); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) return onSelect(null);
    const r = e.target.closest('.row, .card');
    if (r) onSelect(r.dataset.id);
  });

  return {
    show(next) { const changed = next !== id; id = next; render(); if (changed) el.scrollTop = 0; },
    push(gid, text, kind = 'step') { feed.unshift({ at: Date.now(), id: gid, kind, text }); feed.length = Math.min(feed.length, FEED_N); },
    render,
    // 「调一调」用：{ empty: [...], move: { text, warn }, recent: { text, row } }，给了哪个改哪个，改完重画
    // 早会轮到第几位（「第 2/7 位」，台上没人时为空），写在详情标题旁
    turn(t) { if (t !== turn) { turn = t; render(); } },
    tune(t) { if (t.empty) empty = new Set(t.empty); if (t.move) moveNone = t.move; if (t.recent) recentNone = t.recent; render(); },
  };
}
