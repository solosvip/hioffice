// 快照 ↔ 局。几种样子都从同一份快照起步；改完再拼回一份快照，喂给左边那块真会场，小人就当场换座位。
//   从快照(快照) → 局（写法见 楼类.js 开头）
//   到快照(局, 快照, { 全来 }) → 新的一份快照。全来：今天没人的项目也摆一个打瞌睡的小人进去（在会场里直接挪的那种样子要看得到全部）
import { looksOf } from '../../../办公楼/office/feed.js';
import { 没分类 } from './楼类.js';

const 起手三类 = ['项目开发', '探索研究', '知识库'];

function 怎样(g) {
  if (!g) return '没有人在';
  const 几 = (态) => g.人.filter((p) => p.状态 === 态).length, 忙 = 几('在忙');
  const 说 = [g.在等你.length && '有事等你', 几('停住') && '有人停住了', 忙 && `${忙} 个在忙`].filter(Boolean)[0];
  return `${g.人.length} 个人在${说 ? `，${说}` : ''}`;
}

export function 从快照(快照) {
  const 组们 = new Map(快照.组.map((g) => [g.名, g]));
  const 楼们 = Object.entries(快照.楼层表).map(([名, { 楼, 分类 }]) => {
    const g = 组们.get(名), 样 = looksOf(g ?? { 人: [{ 名 }] });
    const 次序 = g ? [...g.人].sort((a, b) => b.组长 - a.组长) : [{ 名 }];
    const [头, ...伴] = 次序.map((p) => 样.get(p.名));
    return { 名, 楼, 类: 分类 === 没分类 ? '' : 分类, 在: !!g, 说: 怎样(g), 能收: !g, 样: 头, 伴 };
  });
  const 类们 = [...new Set([...(快照.分类们 ?? 起手三类), ...楼们.map((x) => x.类).filter(Boolean)])];
  return { 类们, 楼们 };
}

const 打瞌睡 = (x, 时间) => ({
  名: x.名, 现在做: '', 最后动: 时间, 在等你: [], 总计划: [], 定过的事: [], 最近: [], 待试: 0,
  人: [{ 名: x.名, 工具: '', 组长: true, 主控: false, 状态: '闲着', 在做: '', 从: 时间, 话: '', 忙: false, 能去: false }],
});

export function 到快照(局, 快照, { 全来 = false } = {}) {
  const 组们 = new Map(快照.组.map((g) => [g.名, g]));
  const 来的 = 局.楼们.filter((x) => 全来 || 组们.has(x.名));
  return {
    ...快照, 分类们: 局.类们,
    组: 来的.map((x) => ({ ...(组们.get(x.名) ?? 打瞌睡(x, 快照.时间)), 楼: x.楼, 分类: x.类 || 没分类 })).sort((a, b) => b.楼 - a.楼),
    楼层表: Object.fromEntries(局.楼们.map((x) => [x.名, { 楼: x.楼, 分类: x.类 || 没分类 }])),
  };
}
