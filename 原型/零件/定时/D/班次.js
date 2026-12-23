// D 今天的班次：顶上「任务｜脚本」两边（任务是总控替你定的，脚本是电脑上本来就有的），一打开停在「任务」。
// 每一边：今天的河接上发车牌。左边前几天成没成，中间今天跑了没有，右边翻牌写下一班；最早的一班在最上面。不看钟点的收成下面的小卡。
// 总控定的那几条能点开，底下抽出一张票（票.js）。一件任务都没有时摆三行淡的样例（样例行.js），点一行把那句话交给外面
import { 日, 时分, 零点, 断句, esc } from '../../共用/写法.js';
import { beijing } from '../../../办公楼/office/feed.js';
import { 拨片 } from '../../共用/拨片.js';
import { 两边, 几列, 几时, 分开, 副, 哪天, 图说, 坏了, 总结, 要管, 还有 } from './说.js';
import { 开合, 票 } from './票.js';
import { 样子们, 样例河 } from './样例行.js';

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

// 一边的全部：总结那句、河、小卡；任务那边空着就摆样例（问不着系统时不摆：那是不知道有没有）
function 一边(料, 们, 边, 开着) {
  const 今天 = 零点(料.现在), 位 = ((料.现在 - 今天) / 日) * 100, { 定, 散 } = 分开(们), { 话, 坏 } = 总结(们, 料.现在, 料.说, 边);
  return `<p class="sum"><span>${断句(话)}</span>${坏 ? `<b>${esc(坏)}</b>` : ''}</p>
    ${定.length ? `<div class="card river">${表头(料, 位)}<ol style="--now:${位}%">${定.map((x, i) => 行(x, 料, 今天, i, 开着.has(x.号))).join('')}</ol></div>` : ''}
    ${散.length ? `<ul class="bus" style="--cols:${几列(散.length)}">${散.map((x) => 小卡(x, 料)).join('')}</ul>` : ''}
    ${边 === '任务' && !们.length && 料.读到 !== false ? 样例河(表头(料, 位), 位) : ''}`;
}

export function 班次(根, { 说一句 } = {}) {
  let 上次 = '', 手上 = { 们: [], 现在: 0 }, 现 = '任务';
  根.innerHTML = '<header class="top"><h2>定时</h2><div></div></header><div class="stage"><div class="body"></div></div>';
  const 台 = 根.querySelector('.stage'), 身 = 台.firstElementChild;
  const 片 = 拨片(根.querySelector('.top > div'), { 名: '看定时任务还是定时脚本', 两边: ['任务', '脚本'], 换: (边) => { 现 = 边; 换边(); } });
  const 开着 = 开合(根, (号) => 票(手上.们.find((x) => x.号 === 号), 手上.现在));
  根.addEventListener('click', (e) => { const 钮 = e.target.closest('[data-eg]'); if (钮) 说一句?.(样子们[钮.dataset.eg].句); });
  // 「现在」那块牌子盖到的钟点先藏起来。排得越窄挨得越近，所以量着来，不按几成算
  const 让位 = () => {
    const r = (e) => e.getBoundingClientRect(), 牌 = 身.querySelector('.head em');
    if (牌) for (const 点 of 身.querySelectorAll('.head .day span')) 点.classList.toggle('under', r(点).right > r(牌).left - 4 && r(点).left < r(牌).right + 4);
  };
  new ResizeObserver(让位).observe(根);
  const 画 = () => {
    const 分好 = 两边(手上.们);
    片.记数([分好.任务, 分好.脚本].map((们) => 们.filter(要管).length));
    const 新 = 一边(手上, 分好[现], 现, 开着);
    if (新 === 上次) return;
    身.classList.toggle('still', 上次.includes('card river')); // 头一回翻牌，往后每分钟换字不再翻
    const 焦点 = document.activeElement?.dataset?.key; // 每分钟重画一次，键盘停在哪颗按钮上还停在哪
    身.innerHTML = 上次 = 新;
    if (焦点) 身.querySelector(`[data-key="${CSS.escape(焦点)}"]`)?.focus({ preventScroll: true });
    让位();
  };
  // 换边：旧的那一层淡掉、新的同时淡进来；新的那一边和头一回进来一样，牌子翻一遍。关了动态效果的直接换
  function 换边() {
    台.querySelector('.ghost')?.remove();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const 旧 = document.createElement('div');
      旧.className = 'body ghost still'; 旧.inert = true; 旧.setAttribute('aria-hidden', 'true');
      旧.append(...身.childNodes);
      旧.addEventListener('animationend', (e) => { if (e.target === 旧) 旧.remove(); });
      台.append(旧);
      身.classList.remove('coming'); void 身.offsetWidth; 身.classList.add('coming');
    }
    上次 = '';
    画();
  }
  return { 换(料) { 手上 = 料; 画(); } };
}
