// 真数据下的右半边（版式沿用 侧栏.css，多出来的在 真数据.css）：没选组时是「全部」——今天四个数、在等你和在岗两栏、刚刚发生了什么；
// 选了一组是这组的项目看板：在等你的事（可能好几件）、总计划一项一行、谁在做、定过的事、最近做好的、去那一层楼。
// 快照几秒一变，用 原地换.js 只改变了的地方；时间一律北京时间。
// 看得出忙闲时（工单 41、42）：第二个数写几个在忙，卡片上一人一个圆点，每一行写怎样了多久；切得过去的有「切过去」。
// 一个都看不出、也一个都切不过去的（老快照、不是 Claude Code 的窗口），画面和原来一个样。
// 对外：createLiveSide(el, model, { onSelect(组 id|null), onLook(事号), onHover(组 id|null), onGo(名字), jumps }) → { show(组 id|null), render(), current }
//   onGo 去切；正在切、没切成的那句话问 jumps（办公楼/office/jumps.js 的 going(名)、failed(名)）
import { beijing } from '../../../办公楼/office/feed.js';
import { goButton } from '../../../办公楼/office/jumps.js';
import { morph } from './原地换.js';
import { ring } from './卡片.js';
import { ago, esc } from './侧栏数据.js';
import { 多久了 } from './找他.js';

const CHECK = '<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-7.6"/></svg>';
const HEED = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.8v4.8M12 16.2v.01"/></svg>';
const CARD_ST = { need: 'you', done: 'done', moving: 'move' }; // 卡片和状态小牌的颜色沿用示例数据那套叫法
const LINK_TEXT = { wait: '正在接上看板…', down: '连不上问答台，在等你的事暂时看不到', lost: '和看板断开了，正在重连。现在看不到谁在等你' };
const DOTS = 6; // 卡片上最多画几个人的圆点，再多的写 +N
// 这一组看不看得出忙闲：全场一个都看不出，或者这组个个都只能写在岗，就什么都不添
const seen = (model, g) => model.today.known > 0 && g.people.some((p) => p.st !== 'duty');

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
  // 看得出忙不忙时写「9 /15，AI 在忙」；一个都看不出就只写几个在岗，别写成「0 个在忙」
  const ai = today.known ? kpi('duty', today.busy, `/${today.duty}`, 'AI 在忙') : kpi('duty', today.duty, '个', 'AI 在岗');
  return `<header class="brief" data-key="brief">
    <div class="b-when"><time class="t-clock">${c.时分}</time><span class="t-date">周${c.周} · ${c.月}月${c.日}日</span></div>
    <div class="b-kpis" role="list">${[
      kpi('need', today.need, '件', '在等你'), ai,
      kpi('decided', today.decided, '件', '今天定了'), kpi('done', today.done, '件', '今天交回'),
    ].join('')}</div>
  </header>`;
}

// 项目名旁边一排小圆点，一人一点照状态上色；看不出忙闲的那个画空心的（真数据.css），别冒充在忙
function dots(model, g) {
  if (!seen(model, g)) return '';
  const rest = g.people.length - DOTS, say = g.people.map((p) => `${p.name} ${p.text}`).join('，');
  const each = g.people.slice(0, DOTS).map((p) => `<i class="dot" data-status="${p.st}"></i>`).join('');
  return `<span class="c-dots" role="img" aria-label="${esc(say)}">${each}${rest > 0 ? `<em>+${rest}</em>` : ''}</span>`;
}

// 总计划一项画成哪种：问答台上在等你的那段是橙的（和它的「进度」一个样），别的照做完、在做、没做
const stOf = (p) => (p.you ? 'you' : p.st);

