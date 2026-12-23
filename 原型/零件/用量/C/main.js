// C 小方块：一家一百个方块，一个就是 1%，和「长河」、问答台「进度」同一种看法。实心用掉了，蓝框是今天还能用的，红的是用超了的，灰的留给后面几天
import { 家们, 现在 } from '../共用/样例.js';
import { 算, 总说, 百分 } from '../共用/算.js';
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';

const 名 = { used: '用掉了', today: '今天还能用', over: '用超了', later: '留给后面' };
const 哪种 = (i, 用, 预) => (i < Math.min(用, 预) ? 'used' : i < 用 ? 'over' : i < 预 ? 'today' : 'later');
const 一家 = (p) => {
  const 量 = 算(p, 现在), 用 = Math.round(p.用), 预 = Math.round(量.预算);
  const 块 = Array.from({ length: 100 }, (_, i) => `<i data-t="${哪种(i, 用, 预)}" style="--i:${i}"></i>`).join('');
  return `<li class="card" data-s="${量.态}" style="--c:var(--color-group-${p.色})">
    <header><img src="${头像(p.样子, { px: 40, 状态: 量.态 === 'over' ? 'waiting' : 'done' })}" width="40" height="40" alt="">
      <div><h3>${esc(p.名)}</h3><p class="small">${p.天数 > 7 ? '一个月' : '一周'}一轮</p></div>${p.五时 ? `<span class="five">5 小时 ${百分(p.五时.用)}</span>` : ''}</header>
    <div class="grid" role="img" aria-label="${esc(p.名)}用了 ${百分(p.用)}">${块}</div>
    <p class="big">${量.大}</p><p class="small">还剩 ${百分(量.剩)} · ${量.小}</p></li>`;
};
document.getElementById('root').innerHTML = `<header class="top"><h2>AI 用量</h2><p>${esc(总说(家们, 现在))}</p>
    <ul class="key">${Object.entries(名).map(([t, 话]) => `<li><i data-t="${t}"></i>${话}</li>`).join('')}</ul></header>
  <ul class="four">${家们.map(一家).join('')}</ul>`;
