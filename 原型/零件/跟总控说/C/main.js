// C · 交办本：不做成聊天。你说过的每件事是一行，新的在上面：做到哪一步、结果是什么、用了多久，扫一眼就知道哪件还没着落。
// 左边深色那块是总控自己：它现在在干嘛；说话框在本子最上面，像在本子上添一行。
import { esc, 时分 } from '../../共用/写法.js';
import { createModel } from '../../进度/M/model.js';
import { 假总控 } from '../共用/假总控.js';
import { 认名, 窗们, 步们, 用了, 态话 } from '../共用/话.js';
import { 小台 } from '../共用/小台.js';
import { 说话框, 问问看 } from '../共用/说话框.js';
import { 由谁当 } from '../共用/由谁当.js';
import { 示例开关 } from '../共用/示例开关.js';

const 总 = 假总控(), 认 = 认名(createModel().groups), root = document.getElementById('root');
root.innerHTML = `<header class="top"><h2>跟总控说</h2><p></p></header>
  <div class="book"><aside><div class="role"></div><div class="fig" aria-hidden="true"></div><h3 class="doing"></h3><p class="hint"></p></aside>
  <div class="page"><div class="mouth"></div><ol class="rows"></ol>
    <div class="tips">${问问看.map((x) => `<button type="button">${x}</button>`).join('')}</div></div></div>`;
const 选 = (s) => root.querySelector(s), 开着的 = new Set();
小台(选('.fig'), 总);
说话框(选('.mouth'), 总, { 提示: '要它做什么、想知道什么，写在这儿' });
由谁当(选('.role'), 总); 示例开关(总);

const 答 = {
  排着: (x, 前) => `<p class="wait">${前 ? `前面还有 ${前} 件` : '马上就做'}</p>`,
  在做: (x) => `<ol class="steps">${步们(x) || '<li data-now>在想</li>'}</ol>`,
  做完: (x) => `${窗们(x.窗)}<p class="ans">${认(x.答)}</p><ol class="steps">${步们(x)}</ol>`,
  没送到: (x) => `<p class="wait">没送到：${esc(x.答)}</p>`,
};
const 一行 = (x, 前) => `<li data-s="${x.态}" data-id="${x.号}"${开着的.has(x.号) ? ' data-open' : ''}>
  <time>${时分(x.几时)}</time><i class="dot"></i>
  <div><button type="button" class="ask"${x.态 === '做完' ? ` aria-expanded="${开着的.has(x.号)}"` : ' disabled'}>${esc(x.说)}</button>${答[x.态](x, 前)}</div>
  <span class="took">${x.态 === '做完' ? 用了(x.用秒) : ''}</span></li>`;
选('.rows').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-s="做完"]'); if (!li || getSelection().toString()) return;
  const 号 = +li.dataset.id, 要 = !开着的.has(号);
  if (要) 开着的.add(号); else 开着的.delete(号);
  li.toggleAttribute('data-open', 要); li.querySelector('.ask').setAttribute('aria-expanded', 要);
});
选('.tips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 总.说(b.textContent); });

let 见过 = 0;
总.变((现) => {
  const 完 = 现.件们.filter((x) => x.态 === '做完').length, 排 = 现.件们.filter((x) => x.态 === '排着').length, 做 = 现.件们.find((x) => x.态 === '在做');
  选('.top p').textContent = 现.件们.length ? `今天说了 ${现.件们.length} 件，做完 ${完} 件${排 ? `，排着 ${排} 件` : ''}` : '今天还没说过话';
  选('aside').dataset.s = 现.态;
  选('.doing').textContent = 做 && 现.态 === '忙' ? 做.步.at(-1) ?? '在想' : 态话[现.态];
  选('.hint').textContent = 现.态 === '等准' ? 现.等什么 : 现.态 === '没开' ? '叫它来，话才送得到' : 现.态 === '忙' ? '你接着说，它按顺序做' : '交代的事，做完会写在右边';
  let 前 = 做 ? 1 : 0;
  const 行们 = 现.件们.map((x) => 一行(x, x.态 === '排着' ? 前++ : 0));
  选('.rows').innerHTML = 行们.reverse().join('');
  if (见过 && 现.件们.length > 见过) 选('.rows li')?.classList.add('new');
  见过 = 现.件们.length;
  选('.tips').hidden = 见过 > 0;
});
window.__总 = { 总 };
