// 几种「设置」样子共用的底：照「我的办公室」原样搭一整页——左边是真会场，右边玻璃、标签、开关都在原处，多一个齿轮。
// 一打开就在设置里；点齿轮、点哪张标签、按 Esc 都是关上，再点齿轮又开。改一下，左边会场当场跟着换座位，底下冒一句，带「撤销」。
// 办公室({ 快照, 占右边, 收人, 挪 }) → { 本, 叶, 左, 开着(), 开(要), 听开关(fn), 冒(话, 能撤), 会 }
//   占右边：设置写在右边那块玻璃上（叶 就是玻璃里面，已经按窗口大小摆好、放不下在里面滚）；不占的话右边照旧是「进行中」
//   收人：设置开着时把左边的小人淡掉，左 这一层（正好是会场那么大）给你画；挪：会场里直接能挪人（C/挪人.js）
//   本 是记事本（楼类.js）：做(…)、撤()、听(fn)
import { 摆标签 } from '../../../我的办公室/标签.js';
import { 玻璃, 里面, 标签, 版式, 是竖的 } from '../../../我的办公室/摆.js';
import { esc } from '../../共用/写法.js';
import { 记事本 } from './楼类.js';
import { 从快照, 到快照 } from './料.js';

const 齿轮图 = (() => { // 八个齿：外沿、内沿轮着走一圈
  const 点 = (r, a) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`, 步 = Math.PI / 4;
  const 边 = Array.from({ length: 8 }, (_, i) => [[6.9, -0.27], [9.4, -0.17], [9.4, 0.17], [6.9, 0.27]].map(([r, d]) => 点(r, i * 步 + d))).flat();
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M${边.join('L')}Z"/><circle cx="12" cy="12" r="2.8"/></svg>`;
})();
const 标签上的 = ({ 等你几件: 等 = 0, 今天, 出问题 }) => {
  const 坏 = 出问题?.毛病 ?? [], 写 = (句, 数 = 0, 色 = '') => ({ 句, 补: '', 数, 色 });
  return {
    早会: 等 ? 写(`${等} 件在等你`, 等, 'waiting') : 写('没有在等你的'), 动态: 写(`今天做完 ${今天?.做完 ?? 0} 件`), 用量: 写('用量'), 定时: 写('定时'),
    出问题: 坏.length ? 写(`${坏.length} 样要管`, 坏.length, 坏.some((x) => x.急) ? 'error' : 'waiting') : 写('都好着'),
  };
};

