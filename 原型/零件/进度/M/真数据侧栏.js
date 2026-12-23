// 真数据下的右半边（版式沿用 侧栏.css，多出来的在 真数据.css）：没选组时是「全部」——今天四个数、在等你和在岗两栏、刚刚发生了什么；
// 选了一组是这组的项目看板：在等你的事（可能好几件）、总计划一项一行、谁在做、定过的事、最近做好的、去那一层楼。
// 快照几秒一变，用 原地换.js 只改变了的地方；时间一律北京时间。
// 对外：createLiveSide(el, model, { onSelect(组 id|null), onLook(事号), onHover(组 id|null) }) → { show(组 id|null), render(), 短(是不是), current }
//   短：左边是清单时（极简）用。每个项目、在等你的那句话清单里都写着，「全部」就不写第二遍：只留最上面那块，下面整块给「刚刚」
import { beijing } from '../../../办公楼/office/feed.js';
import { morph } from './原地换.js';
import { ring } from './卡片.js';
import { ago, esc } from './侧栏数据.js';

const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';
const HEED = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.8v4.8M12 16.2v.01"/></svg>';
const CARD_ST = { need: 'you', done: 'done', moving: 'move' }; // 卡片和状态小牌的颜色沿用示例数据那套叫法
const LINK_TEXT = { wait: '正在接上看板…', down: '连不上问答台，在等你的事暂时看不到', lost: '和看板断开了，正在重连。现在看不到谁在等你' };

// 一栏空着时的一句话：good 绿勾（空着是好事）、warn 橙色带「!」
const noneHtml = (n) => `<span class="none"${n.good ? ' data-good' : n.warn ? ' data-warn' : ''}>${n.good ? CHECK : n.warn ? HEED : ''}${esc(n.text)}</span>`;
// unknown：还不知道有没有（没接上、连不上），标题上就不写 0
const unjoined = { text: '还没接上', unknown: true };
const youNone = (link) => (link === 'ok' ? { text: '没有要你定的', good: true } : link === 'wait' ? unjoined : { text: '看不到', warn: true, unknown: true });
const head = (name, n) => `<h3><b>${name}</b>${n === null ? '' : `<span class="n"${n ? '' : ' data-zero'}>${n}</span>`}</h3>`; // n 为 null：不写数

// 定过的事、做好的事：今天写几点（做好的只记到哪天，写「今天」），昨天，更早写几月几日
function day(t, { clock = false } = {}) {
  const a = beijing(t), n = beijing(Date.now()).日序 - a.日序;
  return n <= 0 ? (clock ? a.时分 : '今天') : n === 1 ? '昨天' : `${a.月}/${a.日}`;
}

function brief(today) {
  const c = beijing(Date.now());
  const kpi = (k, n, unit, label) => `<div class="k" data-k="${k}" role="listitem"${k === 'need' && n ? ' data-hot' : ''}>
    <span class="v">${n === null ? '<b>—</b>' : `<b>${n}</b><i>${unit}</i>`}</span><span class="l">${label}</span></div>`;
  return `<header class="brief" data-key="brief">
    <div class="b-when"><time class="t-clock">${c.时分}</time><span class="t-date">周${c.周} · ${c.月}月${c.日}日</span></div>
    <div class="b-kpis" role="list">${[
      kpi('need', today.need, '件', '在等你'), kpi('duty', today.duty, '个', 'AI 在岗'),
      kpi('decided', today.decided, '件', '今天定了'), kpi('done', today.done, '件', '今天交回'),
    ].join('')}</div>
  </header>`;
}

