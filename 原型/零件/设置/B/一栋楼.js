// 那栋楼的正面：上下是几楼，左右是哪一类，亮着灯的窗里住着那个项目的小人。3D 在 楼.js，怎么排在 格.js；这里管把字对上、指着和点。
// 抓起小人换一扇窗在 搬家.js；招牌（改名、调先后、删掉、加一类）在 招牌.js；点一间冒出来的是 共用/小卡.js。
// 一栋楼({ 本, 左, 冒 }) → { 好了, 亮相(), 收(), 楼, 法, 几个 }
//   本 记账的（共用/真账本.js，编的数据用 楼类.js 的 记事本）；左 画在哪；冒(话, 怎么冒) 说一句（共用/冒一句.js）
//   好了：头一帧画出来了，这时还黑着灯；亮相()：从下往上一层层亮，名字跟着自己那一层的灯出来
import { esc } from '../../共用/写法.js';
import { 造 } from '../../共用/造.js';
import { 小卡 } from '../共用/小卡.js';
import { 从高到低, 在类, 没分类, 说不通 } from '../共用/楼类.js';
import { 写在, 底下那句, 掺, 排, 看着在, 板, 深 } from './格.js';
import { 几时亮, 盖楼 } from './楼.js';
import { 搬家 } from './搬家.js';
import { 招牌 } from './招牌.js';

const 叉 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
const 静 = matchMedia('(prefers-reduced-motion: reduce)');

