// B 跑道：一家一条跑道，从上次重置跑到下次重置。小旗是日子走到哪，小人是额度用到哪：小人在旗后面是省着用，跑到旗前面就是用快了
import { 家们, 现在 } from '../共用/样例.js';
import { 算, 总说, 百分 } from '../共用/算.js';
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';

const 一道 = (p) => {
  const 量 = 算(p, 现在), 旗 = 量.预算, 人 = Math.min(100, p.用), 几格 = p.天数 > 7 ? p.天数 / 5 : p.天数;
  const 格 = Array.from({ length: 几格 }, (_, i) => `<i style="left:${(i / 几格) * 100}%;width:${100 / 几格}%"></i>`).join('');
  return `<li data-s="${量.态}" style="--c:var(--color-group-${p.色})">
    <div class="who"><h3>${esc(p.名)}</h3>${p.五时 ? `<span class="five">5 小时 ${百分(p.五时.用)}</span>` : `<span class="small">${p.天数 > 7 ? '按月' : '按周'}</span>`}</div>
    <div class="track" role="img" aria-label="${esc(p.名)}用了 ${百分(p.用)}，到今天该用到 ${百分(旗)}">
      ${格}<div class="run" style="width:${人}%"></div>
      <div class="gap" style="left:${Math.min(人, 旗)}%;width:${Math.abs(旗 - 人)}%"></div>
      <div class="flag${旗 > 88 || 量.态 === 'over' ? ' back' : ''}" style="left:${旗}%"><span>今天</span></div>
      <img src="${头像(p.样子, { px: 56, 状态: 量.态 === 'over' ? 'waiting' : 'working', 转: 0.9 })}" width="56" height="56" alt="" style="left:${人}%"></div>
    <div class="say"><p class="big">${量.大}</p><p class="small">用了 ${百分(p.用)} · ${量.小}</p></div></li>`;
};
document.getElementById('root').innerHTML = `<header class="top"><h2>AI 用量</h2><p>${esc(总说(家们, 现在))}</p></header>
  <ul class="tracks card">${家们.map(一道).join('')}</ul>`;