function card(g) {
  const w = g.waits[0], plan = g.plan.length ? `<span class="c-ring">${ring({ plan: g.plan.map((p) => ({ s: p.st })) }, 40)}</span>` : '';
  const count = g.waits.length > 1 ? `<em class="c-n">${g.waits.length} 件</em>` : '';
  const risk = w?.高危 ? '<em class="c-risk">高危</em>' : '';
  return `<article class="card" data-key="${esc(g.id)}" data-id="${esc(g.id)}" data-state="${CARD_ST[g.state]}">
    <button class="c-open" aria-label="${esc(`${g.floor} ${g.name}，${g.stateText}。打开看这个项目`)}"></button>
    <header class="c-top"><span class="fl">${g.floor}</span><span class="c-name"><b>${esc(g.name)}</b></span>${plan}</header>
    <div class="c-now"><b>${count}${risk}${esc(w ? w.问 : g.now)}</b></div>
  </article>`;
}

// 一栏里的先后：在等你按那一叠的顺序（急的在前）；在岗按楼层从高到低（定死不动，卡片不乱跳）
// 标题上的数带「组」：上面「今天」里数的是件和人，不写单位两个「在岗」对不上
function column(model, id, name, gs, none) {
  const open = `<section class="col" data-key="${id}" data-col="${id}"`;
  const zero = none.unknown ? '' : '<span class="n" data-zero>0</span>';
  if (!gs.length) return `${open} data-empty><h3><b>${name}</b>${zero}${noneHtml(none)}</h3></section>`;
  return `${open}><h3><b>${name}</b><span class="n">${gs.length} 组</span></h3><div class="cards">${gs.map(card).join('')}</div></section>`;
}

// long：窗口多高就露多少条，剩下的在里面滚（样子在 真数据.css）。还在等你的，左边清单里正写着那句话，不再说一遍
const NEWS_N = { short: 3, long: 20 }; // 平常固定 3 条（用户 11-06：不要那么多条）
function news(model, long) {
  const list = long ? model.news.filter((f) => f.kind !== 'need').slice(0, NEWS_N.long) : model.news.slice(0, NEWS_N.short);
  const items = list.map((f) => `<li data-key="${esc(`${f.at}${f.name}${f.text}`)}" data-kind="${f.kind}"
    title="${esc(`${f.floor} ${f.name}：${f.text}`)}"><i class="dot" aria-hidden="true"></i>
    <b>${esc(f.name)}<small>${f.floor}</small></b><time>${ago(f.at)}</time><span class="tx">${esc(f.text)}</span></li>`);
  const quiet = model.link === 'wait' ? unjoined : { text: '还没有动静' };
  if (!items.length) return `<section class="col recent" data-key="news" data-empty><h3><b>刚刚</b>${noneHtml(quiet)}</h3></section>`;
  const scroll = long ? ' tabindex="0" aria-label="刚刚"' : ''; // 能滚的要能用键盘选到
  return `<section class="col recent" data-key="news"><h3><b>刚刚</b></h3><ul class="news"${scroll}>${items.join('')}</ul></section>`;
}

const banner = (link) => (link === 'ok' ? '' : `<p class="pb-link" data-key="link" data-link="${link}">${HEED}<span>${LINK_TEXT[link]}</span></p>`);

function overview(model, short) {
  const top = `${banner(model.link)}${brief(model.today)}`;
  if (short) return `${top}<div class="rest" data-key="rest">${news(model, true)}</div>`;
  const order = new Map(model.waits.map((w, k) => [w.group, k]).reverse()); // 一组取它排得最前的那件
  const you = model.groups.filter((g) => g.state === 'need').sort((a, b) => order.get(a.id) - order.get(b.id));
  const on = model.groups.filter((g) => g.state !== 'need').reverse();
  const onColumn = column(model, 'on', '在岗', on, model.link === 'wait' ? unjoined : { text: '现在没有人' });
  return `${top}
    <div class="cols" data-key="cols">${column(model, 'you', '在等你', you, youNone(model.link))}${onColumn}</div>
    ${news(model)}`;
}

