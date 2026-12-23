// 定时任务（小样）：下一班的翻牌钟，今天几班跑没跑的圆点，底下几行先点上回没成的名，再写接着要跑的。
// 画({ 们, 现在 }, { 几行 }, 头) → 网页；料和完整那块（定时/D）要的一样，头(样子, px) 给一张小人照片
// 小图(料) → 只剩名字和一句话时，左边放一个小翻牌钟
import { 分开, 哪天, 几时, 坏了, 还有 } from '../../../../定时/D/说.js';
import { 日, 时分, 零点, esc } from '../../../../共用/写法.js';

export function 今天几班(们) { // 「今天 5 班，跑了 3 班」
  const 点们 = 分开(们).定.flatMap((x) => x.点), 跑了 = 点们.filter((p) => p.态 === '好' || p.态 === '坏').length;
  return 点们.length ? `今天 ${点们.length} 班，跑了 ${跑了} 班` : 分开(们).定.length ? '今天没有到点要跑的' : '';
}
const 牌 = (t) => `<time class="flap">${时分(t).padStart(5, '0').split(':').map((n) => `<i>${n}</i>`).join('<s>:</s>')}</time>`;

export function 画({ 们, 现在 }, { 几行 }, 头) {
  const { 定, 散 } = 分开(们), 下 = 定[0], 今 = 零点(现在), 位 = (t) => `${Math.round(((t - 今) / 日) * 1000) / 10}%`;
  const 几点 = (t) => { const 天 = 哪天(t, 现在); return `${天 === '今天' ? '' : `${天} `}${几时(t)}`; };
  const 点 = (x) => x.点.map((p) => `<i data-s="${p.态}" style="left:${位(p.时)}"></i>`).join('');
  const 接着 = 定.slice(1).filter((x) => !坏了(x)).map((x) => [x, 几点(x.下), '']);
  const 行 = ([x, 话, 态]) => `<li data-s="${态}">${头(x.样子, 24)}<b>${esc(x.名)}</b><small>${话}</small></li>`;
  const 要写 = [...们.filter(坏了).map((x) => [x, '上回没成', 'bad']), ...接着].slice(0, 几行), 行们 = 要写.length ? `<ul class="then">${要写.map(行).join('')}</ul>` : '';
  if (!下) {
    const 补 = 散.length ? `另外 ${散.length} 样不看钟点，一直在跑` : '建了就会在这里';
    return `<div class="calm">${头(['pill', 'haze'], 48)}<p><b>${散.length ? '没有到点要跑的' : '还没有定时任务'}</b><small>${补}</small></p></div>${行们}`;
  }
  return `<div class="next">${牌(下.下)}<p><b>${esc(下.名)}</b><small>${还有(下.下 - 现在)}后</small></p>${头(下.样子, 48)}</div>
    <div class="rail"><div>${定.map(点).join('')}<u style="left:${位(现在)}"></u></div></div>
    <p class="ticks">${[0, 6, 12, 18, 24].map((h) => `<span style="left:${h / 0.24}%">${h}</span>`).join('')}</p>${行们}`;
}

export const 小图 = ({ 们 }, 头) => { const 下 = 分开(们).定[0]; return 下 ? 牌(下.下) : 头(['pill', 'haze'], 40); };
