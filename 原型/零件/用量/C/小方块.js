// C 小方块：一家一行，一百个小方块，一个就是 1%，和「长河」、问答台「进度」同一种看法。两行五十个，从左往右一列一列地用掉，二十个一段好数。
// 实心用掉了，浅的是今天还能用的，红的是用超了的，留给后面几天的只点一个小点；右边一个数说今天还能用多少。
// 用户 2026-12-23：原来一家一张大卡、每格描一圈蓝边，「太粗糙、太大、线条太粗」，改成现在这样。
// 小方块(root) → { 换({ 家们, 现在, 说 }) }：家们 见 共用/样例.js；说 是照实讲的一句（断开了、还没读到），没有就不写
import { 算, 要说的, 百分, 五时的, 多旧 } from '../共用/算.js';
import { esc } from '../../共用/写法.js';
import { 图标 } from '../../共用/图标.js';

const 名 = { used: '用掉了', today: '今天还能用', over: '用超了', later: '留给后面' };
const 色 = { claude: 'apricot', antigravity: 'ocean', grok: 'haze', codex: 'grape', gemini: 'teal', cursor: 'cocoa' }; // 挨着各家图标的颜色挑
const 别家色 = ['mint', 'peach', 'matcha', 'lemon'];
const 哪种 = (i, 用, 预) => (i < Math.min(用, 预) ? 'used' : i < 用 ? 'over' : i < 预 ? 'today' : 'later');
const 几个一段 = 20;

// 右边那个数：平时是今天还能用多少；用超了写超了多少；没有能信的数写一道横线
function 右边(量) {
  const 数 = 量.态 === 'none' ? null : 量.态 === 'over' ? -量.今天剩 : 量.态 === 'low' ? 量.剩 : 量.态 === 'out' || 量.态 === 'wait' ? 0 : Math.max(0, 量.今天剩);
  const 注 = { over: '今天用超了', low: '一共只剩这些', out: '这一轮用完了', wait: '这 5 小时用完了', none: '没有数' }[量.态] ?? '今天还能用';
  return `<p class="left"><b>${数 === null ? '—' : `${Math.round(数)}<i>%</i>`}</b><span>${注}</span></p>`;
}

// 方块底下一句：要紧的（右边那个数没说到的）写在前头，再说还剩多少、什么时候重置
function 一句(量) {
  const 说过 = ['over', 'out', 'wait'].includes(量.态) || (量.态 === 'ok' && 量.今天剩 >= 0.5);
  const 剩 = 量.态 === 'ok' || 量.态 === 'over' ? `一共还剩 ${百分(量.剩)}` : '';
  const 小 = 量.态 === 'spare' ? esc(量.小).replace(/(，.*)$/, '<em>$1</em>') : esc(量.小); // 窄的时候和「5 小时」挤一行，后半句先收起来
  return `${说过 ? '' : `<b>${esc(量.大)}</b>`}<span>${[剩, 小].filter(Boolean).join(' · ')}</span>`;
}

function 一家(p, i, 现在) {
  const 量 = 算(p, 现在), 用 = Math.round(量.用), 预 = Math.round(量.预算), 五 = 五时的(p, 现在), 旧 = 多旧(p, 现在);
  const 细条 = 五 ? `<span class="five" data-s="${五.态}" style="--p:${Math.min(100, p.五时.用)}%">5 小时 <i></i>${百分(p.五时.用)}</span>` : '';
  const 段们 = Array.from({ length: 100 / 几个一段 }, (_, g) => `<span>${Array.from({ length: 几个一段 }, (_, k) => {
    const n = g * 几个一段 + k;
    return `<i data-t="${哪种(n, 用, 预)}" style="--i:${n}"></i>`;
  }).join('')}</span>`).join('');
  const 一轮 = p.天数 === 7 ? '一周一轮' : p.天数 >= 28 && p.天数 <= 31 ? '一个月一轮' : p.天数 ? `${p.天数} 天一轮` : '';
  return `<li data-s="${量.态}" style="--c:var(--color-group-${色[p.编号] ?? 别家色[i % 别家色.length]})">
    ${图标(p)}<div class="who"><h3>${esc(p.名)}</h3><p class="small">${旧 || 一轮}</p></div>
    <div class="way"><div><div class="grid" role="img" aria-label="${esc(`${p.名}：${量.大}，${量.小}`)}">${段们}</div>
      <p class="say">${一句(量)}${细条}</p></div></div>
    ${右边(量)}</li>`;
}

// 顶上那句，一截一个框：窄了整截换到下一行，只在「；」后面折（样子.css 的 .sum span）
const 总句 = (话) => 话.map((x, i) => `<span>${esc(x)}${i < 话.length - 1 ? '；' : ''}</span>`).join('');

export function 小方块(root) {
  root.innerHTML = `<header class="top"><h2>AI 用量</h2><p class="sum"></p>
      <ul class="key">${Object.entries(名).map(([t, 话]) => `<li><i data-t="${t}"></i>${话}</li>`).join('')}</ul></header>
    <p class="off" hidden></p><ul class="four card first"></ul>`;
  const [总, 停, 们] = ['.sum', '.off', '.four'].map((x) => root.querySelector(x)), 上回 = [];
  return {
    换({ 家们, 现在, 说 = '' }) {
      root.toggleAttribute('data-empty', !家们.length);
      总.innerHTML = 家们.length ? 总句(要说的(家们, 现在).话) : '';
      停.textContent = 说;
      停.hidden = !说;
      while (们.children.length > 家们.length) { 们.lastElementChild.remove(); 上回.pop(); }
      家们.forEach((p, i) => { // 只重画变了的那家：每分钟都会来一次，没变的不动，图标不闪、方块不重新弹一遍
        const 样 = 一家(p, i, 现在);
        if (样 === 上回[i]) return;
        if (上回[i]) { 们.classList.remove('first'); 们.children[i].outerHTML = 样; } else 们.insertAdjacentHTML('beforeend', 样);
        上回[i] = 样;
      });
      root.toggleAttribute('data-over', !!们.querySelector('[data-t="over"]')); // 没有哪家用超，图例里就不写「用超了」
    },
  };
}
