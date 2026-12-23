// 一来一回怎么写成网页：组名配上小人；它做了哪几步；还排着的、正在做的各是什么样。样式在 话.css
import { esc, 多久, 时分 } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';

export const 总控样 = ['onigiri', 'apricot'];
export const 态话 = { 闲: '在听', 忙: '在忙', 等准: '等你点', 没开: '没开着' };
export const 脸 = (样, px, 状态 = 'done') => `<img src="${头像(样, { px, 状态 })}" width="${px}" height="${px}" alt="">`;
export const 用了 = (秒) => (秒 < 60 ? `${秒} 秒` : 多久(秒 * 1000));

// 认名(组们) → (字) → 网页：话里写了哪组的名字，就在名字前面放那组的小人。名字长的先认，免得「资料库」认成「资料」
export function 认名(组们) {
  const 表 = new Map(组们.map((g) => [g.name, g.people[0].look]));
  const 名们 = [...表.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const 式 = new RegExp(`(${名们.join('|')})`);
  return (字) => 字.split(式).map((x) => (表.has(x) ? `<b class="who">${脸(表.get(x), 20)}${esc(x)}</b>` : esc(x))).join('');
}

export const 窗们 = (窗) => (窗.length ? `<span class="crew">${窗.map((w) => `<i>${脸(w.样, 24)}${esc(w.名)}</i>`).join('')}</span>` : '');
export const 步们 = (件) => 件.步.map((s, i) => `<li${件.态 === '在做' && i === 件.步.length - 1 ? ' data-now' : ''}>${esc(s)}</li>`).join('');

// 一段对话：你说的靠右，它答的靠左
export function 对话(件们, 认) {
  return 件们.map((x) => `<li class="turn" data-s="${x.态}">
    <p class="me">${esc(x.说)}</p>
    <time>${时分(x.几时)}${x.态 === '排着' ? '，排着' : ''}</time>
    ${x.态 === '在做' ? `<ol class="steps">${步们(x) || '<li data-now>在想</li>'}</ol>` : ''}
    ${x.态 === '做完' ? `<div class="it">${窗们(x.窗)}<p>${认(x.答)}</p>
      <details><summary>做了 ${x.步.length} 步，用了 ${用了(x.用秒)}</summary><ol class="steps">${步们(x)}</ol></details></div>` : ''}
  </li>`).join('');
}
