// 方案 L 的头版：把各组的进度写成一张报纸。版面大小按「多需要你」排：
// 等你的上头条（最新来问的那件最大，其余等你的作要闻），停住的进「停工」栏，在推进的写成简讯，做完的登「完结」。
// 每篇都用整句话讲：在做总计划第几项、为什么做、前面定过什么；总计划写成一串「连载」。右下是三条线的「行情」。
import { LINES, doing, doneCount, lead, members, state, ago, dur, esc } from './data.js';

const DAY = 24 * 60 * 60e3;
const NUM = (i) => (i < 20 ? String.fromCharCode(0x2460 + i) : `(${i + 1})`);
const lineName = (g) => LINES.find((l) => l.id === g.line).name;
const nth = (g) => { const cur = doing(g); return cur ? g.plan.indexOf(cur) + 1 : g.plan.length; };

// 总计划写成连载：做完的打勾，本期加粗，后面的标「待续」
export function serial(g, { short = false } = {}) {
  const cur = doing(g), at = cur ? g.plan.indexOf(cur) : g.plan.length;
  const list = short ? g.plan.filter((_, i) => i >= at - 1 && i <= at + 1) : g.plan;
  const items = list.map((it) => {
    const i = g.plan.indexOf(it);
    return `<span class="ep" data-s="${it.s}">${NUM(i)} ${esc(it.t)}${it.s === 'done' ? ' ✓' : it.s === 'doing' ? '（本期）' : ''}</span>`;
  }).join('<span class="dot"> · </span>');
  return `<p class="serial"><b>本组连载</b>共 ${g.plan.length} 期，已登 ${doneCount(g)} 期：${short && at > 1 ? '… ' : ''}${items}${short && at + 2 < g.plan.length ? ' …' : ''}</p>`;
}

function headline(g) {
  const s = state(g), cur = doing(g);
  if (s === 'you') return `${esc(g.need.who)}：${esc(g.need.what)}`;
  if (s === 'stall') return `${g.floor} ${esc(g.name)} 停工 ${dur(g.last)}`;
  if (s === 'done') return `${g.floor} ${esc(g.name)} 总计划全部完成`;
  return `${g.floor} ${esc(g.name)} 进入第 ${nth(g)} 期「${esc(cur.t)}」`;
}

// 正文：一段讲现在、一段讲前因后果
function body(g) {
  const s = state(g), cur = doing(g), L = lead(g), m = members(g).length, r0 = g.recent[0];
  if (!cur) return `<p>${g.floor}${esc(g.name)}的总计划 ${g.plan.length} 项已经全部做完，组长 ${esc(L.name)} 收尾。</p>`;
  const now = s === 'you'
    ? `本报讯　${g.floor}「${esc(g.name)}」正在做总计划第 ${nth(g)} 项「${esc(cur.t)}」，已经做了 ${dur(cur.since)}。组长 ${esc(L.name)} 带 ${m} 人，现在停下来等你答复。`
    : s === 'stall'
      ? `本报讯　${g.floor}「${esc(g.name)}」做到总计划第 ${nth(g)} 项「${esc(cur.t)}」，已经 ${dur(g.last)}没有新进展。组长 ${esc(L.name)}：${esc(L.doing)}。`
      : `本报讯　${g.floor}「${esc(g.name)}」在做总计划第 ${nth(g)} 项「${esc(cur.t)}」。${r0 ? `${ago(r0.at)}，${esc(r0.who)} 做完「${esc(r0.t)}」。` : ''}`;
  const why = `<p>为什么做这一项：${esc(cur.why)}。${cur.before?.length ? `此前，${cur.before.map(esc).join('；')}。` : ''}</p>`;
  return `<p>${now}</p>${why}`;
}

const stamp = (g, fresh) => (fresh.has(g.id) ? '<span class="stamp">刚刚更新</span>' : '');
const kicker = (label, g) => `<p class="kicker">${label}<span>${g.floor} · ${lineName(g)} · ${esc(g.goal)}</span></p>`;
const open = (g, text, cls = 'hl') => `<button class="${cls}" data-open="${g.id}">${text}</button>`;

function story(g, label, fresh, size) {
  return `<article class="story ${size}" data-id="${g.id}" data-state="${state(g)}">
    ${kicker(label, g)}
    <h2>${open(g, headline(g))}${stamp(g, fresh)}</h2>
    <p class="by">本报记者 ${esc(lead(g).name)} · ${ago(g.last)}发稿</p>
    <div class="txt">${body(g)}</div>${serial(g, { short: size !== 's-lead' })}
    ${open(g, `读全文 · 去 ${g.floor} →`, 'more')}
  </article>`;
}

