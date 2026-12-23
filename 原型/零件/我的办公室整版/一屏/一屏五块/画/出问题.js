// 出问题了（小样）：最要紧的几样，每样一个小人拖着一条绳，从坏的那天一直拖到「现在」那条线上，越长越久没人管。
// 画({ 行们, 好着, 现在 }, { 最多 }, 头) → 网页；行们、现在和完整那块（出问题/C）要的一样，好着 是另外几样没毛病；
//   最多画几样，剩的写在底下；头(样子, px) 给一张小人照片
// 小图(料, 头) → 只剩名字和一句话时，左边放最要紧那样的小人
import { 图标 } from '../../../../共用/图标.js';
import { 大概多久, esc, 日 } from '../../../../共用/写法.js';

const 几天 = 14, 没事的人 = ['dango', 'matcha'];
const 位 = (t, 现在) => Math.round(Math.max(0, Math.min(1, 1 - (现在 - t) / (几天 * 日))) * 1000) / 1000; // 0 是两周前，1 是现在
const 谁 = (x, 头, px) => (x.类 === 'AI 额度' ? 图标(x) : 头(x.样子, px));

const 一样 = (x, 现在, 头, i) => {
  const 叉 = (x.几次 ?? []).slice(1).map((t) => `<u style="--at:${位(t, 现在)}"></u>`).join(''); // 头一回没成的那一下就是小人站的地方
  return `<li data-s="${x.急 ? 'bad' : 'warn'}" style="--at:${位(x.从, 现在)};--i:${i}">
    <b>${esc(x.名)}</b><small>${esc(x.怎样)}</small><em>${大概多久(现在 - x.从)}</em>
    <div class="rope"><i></i>${叉}<span class="who">${谁(x, 头, 32)}</span></div></li>`;
};

export function 画({ 行们, 好着, 现在 }, { 最多 }, 头) {
  if (!行们.length) { // 一样都没看到，不能说都好着
    const [句, 补] = 好着 ? ['都好着', `看着 ${好着} 样，一分钟看一遍`] : ['还没读到', '等看板拿到数'];
    return `<div class="calm">${头(没事的人, 48)}<p><b>${句}</b><small>${补}</small></p></div>`;
  }
  const 还有 = 行们.length - 最多;
  return `<ol class="drag">${行们.slice(0, 最多).map((x, i) => 一样(x, 现在, 头, i)).join('')}</ol>
    <p class="foot"><span>两周前</span><span>${还有 > 0 ? `还有 ${还有} 样` : ''}</span><span>现在</span></p>`;
}

export const 小图 = ({ 行们 }, 头) => (行们.length ? 谁(行们[0], 头, 40) : 头(没事的人, 40));
