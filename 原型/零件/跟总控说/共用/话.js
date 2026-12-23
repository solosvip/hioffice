// 一来一回怎么写成网页：组名配上小人；它做了哪几步；还没送到的、排着的、正在做的、没送到的各是什么样。样式在 话.css
import { beijing } from '../../../办公楼/office/feed.js';
import { esc, 叫哪天, 多久, 时分 } from '../../共用/写法.js';
import { 头像 } from '../../共用/头像.js';
import { 排版 } from './答的.js';

export const 总控样 = ['onigiri', 'apricot'];
// 连着：刚打开、第一份还没到；断了：和看板断开了。这两样是画面自己的，别的都是总控说的（真数据接口.md「跟总控说话」）
export const 态话 = { 连着: '', 闲: '在听', 忙: '在忙', 等准: '等你点', 没开: '没开着', 正在开: '正在来', 断了: '和看板断开了，正在重连' };
export const 脸 = (样, px, 状态 = 'done') => `<img src="${头像(样, { px, 状态 })}" width="${px}" height="${px}" alt="">`;
export const 用了 = (秒) => (秒 < 60 ? `${秒} 秒` : 多久(秒 * 1000));
// 盯着完的() → (现在) → 又完了一件就是那件，没有是 null。头一份只记着；比上一件早的不算（在 Rex 里切回旧对话，翻出来的都是旧的）
export function 盯着完的() {
  let 上 = null;
  return ({ 态, 件们 }) => {
    if (态 === '连着') return null;
    const 件 = 件们.findLast((x) => x.态 === '做完' || x.态 === '没送到'), 新 = !!上 && !!件 && 件.号 !== 上.号 && 件.几时 >= 上.几时;
    上 = 件 ?? 上 ?? { 号: '', 几时: 0 };
    return 新 ? 件 : null;
  };
}

// 认名(组们, 去处) → (字) → 网页：话里写了哪组的名字，就在名字前面放那组的小人；给了 去处(组) → 地址，名字点了就过去。
// 名字长的先认，免得「资料库」认成「资料」；英文名字要整个对上，「hioffice-4c」是窗口名，不当成 hioffice 那组
export function 认名(组们, 去处 = null) {
  const 表 = new Map(组们.map((g) => [g.name, g]));
  if (!表.size) return esc;
  const 名们 = [...表.keys()].sort((a, b) => b.length - a.length).map((n) => {
    const 字 = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return `${/^[\w-]/.test(n) ? '(?<![\\w/-])' : ''}${字}${/[\w-]$/.test(n) ? '(?![\\w-])' : ''}`;
  });
  const 式 = new RegExp(`(${名们.join('|')})`);
  const 一个 = (g) => {
    const 里 = `${脸((g.people.find((p) => p.lead) ?? g.people[0]).look, 20)}${esc(g.name)}`;
    return 去处 ? `<a class="who" href="${esc(去处(g))}" target="_top">${里}</a>` : `<b class="who">${里}</b>`;
  };
  return (字) => String(字).split(式).map((x) => (表.has(x) ? 一个(表.get(x)) : esc(x))).join('');
}

export const 窗们 = (窗) => (窗?.length ? `<span class="crew">${窗.map((w) => `<i>${脸(w.样, 24)}${esc(w.名)}</i>`).join('')}</span>` : '');
export const 步们 = (件) => 件.步.map((s, i) => `<li${件.态 === '在做' && i === 件.步.length - 1 ? ' data-now' : ''}>${esc(s)}</li>`).join('');

function 何时(t) { // 今天的只写几点；对话一直都在，前几天的要写清是哪天
  const 那 = beijing(t), 今 = beijing(Date.now());
  return `${那.日序 === 今.日序 ? '' : `${叫哪天(那, 今)} `}${时分(t)}`;
}
const 露几步 = 5, 长 = (说) => 说.length > 280 || 说.split('\n').length > 8;
const 在做的 = (x) => {
  const 前 = x.步.length - 露几步, 露 = 前 > 0 ? x.步.slice(-露几步) : x.步;
  return `<ol class="steps">${前 > 0 ? `<li class="more">前面做了 ${前} 步</li>` : ''}${步们({ ...x, 步: 露 }) || '<li data-now>在想</li>'}</ol>`;
};
const 做完的 = (x, 认) => {
  const 花 = x.用秒 && !x.并 ? `用了 ${用了(x.用秒)}` : ''; // 并：几句一起答的，答案和用了多久都写在最后那句下面，前面几句只留一句淡淡的话
  const 尾 = x.步.length ? `<details><summary>做了 ${x.步.length} 步${花 && `，${花}`}</summary><ol class="steps">${步们(x)}</ol></details>` : 花 && `<small>${花}</small>`;
  return `<div class="it">${窗们(x.窗)}${x.并 ? `<small>${esc(x.答)}</small>` : `<div class="ans">${排版(x.答, 认)}</div>`}${尾}</div>`;
};

