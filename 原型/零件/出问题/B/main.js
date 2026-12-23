// B 医务室：谁出了毛病，谁就躺在医务室的床上，体温计越高是拖得越久；没有事的时候床都空着，值班的小人在门口站着
import { 现在 } from '../共用/样例.js';
import { 开, 复制钮 } from '../共用/壳.js';
import { 大概多久, esc } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';

const 烧 = (从) => Math.min(1, Math.max(0.16, Math.log2(1 + (现在 - 从) / 36e5) / 8)); // 一小时低烧，十来天到顶
const 躺着 = (x) => `<img src="${头像(x.样子, { px: 80, 状态: 'idle', 转: 0 })}" width="80" height="80" alt=""><i class="towel"></i><i class="quilt"></i>`;
const 床 = (x) => `<div class="room"><div class="bed" ${x ? `style="--c:var(--color-group-${x.样子[1]})"` : ''}><i class="pillow"></i>
    ${x ? 躺着(x) : '<i class="quilt neat"></i>'}</div>
    ${x ? `<span class="heat" title="拖了 ${大概多久(现在 - x.从)}"><i style="height:${Math.round(烧(x.从) * 88)}px"></i></span>` : ''}</div>`;
开(({ 毛病 }) => (毛病.length
  ? `<ul class="ward">${毛病.map((x, i) => `<li class="card" data-s="${x.态}">${床(x)}
      <div class="head"><h3>${esc(x.名)}</h3><span class="age">${大概多久(现在 - x.从)}</span></div>
      <p class="kind">${x.类}</p><p class="what"><b>${esc(x.怎样)}</b>${esc(x.话)}</p>${复制钮(i)}</li>`).join('')}</ul>`
  : `<div class="card empty"><div class="nurse"><img src="${头像(['dango', 'matcha'], { px: 120, 状态: 'done', 转: 0.2 })}" width="120" height="120" alt="">
      <h3>今天没人躺着</h3><p class="kind">谁出了毛病会躺到这里来</p></div>${[0, 1, 2].map(() => 床(null)).join('')}</div>`));
