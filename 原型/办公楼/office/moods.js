// 一个人这会儿怎样：快照「人」里的 状态 → 小人的神态（figure.js、badge.js 认的那几种）、圆点的颜色、写出来的字。
// 楼层页、会场、侧栏都照这一份，不各写各的。duty 是「在岗」：看不出忙不忙（不是 Claude Code 的窗口，或者它没答上来），小人安静坐着、头顶不挂牌子
const MOODS = {
  等准: ['waiting', '等你点头'], 等你: ['waiting', '等你'], 停住: ['error', '停住了'],
  在忙: ['working', '在忙'], 刚忙完: ['done', '刚忙完'], 闲着: ['idle', '闲着'], 在岗: ['duty', '在岗'],
};

// p 是快照里的一个人 → { st: 神态和圆点, text: 写出来的字 }；没见过的状态当在岗
export function moodOf(p) {
  const [st, text] = MOODS[p.状态] ?? MOODS.在岗;
  return { st, text };
}

// 快照说「等你」，问着的事却已经撤下了（刚交上去快照还没跟上，或者看不到问答台）：退回它本来忙不忙
export const calmed = (p) => (p.忙 === true ? '在忙' : p.忙 === false ? '闲着' : '在岗');

// 几个人里忙着几个：{ busy, known }；known 是看得出忙不忙的有几个，一个都看不出时别写「0 个在忙」
export function busyOf(people) {
  const known = people.filter((p) => p.忙 !== null && p.忙 !== undefined);
  return { busy: known.filter((p) => p.忙).length, known: known.length };
}
