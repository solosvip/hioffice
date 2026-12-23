// 认样子(快照) → (项目, 名) => [形状, 颜色]：在岗的照早会、楼层页的样子；离岗了的按名字认，也是每次都一样
import { looksOf } from '../../办公楼/office/feed.js';

export function 认样子(快照) {
  const 在岗 = new Map(快照.组.flatMap((g) => [...looksOf(g)].map(([名, 样]) => [`${g.名}|${名}`, 样])));
  return (项目, 名) => 在岗.get(`${项目}|${名}`) ?? looksOf({ 人: [{ 名 }] }).get(名);
}
