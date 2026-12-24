// 点一个小人是去找他：他在问答台上问着你，就打开那件；别的都翻到他在 Rex 里那一格。组长头顶的「!」是替全组举的，他自己没事时，找的就是组里在等你的那个；
// 他自己停住了、停在终端等点头、自己问着你，就找他自己。
// 点之前指着他冒的那一小条（指着.js）、右边「谁在做」那一行，说的都是这一份。只算，不碰网页。g、p 是 真数据.js 给的一组、一个人。
//   找他(g, 名)            → { 看: 事号 } | { 去: 名字 } | {}（切不过去，也没问什么）
//   多久了(p)              → 「在忙 · 12 分钟」；刚忙完的、在岗的、说不准从什么时候起的，只写那几个字
//   指着说(g, 名, going)   → { st 圆点颜色, 名, 说 怎样多久了, 话 为什么停着或问着什么, 点 点一下会怎样 }；没这个人是 null。going(名)：正在切过去吗
import { dur } from './侧栏数据.js';

const 谁 = (g, 名) => g.people.find((p) => p.name === 名);

export function 找他(g, 名) {
  const p = 谁(g, 名), 自己的 = g.waits.filter((w) => w.谁 === 名);
  // 停在终端里那一下更急，排在他问答台上问的前面（快照也这么算）
  for (const w of 自己的.length ? [...自己的].sort((a, b) => !!b.去 - !!a.去) : p?.lead && p.st !== 'error' ? g.waits : []) {
    if (!w.去) return { 看: w.号 };
    if (谁(g, w.去)?.canGo) return { 去: w.去 };
  }
  return p?.canGo ? { 去: 名 } : {};
}

export const 多久了 = (p) => (p.since && !['done', 'duty'].includes(p.st) ? `${p.text} · ${dur(p.since)}` : p.text);

export function 指着说(g, 名, going = () => false) {
  const p = 谁(g, 名);
  if (!p) return null;
  const 到 = 找他(g, 名), 事 = g.waits.find((w) => (到.看 ? w.号 === 到.看 : w.去 && w.去 === 到.去));
  const 话 = !事 ? p.why : 事.谁 === 名 ? 事.问 : `${事.谁} 在等你：${事.问}`;
  const 点 = 到.看 ? '点一下看它在问什么' : !到.去 ? '' : going(到.去) ? '正在切过去' : 到.去 === 名 ? '点一下切过去' : `点一下切到 ${到.去}`;
  return { st: p.st, 名, 说: 多久了(p), 话, 点 };
}