// 一条：你说的靠右，它答的靠左。说是空的，是它自己开口（派出去的人做完了来回话）
function 一条(x, 认) {
  const 尾 = { 送着: '，正在交给它', 排着: '，排着' }[x.态] ?? '';
  const 说 = x.说 ? `<p class="me"><span>${esc(x.说)}</span></p>${长(x.说) ? '<button type="button" class="full"></button>' : ''}<time>${何时(x.几时)}${尾}</time>`
    : `<time class="self">${何时(x.几时)}，它自己说的</time>`;
  const 后 = { 在做: () => 在做的(x), 做完: () => 做完的(x, 认),
    没送到: () => `<div class="miss"><p><b>没送到</b>${认(x.答)}</p><button type="button" class="again" data-n="${esc(x.号)}">再说一遍</button></div>` }[x.态];
  return 说 + (后?.() ?? '');
}
export const 对话 = (件们, 认) => 件们.map((x) => `<li class="turn" data-s="${x.态}">${一条(x, 认)}</li>`).join('');

// 摆对话(ol, 下面有) → 摆(件们, 认)：只换变了的那几条，你正往上翻着看的位置、点开的「做了几步」都不动。
// 本来就看着最底下、或者你刚说了一句，就跟到最新；答得比框还高的，停在开头，从头读起。
// 没跟过去的，新的那条在下面、还没露头，叫 下面有(true)；露头了叫 下面有(false)。摆.去看() 滚到它的开头
export function 摆对话(ol, 下面有 = () => {}) {
  const 有 = new Map(), 离顶 = (li) => li.offsetTop - ol.offsetTop - 16;
  let 没看 = null; // 头一条还没露过头的
  const 看看 = () => {
    if (没看 && (!没看.isConnected || 离顶(没看) < ol.scrollTop + ol.clientHeight - 56)) 没看 = null; // 露出一行字才算
    下面有(!!没看);
  };
  const 到底 = () => {
    if (ol.lastElementChild) ol.scrollTop = 离顶(ol.lastElementChild); // 比框矮的，滚到头就是最底下
    看看();
  };
  const 去看 = () => 没看 && ol.scrollTo({ top: 离顶(没看), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  ol.addEventListener('scroll', 看看, { passive: true });
  ol.addEventListener('click', (e) => { if (e.target.closest('.full')) e.target.closest('.turn').toggleAttribute('data-full'); });
  function 摆(件们, 认) {
    const 原在底 = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 32, 头一回 = !有.size, 留 = new Set(件们.map((x) => x.号));
    let 新说 = false;
    for (const [号, 旧] of 有) if (!留.has(号)) { 旧.li.remove(); 有.delete(号); }
    件们.forEach((x, i) => {
      const 文 = 一条(x, 认);
      let 旧 = 有.get(x.号);
      if (!旧) {
        旧 = { li: document.createElement('li'), 文: '' }; 有.set(x.号, 旧);
        旧.li.className = 'turn'; if (!头一回) { 旧.li.dataset.new = ''; 没看 ??= 旧.li; 新说 ||= !!x.说; }
      }
      if (旧.文 !== 文) {
        const 开着 = 旧.li.querySelector('details')?.open;
        旧.li.dataset.s = x.态; 旧.li.innerHTML = 旧.文 = 文;
        if (开着) 旧.li.querySelector('details')?.setAttribute('open', '');
      }
      if (ol.children[i] !== 旧.li) ol.insertBefore(旧.li, ol.children[i] ?? null);
    });
    if (原在底 || 新说) 到底(); else 看看();
  }
  return Object.assign(摆, { 到底, 去看 });
}
