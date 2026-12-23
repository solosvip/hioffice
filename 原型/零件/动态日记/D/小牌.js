// 长河的小牌：指着一条或一个方块，旁边冒一张牌说是哪件事
// 小牌(牌, 找, 取料) → { 冒(元素), 收(), 在() }；找(号) 给出那件事，取料() 给出现在画着的那份料，在() 是正指着的那件的号
import { 时分, 多久, 叫哪天, esc } from '../../共用/写法.js';
import { beijing } from '../../../办公楼/office/feed.js';
import { 头像 } from '../../共用/头像.js';
import { 态名 } from './路线.js';

// 不是今天的写上几号，隔夜的事才看得明白
const 几点 = (t, 现在) => { const b = beijing(t); return b.日序 === beijing(现在).日序 ? 时分(t) : `<i>${b.月}/${b.日}</i>${时分(t)}`; };

function 来龙去脉(x, { 现在 }) {
  const 态 = x.做完于 ? 'done' : x.答于 ? 'working' : 'waiting';
  const 定了 = x.答于 ? `你选了「${esc(x.答)}」<small>等了 ${多久(x.答于 - x.问于)}</small>` : `在等你，已经 ${多久(现在 - x.问于)}`;
  const 做了 = `<li class="did"><time class="num">${x.做完于 ? 几点(x.做完于, 现在) : '现在'}</time><p>${x.做完于 ? esc(x.话) : '还没写做成了什么'}</p></li>`;
  return `<header><img class="face" src="${头像(x.样子, { px: 40, 状态: 态 })}" width="40" height="40" alt="">
      <div><b>${esc(x.名)}</b><small>${x.楼 ? `${x.楼}F ` : ''}${esc(x.项目)}</small></div></header>
    <ol><li class="ask"><time class="num">${几点(x.问于, 现在)}</time><p>${esc(x.问)}</p></li>
    <li class="say"><time class="num">${x.答于 ? 几点(x.答于, 现在) : '现在'}</time><p>${定了}</p></li>
    ${x.答于 ? 做了 : ''}</ol>`;
}

function 一句({ n, s, d, t }, { 天们 }) {
  const 天 = d && 天们[d], 态 = 天 ? `${叫哪天(天, 天们[0])}做完` : 态名[t];
  return `<p class="one">${esc(n)}</p><small class="st"><i class="tile" data-t="${t}"></i>${态}${s ? ` · ${esc(s)}` : ''}</small>`;
}

export function 小牌(牌, 找, 取料) {
  let 指着 = null;
  const 收 = () => { 牌.hidden = true; 指着?.removeAttribute('data-on'); 指着 = null; };
  const 冒 = (el) => {
    if (el === 指着) return;
    收();
    指着 = el; el.setAttribute('data-on', '');
    牌.innerHTML = el.classList.contains('fish') ? 来龙去脉(找(el.dataset.id), 取料()) : 一句(el.dataset, 取料());
    牌.hidden = false;
    const r = el.getBoundingClientRect(), w = 牌.offsetWidth, h = 牌.offsetHeight, 上 = r.top - h - 12;
    牌.style.left = `${Math.round(Math.min(innerWidth - w - 12, Math.max(12, r.left + r.width / 2 - w / 2)))}px`;
    牌.style.top = `${Math.round(上 >= 12 ? 上 : Math.min(innerHeight - h - 12, r.bottom + 12))}px`;
  };
  return { 冒, 收, 在: () => 指着?.dataset.id };
}
