// 小工具：时间怎么写、文字转义、楼层号
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
export const hm = (t) => { const d = new Date(t); return `${d.getHours()}:${pad(d.getMinutes())}`; };
// 多久以前：等了多久、出事多久了
export function ago(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  return h < 6 ? `${h} 小时${m % 60 ? ` ${m % 60} 分` : ''}` : `今天 ${hm(t)}`;
}
export const floorOf = (floors, id) => floors.find((f) => f.id === id) ?? null;
// 楼层号小黑块（12F）；没有楼层的（全局的事）写「全局」
export const floorTag = (floors, id) => `<i class="fl">${esc(floorOf(floors, id)?.label ?? '全局')}</i>`;
