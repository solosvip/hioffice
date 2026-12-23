// 几点、多久、哪天怎么写，和一天里你离开的几段怎么算。样例和真数据都用这一份，一律北京时间。
import { beijing } from '../../办公楼/office/feed.js';

export const 分 = 6e4, 时 = 36e5, 日 = 864e5;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 一块顶上那句总结，一截一个框：窄了整截换到下一行，只在「；」后面折（题头.css 的 .bit）
export const 断句 = (话) => 话.split(/(?<=；)/).map((x) => `<span class="bit">${esc(x)}</span>`).join('');
export const 零点 = (t) => Math.floor((t + 8 * 时) / 日) * 日 - 8 * 时; // 那一刻所在的那天，北京时间零点
export const 时分 = (t) => beijing(t).时分;
export const 最后 = (x) => x.做完于 ?? x.答于 ?? x.问于;
export const 叫哪天 = (天, 今天) => ({ 0: '今天', 1: '昨天', 2: '前天' }[今天.日序 - 天.日序] ?? `${天.月} 月 ${天.日} 日`);

export function 多久(毫秒) {
  const m = Math.max(1, Math.round(毫秒 / 分)), h = Math.floor(m / 60);
  if (m < 60) return `${m} 分钟`;
  return h < 24 ? `${h} 小时${m % 60 ? ` ${m % 60} 分` : ''}` : `${Math.floor(h / 24)} 天${h % 24 ? ` ${h % 24} 小时` : ''}`;
}

export function 大概多久(毫秒) { // 只说最大的一个单位，往小了说：「31 分钟」「2 小时」「9 天」
  const m = Math.max(1, Math.floor(毫秒 / 分));
  return m < 60 ? `${m} 分钟` : m < 1440 ? `${Math.floor(m / 60)} 小时` : `${Math.floor(m / 1440)} 天`;
}

export function 几点(t, 现在) { // 不到一天写还有多久（只舍不入，免得说多了来不及用），再远的写北京时间几点
  const m = Math.floor((t - 现在) / 6e4), b = beijing(t), 隔 = b.日序 - beijing(现在).日序;
  if (m < 60) return m < 1 ? '马上' : `${m} 分钟后`;
  if (t - 现在 < 日) return `${Math.floor((t - 现在) / 时)} 小时后`;
  return `${隔 === 1 ? '明天' : 隔 < 7 ? `周${b.周}` : `${b.月} 月 ${b.日} 日`}${隔 < 7 ? ` ${b.时} 点` : ''}`;
}

export const 在那天 = (t, 天) => t != null && t >= 天.零点 && t < 天.零点 + 日;

// 不在(天) → [{ 从, 到 }]：那天两次回答之间隔了一个半小时以上
export function 不在(天) {
  const 答 = 天.件.map((x) => x.答于).filter((t) => 在那天(t, 天)).sort((a, b) => a - b);
  return 答.slice(1).map((到, i) => ({ 从: 答[i], 到 })).filter((x) => x.到 - x.从 > 1.5 * 时);
}