export function 一栋楼({ 本, 左, 冒 }) {
  左.innerHTML = `<div class="yard"><div class="view"></div><div class="site"><div class="wall" aria-hidden="true"></div>
    <div class="front"><i class="spot"></i><div class="nos"></div><div class="rooms"></div>
    <button class="plus" aria-label="加一类"><span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>加一类</span></button>
    <p class="hint">抓起小人换扇窗：上下是楼层，左右是分类</p></div></div></div><div class="signs"></div>`;
  const 找 = (x) => 左.querySelector(x), 院 = 找('.yard'), 场地 = 找('.site'), 墙 = 找('.wall'), 加 = 找('.plus');
  const 楼 = 盖楼(找('.view'));
  楼.墙((t) => { 墙.style.transform = t; });
  // 没成就冒一句为什么，那栋楼原样不动
  const 试 = async (...步) => {
    try { await 本.做(...步); return true; } catch (e) {
      if (!(e instanceof 说不通)) throw e;
      冒(e.message, { 秒: 4 });
      return false;
    }
  };

  const 笔 = document.createElement('canvas').getContext('2d'), 字体 = getComputedStyle(document.body).fontFamily;
  const 量 = (字, { px, 粗 }) => { 笔.font = `${粗} ${px}px ${字体}`; return 笔.measureText(字).width; };

  // —— 摆：排法变了（窗口大小、多一个单元、调先后），从老排法慢慢走到新的 ——
  let 法 = null, 从 = null, 到 = null, 起 = 0, 帧 = 0;
  const 印 = (x) => JSON.stringify([[...x.行], [...x.列], x.总高]);
  const 放好 = (el, [a, b], [c, d]) => Object.assign(el.style, { left: `${a}px`, width: `${b - a}px`, top: `${c}px`, height: `${d - c}px` });
  function 走() {
    const k = 静.matches ? 1 : Math.min(1, (performance.now() - 起) / 420);
    法 = 从 ? 掺(从, 到, 1 - (1 - k) ** 3) : 到;
    if (k >= 1) 从 = null;
    照着摆();
    if (从) 帧 = requestAnimationFrame(走);
  }
  function 照着摆() {
    对字();
    楼.摆(法, 本.局);
    搬.再看(); // 手上正拎着一个：底下的格子挪了，指着哪一格跟着重认
  }
  function 重排(一下 = false) {
    const 新 = 排(本.局, 左.clientWidth, 左.clientHeight, { 类们: 牌.先后(), 量 });
    if (法 && !一下 && 印(新) === 印(到)) { 到 = 新; if (!从) 法 = 新; 照着摆(); return; } // 楼没变样，只是谁在忙、谁住哪变了
    从 = 一下 ? null : 法; 到 = 新; 起 = performance.now();
    场地.style.height = `${到.总高}px`;
    cancelAnimationFrame(帧);
    走();
  }

  // —— 字：楼号、名字、招牌。3D 那边只有楼和人 ——
  const 几个 = new Map(); // 留着元素，挪的时候才有动画
  function 留(父, 键, 怎么造) {
    let el = 几个.get(键);
    if (!el) { el = 怎么造(); el.dataset.k = 键; 几个.set(键, el); 父.append(el); }
    el.dataset.seen = '1';
    return el;
  }
  function 对字() {
    for (const el of 几个.values()) delete el.dataset.seen;
    const { 行, 列, 井, 缝, 顶, 堂 } = 法, 住 = new Set(本.局.楼们.map((x) => x.楼));
    for (const [层, 段] of 行) {
      const el = 留(找('.nos'), `楼${层}`, () => 造(`<p class="no"><b>${层}F</b></p>`));
      放好(el, [井[0] - 48, 井[0] - 8], 段); el.toggleAttribute('data-lived', 住.has(层));
    }
    左.toggleAttribute('data-slim', 法.小字); 左.toggleAttribute('data-stack', !!法.叠); 左.toggleAttribute('data-narrow', 法.窄);
    for (const x of 从高到低(本.局)) {
      const [上, 下] = 行.get(x.楼), [a, b] = 列.get(x.类 || 没分类), 写 = 法.写.get(x.名), [字左, 字右] = 写在(写.露, 下 - 上 - 板, b - a, 法.叠);
      const 房 = 留(找('.rooms'), `房${x.名}`, () => 造(`<button class="room" data-name="${esc(x.名)}"></button>`));
      放好(房, [a + 板 / 2, b - 板 / 2], [上 + 板 / 2, 下 - 板 / 2]);
      房.setAttribute('aria-label', `${x.名}，${x.楼} 楼，${x.类 || 没分类}，${x.说}`);
      const 字 = 留(墙, `字${x.名}`, () => 造('<p class="nm"><b></b><small></small></p>')), [名, 句] = 字.children;
      放好(字, [字左, 字右].map((x) => 看着在(a + x, 深 / 2, 左.clientWidth)), [上 + 板 / 2, 下 - 板 / 2]);
      字.toggleAttribute('data-off', !x.在);
      名.textContent = 写.行们.join('\n'); 句.textContent = 底下那句(x); 句.hidden = !写.带句;
    }
    for (const [类, [a, b]] of 列) {
      const 附 = 类 === 没分类, 数 = 在类(本.局, 类).length;
      const el = 留(找('.signs'), `牌${类}`, () => 造(附 ? `<div class="sign rest"><span>${没分类}</span><small></small></div>`
        : `<div class="sign" data-kind="${esc(类)}"><button class="kd" aria-label="${esc(类)}，改名">${esc(类)}</button><small></small>
          <button class="x" data-nodrag aria-label="删掉「${esc(类)}」">${叉}</button></div>`));
      const 低 = 附 && 法.总高 <= 左.clientHeight ? 51 : 67; // 附楼的牌子搁在屋顶上；楼要滚的时候招牌停在窗口顶上不动，就排成一行
      Object.assign(el.style, { left: `${(a + b) / 2}px`, top: `${顶 - 低}px`, maxWidth: `${法.列宽 - 8}px` });
      el.querySelector('small').textContent = 数 || '';
    }
    for (const [k, el] of 几个) if (!el.dataset.seen) { 几个.delete(k); el.remove(); }
    放好(加, 缝里(法), [顶 + 4, 堂[1] - 4]);
    Object.assign(找('.hint').style, { left: `${(井[0] + 列.get(没分类)[1]) / 2}px`, top: `${堂[1] + 28}px` });
  }
  const 缝里 = ({ 缝: [a, b], 挤 }) => { const 收 = 挤 ? 8 : 14; return [a + 收, b - 收]; };

  // —— 指着哪层，那层的楼号是黑的、电梯开过去；点一间冒出小卡 ——
  const 亮楼 = (层, 类) => { // 拖着的时候，要去的那一类的牌子也是黑的
    左.querySelectorAll('.no').forEach((el) => el.toggleAttribute('data-on', el.textContent === `${层}F`));
    左.querySelectorAll('.sign').forEach((el) => el.toggleAttribute('data-on', !!类 && el.dataset.k === `牌${类}`));
  };
  院.addEventListener('pointerover', (e) => {
    const 房 = e.target.closest('.room'), 名 = 房?.dataset.name, x = 名 && 本.局.楼们.find((y) => y.名 === 名);
    if (搬.拖着) return;
    亮楼(x?.楼);
    if (!x) return;
    const 字 = 几个.get(`字${名}`).firstElementChild;
    房.title = 字.scrollWidth > 字.clientWidth ? 名 : ''; // 截短了的停上去看得到全名
    楼.电梯(x.楼); 楼.蹦(名);
  });
  const 卡 = 小卡(本, { 锚: (名) => 几个.get(`房${名}`)?.getBoundingClientRect() });
  院.addEventListener('click', (e) => { const b = e.target.closest('.room'); if (b) 卡.开(b.dataset.name, b); });

  const 场 = {
    本, 左, 院, 场地, 加, 楼, 几个, 试, 放好, 缝里, 亮楼, 重排, 卡, get 法() { return 法; }, get 到() { return 到; },
    楼里: ({ x, y }) => { const r = 场地.getBoundingClientRect(); return [x - r.left, y - r.top]; }, // 屏幕上的一点在楼里的哪儿
  };
  const 牌 = 招牌(场), 搬 = 搬家(场, 牌);

  本.听(() => 重排());
  let 滚过 = false;
  new ResizeObserver(() => {
    楼.大小(左.clientWidth, 左.clientHeight);
    重排(true); 卡.摆();
    if (!滚过) 院.scrollTop = 1e6; // 比窗口高的楼，一上来先看底下几层
  }).observe(左);
  院.addEventListener('scroll', () => {
    楼.滚(院.scrollTop);
    院.style.setProperty('--veil', Math.min(1, 院.scrollTop / 64)); // 滚上去的楼层，到招牌那儿就淡掉
  });
  // 自己滚：浏览器自带的滚动，字先动、3D 晚一拍，看着会抖
  院.addEventListener('wheel', (e) => { e.preventDefault(); 滚过 = true; 院.scrollTop += e.deltaY; }, { passive: false });

  return {
    好了: 楼.好了, 收: 楼.收, 停: 楼.停, 楼, 几个, get 法() { return 法; },
    亮相() {
      左.classList.add('in');
      楼.亮相();
      if (!静.matches) for (const x of 本.局.楼们) {
        const 晚 = 几时亮(到.楼们.length - 1 - 到.楼们.indexOf(x.楼));
        几个.get(`字${x.名}`)?.animate([{ opacity: 0, offset: 0 }], { duration: 280, delay: 晚, fill: 'backwards', easing: 'ease-out' });
      }
    },
  };
}
