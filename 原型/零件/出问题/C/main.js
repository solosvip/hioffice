// C 坏了多久：横着是最近两周，和「长河」一样「现在」在右边。一条从坏的那天一直拖到现在，越长是越久没人管；叉是没成的那几回
import { 现在 } from '../共用/样例.js';
import { 开, 复制钮 } from '../共用/壳.js';
import { 大概多久, esc } from '../../共用/写法.js';
import { beijing } from '../../../办公楼/office/feed.js';
import { 头像 } from '../../共用/头像.js';

const 日 = 864e5, 几天 = 14, 起 = 现在 - 几天 * 日, 位 = (t) => (Math.max(0, t - 起) / (几天 * 日)) * 100;
const 零点们 = Array.from({ length: 几天 }, (_, i) => 现在 - ((现在 + 8 * 36e5) % 日) - (几天 - 1 - i) * 日);
const 轴 = () => 零点们.filter((t) => 位(t) < 88).map((t) => { // 挨着「现在」的那天不写，免得挤在一起
  const d = beijing(t); return `<span style="left:${位(t)}%"><b>${d.日}</b>${d.周}</span>`;
}).join('');
开(({ 毛病 }) => `<div class="card time"><div class="row head"><span></span><div class="axis">${轴()}<em>现在</em></div><span></span></div>
  ${毛病.map((x, i) => `<div class="row" data-s="${x.态}"><div class="who"><img src="${头像(x.样子, { px: 40, 状态: 'idle' })}" width="40" height="40" alt="">
      <div><h3>${esc(x.名)}</h3><p class="kind">${x.类}</p></div></div>
    <div class="track">${零点们.map((t) => `<i class="day" style="left:${位(t)}%"></i>`).join('')}
      <div class="bar" style="left:${位(x.从)}%"></div>${(x.几次 ?? []).map((t) => `<i class="miss" style="left:${位(t)}%" title="这回没成"></i>`).join('')}
      <p class="what" ${位(x.从) > 50 ? 'data-end' : `style="left:${位(x.从)}%"`}><b>${esc(x.怎样)}</b>${esc(x.话)}</p></div>
    <div class="do"><span class="age">${大概多久(现在 - x.从)}</span>${复制钮(i)}</div></div>`).join('')
  || '<p class="none">最近两周里出过的毛病都修好了</p>'}</div>`);