function card(model, g) {
  const w = g.waits[0], plan = g.plan.length ? `<span class="c-ring">${ring({ plan: g.plan.map((p) => ({ s: stOf(p) })) }, 40)}</span>` : '';
  const count = g.waits.length > 1 ? `<em class="tag c-n">${g.waits.length} 件</em>` : '';
  const risk = w?.高危 ? '<em class="tag risk">高危</em>' : '';
  return `<article class="card" data-key="${esc(g.id)}" data-id="${esc(g.id)}" data-state="${CARD_ST[g.state]}">
    <button class="c-open" aria-label="${esc(`${g.floor} ${g.name}，${g.stateText}。打开看这个项目`)}"></button>
    <header class="c-top"><span class="fl">${g.floor}</span><span class="c-name"><b>${esc(g.name)}</b>${dots(model, g)}</span>${plan}</header>
    <div class="c-now"><b>${count}${risk}${esc(w ? w.问 : g.now)}</b></div>
  </article>`;
}

// 一栏里的先后：在等你按那一叠的顺序（急的在前）；在岗按楼层从高到低（定死不动，卡片不乱跳）
// 标题上的数带「组」：上面「今天」里数的是件和人，不写单位两个「在岗」对不上
function column(model, id, name, gs, none) {
  const open = `<section class="col" data-key="${id}" data-col="${id}"`;
  const zero = none.unknown ? '' : '<span class="n" data-zero>0</span>';
  if (!gs.length) return `${open} data-empty><h3><b>${name}</b>${zero}${noneHtml(none)}</h3></section>`;
  const cards = gs.map((g) => card(model, g)).join('');
  return `${open}><h3><b>${name}</b><span class="n">${gs.length} 组</span></h3><div class="cards">${cards}</div></section>`;
}

function news(model) {
  const items = model.news.map((f) => `<li data-key="${esc(`${f.at}${f.name}${f.text}`)}" data-kind="${f.kind}"
    title="${esc(`${f.floor} ${f.name}：${f.text}`)}"><i class="dot" aria-hidden="true"></i>
    <b>${esc(f.name)}<small>${f.floor}</small></b><time>${ago(f.at)}</time><span class="tx">${esc(f.text)}</span></li>`);
  const quiet = model.link === 'wait' ? unjoined : { text: '还没有动静' };
  if (!items.length) return `<section class="col recent" data-key="news" data-empty><h3><b>刚刚</b>${noneHtml(quiet)}</h3></section>`;
  return `<section class="col recent" data-key="news"><h3><b>刚刚</b></h3><ul class="news">${items.join('')}</ul></section>`;
}

const banner = (link) => (link === 'ok' ? '' : `<p class="pb-link" data-key="link" data-link="${link}">${HEED}<span>${LINK_TEXT[link]}</span></p>`);

function overview(model) {
  const order = new Map(model.waits.map((w, k) => [w.group, k]).reverse()); // 一组取它排得最前的那件
  const you = model.groups.filter((g) => g.state === 'need').sort((a, b) => order.get(a.id) - order.get(b.id));
  const on = model.groups.filter((g) => g.state !== 'need').reverse();
  // 停住了的单提出来一栏（多半要去看一眼），没有就整栏不出现。「在岗」里的先后按楼层定死、不按忙闲再分，不然卡片来回跳
  const stuck = on.filter((g) => g.stateText === '停住了'), rest = on.filter((g) => !stuck.includes(g));
  const nobody = model.link === 'wait' ? unjoined : { text: stuck.length ? '别的没有人' : '现在没有人' };
  const onColumn = (stuck.length ? column(model, 'stuck', '停住了', stuck, {}) : '') + column(model, 'on', '在岗', rest, nobody);
  return `${banner(model.link)}${brief(model.today)}
    <div class="cols" data-key="cols">${column(model, 'you', '在等你', you, youNone(model.link))}${onColumn}</div>
    ${news(model)}`;
}

// 没切成的那句话写在点过的那一行底下。同一个人可能两处都有按钮；点过的是「在等你」那行、那件又还在，就写那儿，别的写在他自己那行
function miss(g, name, row, { jumps, clicked }) {
  const why = jumps.failed(name), at = clicked.get(name) === 'need' && g.waits.some((w) => w.去 === name) ? 'need' : 'pp';
  return why && at === row ? `<span class="pp-miss" role="alert">${esc(why)}</span>` : '';
}

