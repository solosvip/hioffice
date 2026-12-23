// A 水箱：一家一个玻璃水箱，水有多高就是还剩多少（下面的大数）；小人浮在水面上。虚线是「今天结束该剩到这」：水在线上面就放心用，掉到线下面就是用快了
import { 家们, 现在 } from '../共用/样例.js';
import { 算, 总说, 百分 } from '../共用/算.js';
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';

const 高 = 232, 波 = 'M0 8 Q 30 0 60 8 T 120 8 T 180 8 T 240 8 T 300 8 T 360 8 T 420 8 T 480 8 T 540 8 T 600 8 V 16 H 0 Z';
const 一箱 = (p) => {
  const 量 = 算(p, 现在), 水 = Math.round((量.剩 / 100) * 高 / 4) * 4, 线 = Math.round(((100 - 量.预算) / 100) * 高);
  const 刻 = p.天数 <= 7 ? Array.from({ length: p.天数 - 1 }, (_, i) => `<i style="bottom:${Math.round(((i + 1) / p.天数) * 高)}px"></i>`).join('') : '';
  const 脸 = 头像(p.样子, { px: 64, 状态: 量.态 === 'over' || 量.态 === 'out' ? 'waiting' : 'done' });
  return `<li class="card" data-s="${量.态}" style="--c:var(--color-group-${p.色})">
    <header><h3>${esc(p.名)}</h3>${p.五时 ? `<span class="five">5 小时 ${百分(p.五时.用)}</span>` : ''}</header>
    <div class="tank" role="img" aria-label="${esc(p.名)}还剩 ${百分(量.剩)}" style="height:${高}px">
      <div class="water" style="height:${水}px"><svg viewBox="0 0 600 16" preserveAspectRatio="none" aria-hidden="true"><path d="${波}"/></svg></div>
      <div class="ticks">${刻}</div>
      ${线 > 8 ? `<div class="line" style="bottom:${线}px"><span>今天到这</span></div>` : ''}
      <img src="${脸}" width="64" height="64" alt="" style="bottom:${Math.max(-8, Math.min(水 - 16, 高 - 60))}px"></div>
    <div class="say"><b class="num">${百分(量.剩)}</b><div><p class="big">${量.大}</p><p class="small">${量.小}</p></div></div></li>`;
};
document.getElementById('root').innerHTML = `<header class="top"><h2>AI 用量</h2><p>${esc(总说(家们, 现在))}</p></header><ul class="tanks">${家们.map(一箱).join('')}</ul>`;
