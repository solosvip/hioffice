// A 日记本：每天自动写成一页。左边是大日期、一句话小结和最近两周的日历，右边像报纸一样按项目分章
import { 天们, 现在, 上次看, 新的, 最后, 按项目, 时分, 多久, 哪天, esc } from '../共用/样例.js';
import { 头像 } from '../../共用/头像.js';

const 先露几件 = 3;
const root = document.getElementById('root');
let 第几天 = 0, 只看新的 = false;
const 摊开 = new Set();

const 深浅 = (n) => (n === 0 ? 0 : n <= 10 ? 1 : n <= 25 ? 2 : n <= 40 ? 3 : 4);

function 日历() {
  const 全 = [...天们].reverse(), 空几格 = '一二三四五六日'.indexOf(全[0].周);
  const 格 = 全.map((天) => {
    const i = 天们.indexOf(天), n = 天.件.filter((x) => x.做完于).length;
    return `<button class="day num" data-day="${i}" data-n="${深浅(n)}" aria-pressed="${i === 第几天}"
      aria-label="${天.月} 月 ${天.日} 日，做成 ${n} 件">${天.日}</button>`;
  }).join('');
  return `<div class="cal"><div class="wk" aria-hidden="true">${[...'一二三四五六日'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="days">${'<i></i>'.repeat(空几格)}${格}</div>
    <div class="key" aria-hidden="true"><span>做成得少</span>${[0, 1, 2, 3, 4].map((n) => `<i data-n="${n}"></i>`).join('')}<span>多</span></div></div>`;
}

function 小结(天) {
  const 件 = 天.件, 答 = 件.filter((x) => x.答于), 成 = 件.filter((x) => x.做完于);
  if (!件.length) return '<p class="sum">这天没有动静。</p>';
  const 久 = 答.reduce((a, x) => (x.答于 - x.问于 > (a ? a.答于 - a.问于 : 0) ? x : a), null);
  return `<p class="sum">你定了 <b class="num">${答.length}</b> 件事，<br>它们做成了 <b class="num">${成.length}</b> 件。</p>
    ${久 ? `<p class="sub">等你最久的是${esc(久.项目)}，等了 ${多久(久.答于 - 久.问于)}。</p>` : ''}`;
}

function 一条(x) {
  const 态 = x.做完于 ? (新的(x) ? 'new' : 'done') : x.答于 ? 'doing' : 'wait';
  const 话 = x.做完于 ? x.话 : x.问;
  const 注 = x.做完于 ? `你选了「${esc(x.答)}」` : x.答于 ? `你选了「${esc(x.答)}」，正在做` : `在等你，等了 ${多久(现在 - x.问于)}`;
  return `<li data-st="${态}"><time class="num">${时分(最后(x))}</time><div><p>${esc(话)}</p><small>${注}</small></div></li>`;
}

function 一章(g) {
  const 开 = 摊开.has(g.项目), 露 = 开 ? g.件 : g.件.slice(0, 先露几件), 还有 = g.件.length - 先露几件;
  const 数 = [g.做完 && `做成 ${g.做完}`, g.在做 && `在做 ${g.在做}`, g.等你 && `等你 ${g.等你}`].filter(Boolean).join(' · ');
  return `<section class="chap"><header><img class="face" src="${头像(g.组长, { px: 40 })}" width="40" height="40" alt="">
      <h3>${esc(g.项目)}</h3><span class="fl num">${g.楼}F</span><span class="cnt">${数}</span></header>
    <ol>${露.map(一条).join('')}</ol>
    ${还有 > 0 ? `<button class="more" data-more="${esc(g.项目)}" aria-expanded="${开}">${开 ? '收起' : `还有 ${还有} 件`}
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>` : ''}</section>`;
}

function 分两栏(章) { // 一章不拆开；哪栏短就放哪栏，两栏差不多长
  const 栏 = [[], []], 高 = [0, 0];
  for (const g of 章) {
    const 去 = 高[0] <= 高[1] ? 0 : 1;
    栏[去].push(g); 高[去] += 1.4 + (摊开.has(g.项目) ? g.件.length : Math.min(g.件.length, 先露几件));
  }
  return 栏.map((们) => `<div class="col">${们.map(一章).join('')}</div>`).join('');
}

function 画() {
  const 天 = 天们[第几天], 新 = 天.件.filter(新的), 件 = 只看新的 ? 新 : 天.件, 章 = 按项目(件);
  root.innerHTML = `<div class="book">
    <aside><div class="date"><b class="num">${天.日}</b><div><span>${天.月} 月</span><span>周${天.周}</span></div></div>
      ${小结(天)}${日历()}</aside>
    <article><header class="top"><h2>${哪天(天)}</h2>
      ${第几天 === 0 && 新.length ? `<p>你 ${时分(上次看)} 看过之后，又做成了 ${新.length} 件</p>
        <button class="pill" id="fresh" aria-pressed="${只看新的}">只看新的</button>` : ''}</header>
      ${章.length ? `<div class="cols">${分两栏(章)}</div>` : '<p class="none">这天没有哪个 AI 问过你，也没有做成的事。</p>'}</article></div>`;
}

root.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const 停在 = b.dataset.day != null ? `[data-day="${b.dataset.day}"]` : b.dataset.more ? `[data-more="${b.dataset.more}"]` : '#fresh';
  if (b.dataset.day != null) { 第几天 = +b.dataset.day; 只看新的 = false; 摊开.clear(); }
  else if (b.dataset.more) { if (!摊开.delete(b.dataset.more)) 摊开.add(b.dataset.more); }
  else 只看新的 = !只看新的;
  画();
  root.querySelector(停在)?.focus({ preventScroll: true });
});
画();
