// C 坏了多久：横着是最近两周，和「长河」一样「现在」在右边。一条从坏的那天一直拖到现在，越长是越久没人管；叉是没成的那几回。
// 坏多久(root) → { 换({ 行们, 看着, 现在, 说 }) }
//   行们 [{ 类, 名, 小, 急, 从, 几次, 怎样, 话, 办, 图 }]，小是名字下面那行（没有就写类），图是一小段网页（小人或工具图标）；看着 {类: 几样}；说 是照实讲的一句（断开了），没有就不写
import { 总说, 更早的, 哪天几点 } from '../共用/说.js';
import { 大概多久, esc, 日, 零点 } from '../../共用/写法.js';
import { 复制 } from '../../共用/复制.js';
import { 头像 } from '../../共用/头像.js';
import { beijing } from '../../../办公楼/office/feed.js';

const 几天 = 14, 先看几样 = 6, 格 = (几天 * 日) / 1000; // 格：图上看得出挪动的最小一步，约 20 分钟

// 时间 → 横着的百分之几；比两周还早的都在最左边。
// 右边的「现在」一格一格走，所有线同一刻一起挪；照实走的话每条线各挑时候进位，没变的行隔三分钟就要重画一次
function 尺(现在) {
  const 止 = Math.floor(现在 / 格) * 格, 起 = 止 - 几天 * 日, 今天零点 = 零点(现在);
  const 位 = (t) => Math.round((Math.max(起, Math.min(止, t)) - 起) / 格) / 10;
  return { 起, 位, 零点们: Array.from({ length: 几天 }, (_, i) => 今天零点 - (几天 - 1 - i) * 日) };
}

const 轴 = ({ 位, 零点们 }) => 零点们.filter((t) => 位(t) < 88).map((t) => { // 挨着「现在」的那天不写，免得挤在一起
  const d = beijing(t);
  return `<span style="left:${位(t)}%"><b>${d.日}</b>${d.周}</span>`;
}).join('');

function 一行(x, i, 现在, { 起, 位, 零点们 }) {
  const 左 = 位(x.从), 几次 = x.几次 ?? [], 叉 = 几次.filter((t) => t >= 起), 怎样 = x.怎样 + 更早的(几次, 起);
  return `<li class="row" data-s="${x.急 ? 'bad' : 'warn'}">
    <div class="who">${x.图}<div><h3 title="${esc(x.名)}">${esc(x.名)}</h3><p class="kind">${esc(x.小 ?? x.类)}</p></div></div>
    <div class="track"><div class="span" style="--at:${左}%">${零点们.map((t) => `<i class="day" style="left:${位(t)}%"></i>`).join('')}
      <div class="bar"${x.从 < 起 ? ' data-early' : ''} title="从 ${哪天几点(x.从)} 起"></div>
      ${叉.map((t) => `<i class="miss" style="--at:${位(t)}%" title="${哪天几点(t)} 没成"></i>`).join('')}
      <div class="say"><p class="what" title="${esc(x.话)}"><b>${esc(怎样)}</b><span>${esc(x.话)}</span></p></div></div></div>
    <div class="do"><span class="age">${大概多久(现在 - x.从)}</span><button class="pill ask" data-i="${i}">复制给 AI</button></div></li>`;
}

export function 坏多久(root) {
  root.innerHTML = `<header class="top"><h2></h2><p class="sum"></p></header><p class="off" hidden></p>
    <div class="card time"><div class="row head"><span></span><div class="axis"><div class="span"></div><em>现在</em></div><span></span></div>
      <ol class="rows first"></ol><button class="pill more" hidden></button></div>
    <div class="card calm" hidden><img class="face" src="${头像(['dango', 'matcha'], { px: 96, 状态: 'done', 转: 0.2 })}" width="96" height="96" alt="">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12.4l2.8 2.8L16 9.6"/></svg><h3>没有要你管的</h3>
      <p class="kind">出了问题会在这里冒出来，写明从哪天坏的</p></div>`;
  const [题, 总, 停, 表, 天, 们, 多, 静] = ['h2', '.sum', '.off', '.time', '.axis .span', '.rows', '.more', '.calm'].map((x) => root.querySelector(x));
  let 料 = null, 全看 = false, 上回 = [];
  const 画 = () => {
    const { 行们, 看着, 现在, 说 = '' } = 料, 量 = 尺(现在), 露 = 全看 ? 行们 : 行们.slice(0, 先看几样), 知道 = Object.keys(看着).length > 0;
    题.textContent = 行们.length ? '出问题了' : 知道 ? '都好着' : '有没有出问题';
    总.textContent = 总说(看着, 行们);
    停.textContent = 说;
    停.hidden = !说;
    表.hidden = !行们.length;
    静.hidden = !!行们.length || !知道;
    天.innerHTML = 轴(量);
    while (们.children.length > 露.length) { 们.lastElementChild.remove(); 上回.pop(); }
    露.forEach((x, i) => { // 只重画变了的那行：每分钟都会来一次，没变的不动，条不重新拖一遍
      const 样 = 一行(x, i, 现在, 量);
      if (样 === 上回[i]) return;
      if (上回[i]) { 们.classList.remove('first'); 们.children[i].outerHTML = 样; } else 们.insertAdjacentHTML('beforeend', 样);
      上回[i] = 样;
    });
    多.hidden = 行们.length <= 先看几样;
    多.textContent = 全看 ? '收起' : `还有 ${行们.length - 先看几样} 样`;
    多.setAttribute('aria-expanded', 全看);
  };
  root.addEventListener('click', async (e) => {
    if (e.target.closest('.more')) { 全看 = !全看; 画(); return; }
    const 钮 = e.target.closest('.ask');
    if (!钮) return;
    钮.textContent = await 复制(料.行们[钮.dataset.i].办) ? '已复制' : '没复制成';
    setTimeout(() => { 钮.textContent = '复制给 AI'; }, 1600);
  });
  return { 换(新) { 料 = 新; 画(); } };
}
