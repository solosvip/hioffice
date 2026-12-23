// D 今天的班次：今天的河接上发车牌。左边前几天成没成，中间今天跑了没有，右边翻牌写下一班；最早的一班在最上面。不看钟点的收成下面的小卡。
// 总控定的那几条能点开，底下抽出一张票（票.js）
import { 日, 时分, 零点, 断句, esc } from '../../共用/写法.js';
import { beijing } from '../../../办公楼/office/feed.js';
import { 几列, 几时, 分开, 副, 哪天, 图说, 坏了, 总结, 要管, 还有 } from './说.js';
import { 开合, 票 } from './票.js';

const 方块 = (x, 天, 今天点) => { // 最近没成的那一格才带上日志那句
  const 末坏 = 今天点?.some((p) => p.态 === '坏') ? -1 : x.前几天.lastIndexOf('坏');
  return x.前几天.map((态, i) => `<i data-s="${态}" title="${图说(x, 态, 天[i], i === 末坏)}"></i>`).join('');
};
const 圆点 = (x, 今天) => x.点.map((p) => `<i class="run" data-s="${p.态}" style="left:${((p.时 - 今天) / 日) * 100}%" title="${图说(x, p.态, p.时, true)}">${
  x.点.length > 4 ? '' : `<small>${几时(p.时)}</small>`}</i>`).join('');
const 箭头 = (x, 开) => `<button class="more" data-key="${esc(x.号)}" aria-expanded="${开}" aria-controls="票-${esc(x.号)}"
  aria-label="${esc(x.名)}：最近几回和活单"></button>`;
const 行 = (x, 料, 今天, i, 开) => `<li class="row" style="--i:${i}"${i ? '' : ' data-first'}${要管(x) ? ' data-bad' : ''}${x.自家 ? ` data-号="${esc(x.号)}"` : ''}>
    <div class="who" title="${esc([x.说法, x.干].filter(Boolean).join('，'))}">${x.图}<div><div class="nm"><h3>${esc(x.名)}</h3>${x.自家 ? 箭头(x, 开) : ''}</div>
      <p class="kind">${esc(副(x))}</p></div></div>
    <div class="past">${方块(x, 料.天, x.点)}</div>
    <div class="day"${x.点.length > 4 ? ' data-many' : ''}>${圆点(x, 今天)}</div>
    <div class="next"><span>${哪天(x.下, 料.现在)}</span><time class="flap">${时分(x.下).split(':').map((n) => `<i>${n}</i>`).join('<s>:</s>')}</time>
      <b>${还有(x.下 - 料.现在)}</b></div></li>${x.自家 && 开 ? 票(x, 料.现在) : ''}`;
const 小卡 = (x, 料) => `<li class="card"${坏了(x) ? ' data-bad' : ''} title="${esc(x.干)}">${x.图}<div><h3>${esc(x.名)}</h3>
    <p class="kind">${坏了(x) ? x.态 : esc(x.说法)}</p>
    <div class="past">${方块(x, 料.天)}${x.今天 ? `<i data-s="${x.今天}" title="${图说(x, x.今天, 料.现在, true)}"></i>` : ''}</div></div></li>`;
const 刻度 = [0, 6, 12, 18].map((h) => `<span style="left:${h / 0.24}%">${h}</span>`).join('');
const 表头 = (料, 位) => `<div class="row head"><span></span>
    <div class="past">${料.天.map((t) => `<span><b>${beijing(t).日}</b>${beijing(t).周}</span>`).join('')}</div>
    <div class="day"><b class="today">今天</b>${刻度}
      <em style="left:${位}%">现在</em></div><p class="next">下一班</p></div>`;

export function 班次(根) {
  let 上次 = '', 手上 = { 们: [], 现在: 0 };
  const 开着 = 开合(根, (号) => 票(手上.们.find((x) => x.号 === 号), 手上.现在));
  // 「现在」那块牌子盖到的钟点先藏起来。排得越窄挨得越近，所以量着来，不按几成算
  const 让位 = () => {
    const r = (e) => e.getBoundingClientRect(), 牌 = 根.querySelector('.head em');
    if (牌) for (const 点 of 根.querySelectorAll('.head .day span')) 点.classList.toggle('under', r(点).right > r(牌).left - 4 && r(点).left < r(牌).right + 4);
  };
  new ResizeObserver(让位).observe(根);
  return { 换(料) {
    手上 = 料;
    const 今天 = 零点(料.现在), 位 = ((料.现在 - 今天) / 日) * 100, { 定, 散 } = 分开(料.们), { 话, 坏 } = 总结(料.们, 料.现在, 料.说);
    const 新 = `<header class="top"><h2>定时任务</h2><p class="sum"><span>${断句(话)}</span>${坏 ? `<b>${esc(坏)}</b>` : ''}</p></header>
      ${定.length ? `<div class="card river">${表头(料, 位)}<ol style="--now:${位}%">${定.map((x, i) => 行(x, 料, 今天, i, 开着.has(x.号))).join('')}</ol></div>` : ''}
      ${散.length ? `<ul class="bus" style="--cols:${几列(散.length)}">${散.map((x) => 小卡(x, 料)).join('')}</ul>` : ''}`;
    if (新 === 上次) return;
    根.classList.toggle('still', 上次.includes('card river')); // 头一回翻牌，往后每分钟换字不再翻
    const 焦点 = document.activeElement?.dataset?.key; // 每分钟重画一次，键盘停在哪颗按钮上还停在哪
    根.innerHTML = 上次 = 新;
    if (焦点) 根.querySelector(`[data-key="${CSS.escape(焦点)}"]`)?.focus({ preventScroll: true });
    让位();
  } };
}