function needs(g) {
  if (!g.waits.length) return '';
  return `<section class="pb-waits" data-key="waits">${g.waits.map((w) => `<div class="pb-row pb-need" data-key="${w.号}"${w.高危 ? ' data-risk' : ''}>
    <span class="pb-mk">${HEED}</span>
    <span class="pb-tx"><small>${w.高危 ? '<em>高危</em>' : ''}${esc(w.谁)} 在等你 · <time>${ago(w.从)}</time></small><b>${esc(w.问)}</b></span>
    <button class="pb-look" data-look="${w.号}">查看</button></div>`).join('')}</section>`;
}

function planRows(g) {
  if (!g.plan.length) return '<p class="pb-none">这个项目还没有总计划</p>';
  const mark = { done: () => CHECK, doing: () => '<i></i>', todo: (i) => i + 1 };
  return `<ol>${g.plan.map((p, i) => `<li class="pb-row pb-it" data-key="${esc(p.t)}" data-s="${p.st}"><span class="pb-mk">${mark[p.st](i)}</span>
    <span class="pb-tx"><b>${esc(p.t)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</span>
    <span class="pb-r">${p.n}/${p.total} 件</span></li>`).join('')}</ol>`;
}

function person(g, p, open) {
  const k = `${g.id}/${p.name}`;
  return `<li class="pb-row pb-pp" data-key="${esc(p.name)}" data-st="${p.waiting ? 'you' : 'on'}"><span class="pb-mk"><i></i></span>
    <span class="pb-tx"><b>${esc(p.name)}${p.lead ? '<em>组长</em>' : ''}</b>${p.tool ? `<small>${esc(p.tool)}</small>` : ''}
      <span class="pp-do"${open ? ' data-open' : ''}>${esc(p.doing)}</span><button class="pp-more" data-more="${esc(k)}">${open ? '收起' : '展开全部'}</button></span>
    <span class="pb-r">${p.waiting ? '等你' : '在岗'}</span></li>`;
}

function detail(model, g, expanded) {
  const done = g.plan.filter((p) => p.st === 'done').length;
  const track = g.plan.map((p) => `<i data-s="${p.st}"${p.st === 'doing' ? ` style="--p:${(p.step / p.steps).toFixed(3)}"` : ''}></i>`).join('');
  const sec = (id, name, n, body) => `<section class="pb-sec" data-key="${id}" data-sec="${id}">${head(name, n)}${body}</section>`;
  const decided = g.decided.map((d) => `<li data-key="${d.号}"><time>${day(d.时间, { clock: true })}</time><span>${esc(d.话)}</span></li>`).join('');
  const recent = g.recent.map((r) => `<li class="pb-row pb-news" data-key="${esc(r.t)}"><span class="pb-mk"><i></i></span>
    <span class="pb-tx"><span>${esc(r.t)}</span></span><span class="pb-r">${day(r.at)}</span></li>`).join('');
  const progress = `<div class="pb-prog"><span>总计划</span><span><b>${done}</b> / ${g.plan.length} 项做完</span></div>
      <div class="pb-track" aria-hidden="true">${track}</div>`;
  return `${banner(model.link)}<nav class="pb-nav" data-key="nav"><button class="back" data-back>← 全部 ${model.groups.length} 组</button></nav>
    <header class="pb-head" data-key="head"><small>${g.floor} · ${esc(g.line)} · ${ago(g.lastMove)}有动静</small>
      <h2>${esc(g.name)}<span class="st" data-state="${CARD_ST[g.state]}">${g.stateText}</span></h2>
      ${g.plan.length ? progress : ''}
    </header>
    ${needs(g)}
    ${sec('plan', '总计划', g.plan.length, planRows(g))}
    ${sec('people', '谁在做', g.people.length, `<ul>${g.people.map((p) => person(g, p, expanded.has(`${g.id}/${p.name}`))).join('')}</ul>`)}
    ${decided ? sec('decided', '最近定过的事', null, `<ul class="pb-dec">${decided}</ul>`) : ''}
    ${recent ? sec('recent', '最近做好的', null, `<ul>${recent}</ul>`) : ''}
    <a class="pb-go" data-key="go" href="../../../办公楼/office.html#${encodeURIComponent(g.name)}" target="_top">去 ${g.floor} 看看 →</a>`;
}

const FADE = { duration: 280, easing: 'ease-out', fill: 'both' }; // 和左边换画法时一样（画法.js）
const MOVES = '.card, .rest .news li'; // 换了位置会滑过去的

export function createLiveSide(el, model, { onSelect, onLook, onHover }) {
  let id = null, hoverId = null, short = false;
  const expanded = new Set(); // 哪几个人的「在做」展开着
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function render() {
    const g = id && model.byId(id), list = el.querySelector('.rest .news'), top = list && !list.scrollTop;
    const before = new Map([...el.querySelectorAll(MOVES)].map((c) => [c.dataset.key, c.getBoundingClientRect()]));
    morph(el, g ? detail(model, g, expanded) : overview(model, short));
    el.dataset.mode = g ? 'group' : 'all';
    el.toggleAttribute('data-short', short && !g);
    if (top && list.isConnected) list.scrollTop = 0; // 停在最上面时来了新的，要看得见；正往下看的，浏览器自己守着眼前那几条
    // 「在做」放得下就不要「展开」
    for (const li of el.querySelectorAll('.pb-pp')) {
      const tx = li.querySelector('.pp-do');
      li.classList.toggle('over', !tx.hasAttribute('data-open') && tx.scrollHeight > tx.clientHeight + 1);
    }
    // 卡片换栏、「刚刚」多了一条时，从旧位置滑过去；新来的那条等位置让出来了再淡进来
    if (!calm.matches) for (const c of el.querySelectorAll(MOVES)) {
      const a = before.get(c.dataset.key), b = c.getBoundingClientRect();
      if (!a && list?.contains(c)) c.animate([{ opacity: 0 }, { opacity: 1 }], { ...FADE, delay: 160 });
      if (a && Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 2) {
        const from = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` };
        c.animate([from, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      }
    }
    if (hoverId && !el.querySelector(`.card[data-id="${CSS.escape(hoverId)}"]`)) hover(null);
  }
  // 最上面那块两种都有，一动不动；下面旧的叠在原处淡掉，新的同时淡进来。没露着、正看着一组时没有东西要淡
  function swap(yes) {
    if (yes === short) return;
    short = yes;
    if (!el.childElementCount) return;
    const old = !id && el.offsetWidth && !calm.matches ? el.cloneNode(true) : null, at = el.scrollTop;
    render();
    if (!old) return;
    for (const a of ['id', 'aria-live']) old.removeAttribute(a);
    old.classList.add('was');
    old.inert = true;
    for (const [k, n] of [['left', el.offsetLeft], ['top', el.offsetTop], ['width', el.offsetWidth], ['height', el.offsetHeight]]) old.style[k] = `${n}px`;
    el.after(old);
    old.scrollTop = at;
    old.animate([{ opacity: 1 }, { opacity: 0 }], FADE).finished.catch(() => {}).then(() => old.remove());
    for (const x of el.querySelectorAll('.cols, .recent')) x.animate([{ opacity: 0 }, { opacity: 1 }], FADE);
  }
  // 鼠标指着（或键盘选到）哪张卡，左边那组的组长会蹦起来
  const hover = (next) => { if (next !== hoverId) { hoverId = next; onHover(next); } };
  el.addEventListener('pointerover', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('pointerleave', () => hover(null));
  el.addEventListener('focusin', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) hover(null); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) return onSelect(null);
    const look = e.target.closest('[data-look]');
    if (look) return onLook(look.dataset.look);
    const more = e.target.closest('[data-more]');
    if (more) { const k = more.dataset.more; if (!expanded.delete(k)) expanded.add(k); return render(); }
    const c = e.target.closest('.card');
    if (c) onSelect(c.dataset.id);
  });

  return {
    show(next) { const changed = next !== id; id = next; render(); if (changed) el.scrollTop = 0; },
    render,
    短: swap,
    get current() { return id; },
  };
}
