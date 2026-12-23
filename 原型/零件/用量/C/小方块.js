// C 小方块：一家一百个方块，一个就是 1%，和「长河」、问答台「进度」同一种看法。
// 实心用掉了，蓝框是今天还能用的，红的是用超了的，灰的留给后面几天。
// 小方块(root) → { 换({ 家们, 现在, 说 }) }：家们 见 共用/样例.js；说 是照实讲的一句（断开了、还没读到），没有就不写
import { 算, 总说, 百分, 五时的, 多旧 } from '../共用/算.js';
import { esc } from '../../共用/写法.js';

const 名 = { used: '用掉了', today: '今天还能用', over: '用超了', later: '留给后面' };
const 色 = { claude: 'apricot', antigravity: 'ocean', grok: 'haze', codex: 'grape', gemini: 'teal', cursor: 'cocoa' }; // 挨着各家图标的颜色挑
const 别家色 = ['mint', 'peach', 'matcha', 'lemon'];
const 哪种 = (i, 用, 预) => (i < Math.min(用, 预) ? 'used' : i < 用 ? 'over' : i < 预 ? 'today' : 'later');

function 标(p) { // 各家自己的图标；没有的写名字头一个字
  if (!p.图标) return `<span class="logo">${esc(p.名.slice(0, 1))}</span>`;
  if (p.单色) return `<span class="logo"><i style="--src:url('${esc(p.图标)}')"></i></span>`;
  return `<span class="logo"><img src="${esc(p.图标)}" width="28" height="28" alt=""></span>`;
}

function 一家(p, i, 现在) {
  const 量 = 算(p, 现在), 用 = Math.round(量.用), 预 = Math.round(量.预算), 五 = 五时的(p, 现在), 旧 = 多旧(p, 现在);
  const 块 = Array.from({ length: 100 }, (_, n) => `<i data-t="${哪种(n, 用, 预)}" style="--i:${n}"></i>`).join('');
  const 一轮 = p.天数 === 7 ? '一周一轮' : p.天数 >= 28 && p.天数 <= 31 ? '一个月一轮' : p.天数 ? `${p.天数} 天一轮` : '';
  return `<li class="card" data-s="${量.态}" style="--c:var(--color-group-${色[p.编号] ?? 别家色[i % 别家色.length]})">
    <header>${标(p)}<div><h3>${esc(p.名)}</h3><p class="small">${旧 || 一轮}</p></div>${
  五 ? `<span class="five" data-s="${五.态}">${五.话}</span>` : ''}</header>
    <div class="grid" role="img" aria-label="${esc(`${p.名}：${量.大}，${量.小}`)}">${块}</div>
    <p class="big">${esc(量.大)}</p><p class="small">${量.态 === 'none' || 量.态 === 'out' ? '' : `还剩 ${百分(量.剩)} · `}${esc(量.小)}</p></li>`;
}

export function 小方块(root) {
  root.innerHTML = `<header class="top"><h2>AI 用量</h2><p class="sum"></p>
      <ul class="key">${Object.entries(名).map(([t, 话]) => `<li><i data-t="${t}"></i>${话}</li>`).join('')}</ul></header>
    <p class="off" hidden></p><ul class="four first"></ul>`;
  const [总, 停, 们] = ['.sum', '.off', '.four'].map((x) => root.querySelector(x)), 上回 = [];
  return {
    换({ 家们, 现在, 说 = '' }) {
      root.toggleAttribute('data-empty', !家们.length);
      总.textContent = 家们.length ? 总说(家们, 现在) : '';
      停.textContent = 说;
      停.hidden = !说;
      while (们.children.length > 家们.length) { 们.lastElementChild.remove(); 上回.pop(); }
      家们.forEach((p, i) => { // 只重画变了的那家：每分钟都会来一次，没变的不动，图标不闪、方块不重新弹一遍
        const 样 = 一家(p, i, 现在);
        if (样 === 上回[i]) return;
        if (上回[i]) { 们.classList.remove('first'); 们.children[i].outerHTML = 样; } else 们.insertAdjacentHTML('beforeend', 样);
        上回[i] = 样;
      });
    },
  };
}