// 问答台上问你的：「查看」。停在终端里等你点头的（带「去」）：这里答不了，切得过去才露「切过去」
function needs(g, ctx) {
  if (!g.waits.length) return '';
  const row = (w) => {
    const to = w.去 && g.people.find((p) => p.name === w.去)?.canGo ? w.去 : null;
    const act = to ? goButton('go', ctx.jumps.going(to), ` data-to="${esc(to)}"`) : w.去 ? '' : `<button class="go" data-look="${w.号}">查看</button>`;
    return `<div class="pb-row pb-need" data-key="${w.号}"${w.高危 ? ' data-risk' : ''}>
    <span class="pb-mk">${HEED}</span>
    <span class="pb-tx"><small><span>${w.高危 ? '<em class="tag risk">高危</em>' : ''}${esc(w.谁)} ${w.去 ? '等你点头' : '在等你'}</span>
      <time>${ago(w.从)}</time></small>
      <b>${esc(w.问)}</b></span>${act}${w.去 ? miss(g, w.去, 'need', ctx) : ''}</div>`;
  };
  return `<section class="pb-waits" data-key="waits">${g.waits.map(row).join('')}</section>`;
}

function planRows(g) {
  if (!g.plan.length) return '<p class="pb-none">这个项目还没有总计划</p>';
  const mark = { done: () => CHECK, doing: () => '<i></i>', you: () => '<i></i>', todo: (i) => i + 1 };
  return `<ol>${g.plan.map((p, i) => `<li class="pb-row pb-it" data-key="${esc(p.t)}" data-s="${stOf(p)}"><span class="pb-mk">${mark[stOf(p)](i)}</span>
    <span class="pb-tx"><b>${esc(p.t)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</span>
    <span class="pb-r">${p.you ? `等你 ${p.you} 件` : `${p.n}/${p.total} 件`}</span></li>`).join('')}</ol>`;
}

// live：这一组看得出忙闲、或者有人切得过去。右边那一栏要写得下「在忙 · 12 分钟」，「在做」就另起一行铺满整宽（真数据.css）
function person(g, p, open, ctx) {
  const k = `${g.id}/${p.name}`, { see, live, jumps } = ctx;
  const right = `<span class="pb-r">${esc(see ? 多久了(p) : p.text)}</span>`;
  const go = p.canGo ? goButton('pp-go', jumps.going(p.name), ` data-to="${esc(p.name)}"`) : '';
  const marks = `${live ? ' data-live' : ''}${see && p.st === 'duty' ? ' data-hollow' : ''}`;
  return `<li class="pb-row pb-pp" data-key="${esc(p.name)}" data-status="${p.st}"${marks}><span class="pb-mk"><i></i></span>
    <span class="pb-tx"><b>${esc(p.name)}${p.lead ? '<em>组长</em>' : ''}</b>${p.tool ? `<small>${esc(p.tool)}</small>` : ''}
      ${p.why ? `<span class="pp-why">${esc(p.why)}</span>` : ''}
      <span class="pp-do"${open ? ' data-open' : ''}>${esc(p.doing)}</span><button class="pp-more" data-more="${esc(k)}">${open ? '收起' : '展开全部'}</button></span>
    ${go ? `<span class="pp-side">${right}${go}</span>` : right}${miss(g, p.name, 'pp', ctx)}</li>`;
}

function detail(model, g, expanded, ways) {
  const see = seen(model, g), ctx = { ...ways, see, live: see || g.people.some((p) => p.canGo) };
  const done = g.plan.filter((p) => p.st === 'done').length;
  const part = (p) => (p.st === 'done' ? '' : ` style="--p:${(p.step / p.steps).toFixed(3)}"`); // 做到几分之几
  const track = g.plan.map((p) => `<i data-s="${stOf(p)}"${part(p)}></i>`).join('');
  const sec = (id, name, n, body) => `<section class="pb-sec" data-key="${id}" data-sec="${id}">${head(name, n)}${body}</section>`;
  const decided = g.decided.map((d) => `<li data-key="${d.号}"><time>${day(d.时间, { clock: true })}</time>
    <span title="${esc(d.话)}">${esc(d.话)}</span></li>`).join('');
  const recent = g.recent.map((r) => `<li class="pb-row pb-news" data-key="${esc(r.t)}"><span class="pb-mk"><i></i></span>
    <span class="pb-tx"><span>${esc(r.t)}</span></span><span class="pb-r">${day(r.at)}</span></li>`).join('');
  const progress = `<div class="pb-prog"><span>总计划</span><span><b>${done}</b> / ${g.plan.length} 项做完</span></div>
      <div class="track" aria-hidden="true">${track}</div>`;
  return `${banner(model.link)}<nav class="pb-nav" data-key="nav"><button class="back" data-back>← 全部 ${model.groups.length} 组</button></nav>
    <header class="pb-head" data-key="head"><small>${[g.floor, g.line === '没分类' ? '' : esc(g.line), `${ago(g.lastMove)}有动静`]
      .filter(Boolean).join(' · ')}</small>
      <h2>${esc(g.name)}<span class="st" data-state="${g.tone}">${g.stateText}</span></h2>
      ${g.plan.length ? progress : ''}
    </header>
    ${needs(g, ctx)}
    ${sec('plan', '总计划', g.plan.length, planRows(g))}
    ${sec('people', '谁在做', g.people.length, `<ul>${g.people.map((p) => person(g, p, expanded.has(`${g.id}/${p.name}`), ctx)).join('')}</ul>`)}
    ${decided ? sec('decided', '最近定过的事', null, `<ul class="pb-dec">${decided}</ul>`) : ''}
    ${recent ? sec('recent', '最近做好的', null, `<ul>${recent}</ul>`) : ''}
    <a class="pb-go" data-key="go" href="../../../办公楼/office.html#${encodeURIComponent(g.name)}" target="_top">去 ${g.floor} 看看 →</a>`;
}

export function createLiveSide(el, model, { onSelect, onLook, onHover, onGo, jumps }) {
  let id = null, hoverId = null;
  const expanded = new Set(); // 哪几个人的「在做」展开着
  const ways = { jumps, clicked: new Map() }; // clicked：名字 → 最后一次是在哪一行点的「切过去」
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function render() {
    const g = id && model.byId(id);
    const before = new Map([...el.querySelectorAll('.card')].map((c) => [c.dataset.id, c.getBoundingClientRect()]));
    morph(el, g ? detail(model, g, expanded, ways) : overview(model));
    el.dataset.mode = g ? 'group' : 'all';
    // 「在做」放得下就不要「展开」
    for (const li of el.querySelectorAll('.pb-pp')) {
      const tx = li.querySelector('.pp-do');
      li.classList.toggle('over', !tx.hasAttribute('data-open') && tx.scrollHeight > tx.clientHeight + 1);
    }
    // 卡片换栏时从旧位置滑过去；系统里设了「减弱动态效果」的，直接到位
    if (!calm.matches) for (const c of el.querySelectorAll('.card')) {
      const a = before.get(c.dataset.id), b = c.getBoundingClientRect();
      if (a && Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 2) {
        const from = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` };
        c.animate([from, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      }
    }
    if (hoverId && !el.querySelector(`.card[data-id="${CSS.escape(hoverId)}"]`)) hover(null);
  }
  // 鼠标指着（或键盘选到）哪张卡，左边那组的组长会蹦起来
  const hover = (next) => { if (next !== hoverId) { hoverId = next; onHover(next); } };
  el.addEventListener('pointerover', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('pointerleave', () => hover(null));
  el.addEventListener('focusin', (e) => hover(e.target.closest('.card')?.dataset.id ?? null));
  el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) hover(null); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) return onSelect(null);
    const go = e.target.closest('[data-go]');
    if (go) { // 正在切的时候再点不算
      if (go.getAttribute('aria-busy') === 'true') return;
      ways.clicked.set(go.dataset.to, go.closest('.pb-need') ? 'need' : 'pp');
      return onGo(go.dataset.to);
    }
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
    get current() { return id; },
  };
}
