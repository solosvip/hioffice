// 三个方案一样的几句话：离下一次还有多久、上一次是哪天几点、顶上总结
import { beijing } from '../../../办公楼/office/feed.js';
import { 多久, 大概多久, 时分, esc } from '../../共用/写法.js';
import { 定点, 常跑, 一直, 现在, 今天 } from './样例.js';

const 日 = 864e5;
export const 几时 = (t) => 时分(t).replace(/^0/, ''); // 3:00，不写 03:00
export const 哪天 = (t) => ({ '-1': '昨天', 0: '今天', 1: '明天' }[Math.floor((t - 今天) / 日)] ?? `周${beijing(t).周}`);
export const 还有 = (t) => (t - 现在 < 日 ? 多久(t - 现在) : 大概多久(t - 现在)); // 「3 小时 50 分」「4 天」
export const 在今天 = (t) => t >= 今天 && t < 今天 + 日;
export function 顶() { // 今天该跑的跑了几样、没成的是谁、下一个是谁
  const 该 = 定点.filter((x) => 在今天(x.上.时) || 在今天(x.下)), 跑了 = 该.filter((x) => 在今天(x.上.时)), 坏 = [...定点, ...常跑].filter((x) => !x.上.成);
  const 下 = [...定点].sort((a, b) => a.下 - b.下)[0];
  return `<header class="top"><h2>定时任务</h2><p class="sum"><span>今天定点的 ${该.length} 样，跑完 ${跑了.length} 样；下一个${哪天(下.下)} ${几时(下.下)}「${esc(下.名)}」</span>`
    + `${坏.length ? `<b>${坏.map((x) => esc(x.名)).join('、')} 上回没成</b>` : ''}</p></header>`;
}
export const 都在跑 = [...常跑.map((x) => ({ ...x, 说法: `每 ${x.隔} 分钟`, 好: x.上.成 })), ...一直.map((x) => ({ ...x, 说法: '一直开着' }))];