function brief(g, fresh) {
  const cur = doing(g), r0 = g.recent[0];
  return `<li data-id="${g.id}">${open(g, `<b>${g.floor} ${esc(g.name)}</b>${stamp(g, fresh)}
    <span>第 ${nth(g)}/${g.plan.length} 期「${esc(cur.t)}」。${r0 ? `${esc(r0.who)} ${ago(r0.at)}做完「${esc(r0.t)}」。` : ''}</span>`, 'br')}</li>`;
}

function market(groups, prev) {
  const now = Date.now();
  const rows = LINES.map((l) => {
    const gs = groups.filter((g) => g.line === l.id);
    const done = gs.reduce((a, g) => a + doneCount(g), 0), all = gs.reduce((a, g) => a + g.plan.length, 0);
    const today = gs.reduce((a, g) => a + g.plan.filter((it) => it.s === 'done' && it.at > now - DAY).length, 0);
    const you = gs.filter((g) => state(g) === 'you').length, stall = gs.filter((g) => state(g) === 'stall').length;
    const up = prev.get(l.id) != null && done > prev.get(l.id);
    prev.set(l.id, done);
    return `<tr data-line="${l.id}"${up ? ' class="up"' : ''}><th>${l.name}</th><td>${gs.length}</td><td><b>${done}</b>/${all}</td>
      <td class="chg">${today ? `▲${today}` : '—'}</td><td>${you ? `${you} 等你` : ''}${you && stall ? ' ' : ''}${stall ? `${stall} 停工` : ''}${!you && !stall ? '平稳' : ''}</td></tr>`;
  }).join('');
  return `<section class="market"><h3>三条线行情</h3>
    <table><thead><tr><th>线</th><th>组</th><th>已做完</th><th>24 小时</th><th>要你管</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">已做完＝总计划里做完的项数；▲ 是 24 小时里新做完的。</p></section>`;
}

// 头版：按版面位置分好组，再拼成 HTML
export function frontHtml(groups, { fresh, prev, edition, updated }) {
  const by = (s) => groups.filter((g) => state(g) === s);
  const you = by('you').sort((a, b) => (b.needAt ?? 0) - (a.needAt ?? 0));
  const moving = by('move').sort((a, b) => b.last - a.last);
  const top = you[0] ?? moving.shift();
  const rest = you.slice(1), stall = by('stall'), done = by('done');
  const d = new Date(), wk = '日一二三四五六'[d.getDay()];
  const hm = (t) => new Date(t).toTimeString().slice(0, 5);
  const todayDone = groups.reduce((a, g) => a + g.plan.filter((it) => it.s === 'done' && it.at > Date.now() - DAY).length, 0);
  return `<header class="mast">
      <p class="m-top"><span>${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日　星期${wk}</span><span>本报 ${hm(updated)} 更新 · 今日第 ${edition} 版</span></p>
      <h1>进度日报</h1>
      <p class="m-bot"><span>${groups.length} 组 · ${LINES.length} 条线</span><span class="you">${you.length} 组等你</span><span>${stall.length} 组停工</span><span>24 小时做完 ${todayDone} 项</span></p>
    </header>
    <section class="front">
      <div class="lead">${top ? story(top, you.length ? '头条 · 等你' : '头条', fresh, 's-lead') : ''}
        ${rest.length ? `<div class="second">${rest.map((g) => story(g, '要闻 · 也在等你', fresh, 's-mid')).join('')}</div>` : ''}</div>
      <aside class="side">
        ${market(groups, prev)}
        ${stall.length ? `<section class="stalls"><h3>停工</h3>${stall.map((g) => story(g, '停工', fresh, 's-small')).join('')}</section>` : ''}
        ${done.length ? `<section class="fin"><h3>完结</h3><ul>${done.map((g) => `<li>${open(g, `<b>${g.floor} ${esc(g.name)}</b> 连载 ${g.plan.length} 期全部登完`, 'br')}</li>`).join('')}</ul></section>` : ''}
      </aside>
      <section class="briefs"><h3>简讯 · 在自己推进</h3><ul>${moving.map((g) => brief(g, fresh)).join('')}</ul></section>
    </section>`;
}