export function 办公室({ 快照, 占右边 = false, 收人 = false, 挪 = false }) {
  const 根 = document.documentElement;
  document.head.insertAdjacentHTML('beforeend', ['我的办公室/样子', '我的办公室/标签', '我的办公室/两版', '零件/设置/共用/办公室']
    .map((x) => `<link rel="stylesheet" href="${new URL(`../../../${x}.css`, import.meta.url).href}">`).join(''));
  document.body.innerHTML = `<main id="scene" aria-label="早会"></main><div id="left"></div><nav id="tabs" role="tablist" aria-label="右边看什么"></nav>
    <section id="leaf" aria-label="设置"><div class="page ready"><div class="host"></div></div></section>
    <button id="gear" aria-label="设置" title="设置">${齿轮图}</button>
    <div id="mode" data-on="标准" aria-hidden="true"><i></i><button tabindex="-1" aria-checked="true">标准</button><button tabindex="-1">极简</button>
    </div>
    <div id="say" role="status"></div>`;
  const [场, 左, 叶, 页, 台, 齿, 说] = ['#scene', '#left', '#leaf', '#leaf .page', '#leaf .host', '#gear', '#say']
    .map((x) => document.querySelector(x)), 找 = (x) => document.querySelector(x);

  // —— 会场：真的那一页，快照由这里喂 ——
  const 本 = 记事本(从快照(快照)), 框 = document.createElement('iframe'), 窗 = () => 玻璃(innerWidth, innerHeight);
  框.src = `${new URL('./会场.html', import.meta.url).href}?embed&nopolish&inset=${窗().让.join()}&show=${占右边 ? 0 : 1}`
    + `&mic=0&lay=${版式(innerWidth, innerHeight)}&look=会场${挪 ? '&挪' : ''}`;
  框.title = '早会';
  框.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
  const 发 = (话) => { 框.contentWindow?.postMessage(话, '*'); }; // 花括号不能省：不然 Mac 应用里收不到
  const 喂 = () => 发({ 快照: 到快照(本.局, 快照, { 全来: 挪 && 开 }) });
  let 开 = true;
  const 听着 = new Set();
  addEventListener('message', (e) => {
    if (e.source === 框.contentWindow && (e.data?.会场 === '在' || e.data?.早会 === '在')) { 喂(); 换样(); }
  });
  场.append(框);

  function 换样() {
    齿.setAttribute('aria-pressed', 开);
    根.toggleAttribute('data-set', 开 && 占右边); // 右边还是「进行中」的那种样子，标签照旧选着它
    页.classList.toggle('on', 开 && 占右边);
    发({ 早会: { show: !(开 && 占右边) }, 收人: 开 && 收人 });
  }
  function 开关(要) {
    if (要 === 开) return;
    开 = 要;
    换样();
    if (挪) 喂();
    for (const fn of 听着) fn(开);
  }

  // —— 标签：哪张都是关上设置，回「进行中」 ——
  const 签们 = 摆标签(找('#tabs'), () => 开关(false));
  签们.左边是('会场'); 签们.选('早会'); 签们.写(标签上的(快照));
  齿.onclick = () => 开关(!开);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && 开) 开关(false); });

  // —— 摆：玻璃、标签在哪，照真的那一页算；齿轮在「标准／极简」上面，同一列 ——
  function 摆() {
    const W = innerWidth, H = innerHeight, { 面, 会场, 让 } = 玻璃(W, H), 位 = 里面(W, H), 竖 = 是竖的(W, H);
    根.dataset.form = 竖 ? 'tall' : 'wide';
    Object.assign(叶.style, { left: `${面.左 + 1}px`, top: `${面.上 + 1}px`, width: `${面.宽 - 2}px`, height: `${面.高 - 2}px` });
    Object.assign(台.style, { left: `${位.左}px`, top: `${位.上}px`, width: `${位.宽}px`, height: `${位.高}px`, transform: `scale(${位.比})` });
    Object.assign(左.style, { width: `${竖 ? W : 面.左}px`, height: `${竖 ? 面.上 : H}px` });
    根.style.setProperty('--stage-w', `${会场}px`);
    签们.摆(标签(W, H));
    发({ 早会: { inset: 让, lay: 版式(W, H) } });
  }
  addEventListener('resize', 摆);
  摆();

  // —— 冒一句，带「撤销」。鼠标停在上面就不走 ——
  let 走 = 0;
  const 收 = () => { 说.dataset.on = ''; };
  function 冒(话, 能撤) {
    说.innerHTML = `<span>${esc(话)}</span>${能撤 ? '<button>撤销</button>' : ''}`;
    说.dataset.on = '1';
    说.style.animation = 'none'; void 说.offsetWidth; 说.style.animation = ''; // 又冒一句：重新弹一下
    clearTimeout(走); 走 = setTimeout(收, 能撤 ? 6000 : 2400);
  }
  说.onpointerenter = () => clearTimeout(走);
  说.onpointerleave = () => { clearTimeout(走); 走 = setTimeout(收, 2000); };
  说.onclick = (e) => { if (e.target.closest('button')) 本.撤(); };
  本.听(({ 话, 能撤 }) => { 喂(); 冒(话, 能撤 && 话 !== '改回来了'); });

  换样();
  window.__设置 = { 本, 框, 开关 }; // 看的时候、量的时候用
  return { 本, 叶: 台, 左, 会: 框, 发, 冒, 开着: () => 开, 开: 开关, 听开关: (fn) => { 听着.add(fn); } };
}
