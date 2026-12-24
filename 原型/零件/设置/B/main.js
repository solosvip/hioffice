// 设置 B · 一栋楼：左边会场换成那栋楼的正面，上下是几楼，左右是哪一类，亮着灯的窗里住着那个项目的小人。
// 把小人拖到哪扇窗，就搬到那一层、归到那一类；那一层住着别家就两家对调。招牌是分类：点了改名，拖着调先后；中间那条缝加一类。
import { esc } from '../../共用/写法.js';
import { 办公室 } from '../共用/办公室.js';
import { 小卡 } from '../共用/小卡.js';
import { 快照 } from '../共用/样例.js';
import { 从高到低, 在楼, 在类, 名字行, 没分类 } from '../共用/楼类.js';
import { 能拖 } from '../共用/拖.js';
import { 屋里, 掺, 指哪, 排, 板, 露几个 } from './格.js';
import { 盖楼 } from './楼.js';

const { 本, 左, 开着, 听开关 } = 办公室({ 快照, 收人: true });
左.innerHTML = `<div class="yard"><div class="view"></div><div class="site"><div class="wall" aria-hidden="true"></div>
  <div class="front"><i class="spot"></i><div class="nos"></div><div class="rooms"></div><div class="signs"></div>
  <button class="plus" aria-label="加一类"><span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>加一类</span></button>
  <p class="hint">抓起小人换扇窗：上下是楼层，左右是分类</p></div></div></div>`;
const 找 = (x) => 左.querySelector(x), 院 = 找('.yard'), 景 = 找('.view'), 场地 = 找('.site'), 墙 = 找('.wall'), 圈 = 找('.spot'), 加 = 找('.plus');
const 谁们 = (名) => [...(快照.组.find((g) => g.名 === 名)?.人 ?? [])].sort((a, b) => b.组长 - a.组长).map((p) => p.状态);
const 楼 = 盖楼(景, { 人们: 谁们 });
楼.墙((t) => { 墙.style.transform = t; });

// —— 摆：排法变了（窗口大小、多一个单元、调先后），从老排法慢慢走到新的 ——
let 法 = null, 从 = null, 到 = null, 起 = 0, 先看 = null; // 先看：拖着招牌时，还没定的先后
const 静 = matchMedia('(prefers-reduced-motion: reduce)');
const 放好 = (el, [a, b], [c, d]) => Object.assign(el.style, { left: `${a}px`, width: `${b - a}px`, top: `${c}px`, height: `${d - c}px` });
function 走() {
  const k = 静.matches ? 1 : Math.min(1, (performance.now() - 起) / 420);
  法 = 从 ? 掺(从, 到, 1 - (1 - k) ** 3) : 到;
  if (k >= 1) 从 = null;
  对字();
  楼.摆(法, 本.局);
  if (k < 1 && 从) requestAnimationFrame(走);
}
function 重排(一下 = false) {
  const W = 左.clientWidth, H = 左.clientHeight;
  从 = 一下 ? null : 法; 到 = 排(本.局, W, H, { 类们: 先看 ?? 本.局.类们 }); 起 = performance.now();
  场地.style.height = `${到.总高}px`;
  走();
}

// —— 字：楼号、名字、招牌。3D 那边只有楼和人 ——
const 几个 = new Map(); // 留着元素，挪的时候才有动画
function 留(父, 键, 造) {
  let el = 几个.get(键);
  if (!el) { el = 造(); el.dataset.k = 键; 几个.set(键, el); 父.append(el); }
  el.dataset.seen = '1';
  return el;
}
const 造 = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
function 对字() {
  for (const el of 几个.values()) delete el.dataset.seen;
  const { 行, 列, 井, 缝, 顶, 堂 } = 法, 住 = new Set(本.局.楼们.map((x) => x.楼));
  for (const [层, 段] of 行) {
    const el = 留(找('.nos'), `楼${层}`, () => 造(`<p class="no"><b>${层}F</b></p>`));
    放好(el, [井[0] - 48, 井[0] - 8], 段); el.toggleAttribute('data-lived', 住.has(层));
  }
  for (const x of 从高到低(本.局)) {
    const [上, 下] = 行.get(x.楼), [a, b] = 列.get(x.类 || 没分类), 里 = 下 - 上 - 板, { 窄, 一人, 字左 } = 屋里(里, b - a);
    const 房 = 留(找('.rooms'), `房${x.名}`, () => 造(`<button class="room" data-name="${esc(x.名)}"></button>`));
    放好(房, [a + 板 / 2, b - 板 / 2], [上 + 板 / 2, 下 - 板 / 2]);
    房.setAttribute('aria-label', `${x.名}，${x.楼} 楼，${x.类 || 没分类}，${x.说}`);
    const 字 = 留(墙, `字${x.名}`, () => 造(`<p class="nm"><b>${esc(x.名)}</b><small></small></p>`));
    放好(字, [a + 字左, b - 板 - 露几个(x, 里, b - a) * 一人 * 0.68], [上 + 板 / 2, 下 - 板 / 2]);
    字.toggleAttribute('data-off', !x.在); 字.toggleAttribute('data-one', 里 < 44); 字.toggleAttribute('data-slim', 窄);
    字.lastElementChild.textContent = x.说.split('，').at(-1);
  }
  for (const [类, [a, b]] of 列) {
    const 附 = 类 === 没分类, 数 = 在类(本.局, 类).length;
    const el = 留(找('.signs'), `牌${类}`, () => 造(附 ? `<div class="sign rest"><span>${没分类}</span><small></small></div>`
      : `<div class="sign" data-kind="${esc(类)}"><button class="kd">${esc(类)}</button><small></small>
        <button class="x" data-nodrag aria-label="删掉「${esc(类)}」">${叉}</button></div>`));
    const 低 = 附 && 法.总高 <= 左.clientHeight ? 51 : 67; // 附楼的牌子搁在屋顶上；楼要滚的时候招牌都停在窗口顶上，就排成一行
    Object.assign(el.style, { left: `${(a + b) / 2}px`, top: `${顶 - 低}px` });
    el.querySelector('small').textContent = 数 || '';
  }
  for (const [k, el] of 几个) if (!el.dataset.seen) { 几个.delete(k); el.remove(); }
  const 收 = 法.挤 ? 8 : 14;
  放好(加, [缝[0] + 收, 缝[1] - 收], [顶 + 4, 堂[1] - 4]);
  Object.assign(找('.hint').style, { left: `${(井[0] + 列.get(没分类)[1]) / 2}px`, top: `${堂[1] + 28}px` });
}
const 叉 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

本.听(() => { 先看 = null; 重排(); });
new ResizeObserver(() => { 楼.大小(左.clientWidth, 左.clientHeight); 重排(true); if (!滚过) 院.scrollTop = 1e6; }).observe(左);
let 滚过 = false;
院.addEventListener('scroll', () => 楼.滚(院.scrollTop));
// 自己滚：浏览器自带的滚动，字先动、3D 晚一拍，看着会抖
院.addEventListener('wheel', (e) => { e.preventDefault(); 滚过 = true; 院.scrollTop += e.deltaY; }, { passive: false });
听开关((开) => { 左.toggleAttribute('data-out', !开); setTimeout(() => 楼.停(!开着()), 开 ? 0 : 320); });

// —— 指着哪层，电梯就开到哪层；点一间冒出小卡 ——
const 亮楼 = (层, 类) => { // 拖着的时候，要去的那一层、那一类的牌子都是黑的
  左.querySelectorAll('.no').forEach((el) => el.toggleAttribute('data-on', el.textContent === `${层}F`));
  左.querySelectorAll('.sign').forEach((el) => el.toggleAttribute('data-on', !!类 && el.dataset.k === `牌${类}`));
};
院.addEventListener('pointerover', (e) => {
  const 名 = e.target.closest('.room')?.dataset.name, x = 名 && 本.局.楼们.find((y) => y.名 === 名);
  if (拖着) return;
  亮楼(x?.楼);
  if (x) { 楼.电梯(x.楼); 楼.蹦(名); }
});
const 房间 = (名) => 几个.get(`房${名}`);
const 卡 = 小卡(本, { 锚: (名) => 房间(名)?.getBoundingClientRect() });
院.addEventListener('click', (e) => { const b = e.target.closest('.room'); if (b) 卡.开(b.dataset.name, b); });

// —— 拖着一个人找窗 ——
let 拖着 = null, 上层 = null;
const 楼里 = ({ x, y }) => { const r = 场地.getBoundingClientRect(); return [x - r.left, y - r.top]; };
const 圈住 = (格) => {
  圈.toggleAttribute('data-on', !!格);
  if (!格) return;
  const [a, b] = 格.加 ? 法.缝 : 法.列.get(格.类), [c, d] = 格.加 ? [法.顶, 法.堂[1]] : 法.行.get(格.楼), 收 = !格.加 ? 板 / 2 : 法.挤 ? 8 : 14;
  放好(圈, [a + 收, b - 收], [c + 板 / 2, d - 板 / 2]);
};
能拖(院, {
  选: '.room', 滚: 院,
  拿(el, 点) {
    const x = 本.局.楼们.find((y) => y.名 === el.dataset.name);
    卡.关();
    拖着 = { x, 牌: 造(`<div class="hang"><b>${x.楼}F</b><span>${esc(x.名)}</span><small></small></div>`) };
    document.body.append(拖着.牌);
    const 宽 = 拖着.牌.offsetWidth;
    几个.get(`字${x.名}`).toggleAttribute('data-away', true);
    return { 影: 拖着.牌, 框: { left: 点.x - 宽 / 2, top: 点.y + 34, width: 宽, height: 36 } };
  },
  移(点) {
    const { x, 牌 } = 拖着, [px, py] = 楼里(点), 格 = 指哪(法, px, py), 他 = 格?.楼 && 在楼(本.局, 格.楼);
    楼.拎(x.名, px, py); 楼.指(格); 圈住(格);
    const 层 = 格?.楼 ?? x.楼;
    牌.firstElementChild.textContent = `${层}F`;
    牌.lastElementChild.textContent = 格?.加 ? '开一个新的' : 他 && 他 !== x ? `和${他.名}对调` : 格?.类 ?? '';
    牌.style.width = 'max-content';
    亮楼(层, 格?.类); 楼.电梯(层);
    if (他 && 他 !== x && 上层 !== 层) 楼.蹦(他.名);
    上层 = 层;
  },
  放(点) {
    const { x } = 拖着, 格 = 指哪(法, ...楼里(点));
    let 新 = null;
    if (格?.加) { 新 = 起个名(); 本.做(['加类', 新], ['归类', x.名, 新]); } else if (格) 本.做(['换楼', x.名, 格.楼], ['归类', x.名, 格.类]);
    收手(x.名);
    if (新) 改名(新);
    const r = 几个.get(`字${x.名}`).getBoundingClientRect();
    return { left: r.left - 40, top: r.top + r.height / 2 - 18 };
  },
  完: () => { if (拖着) 收手(拖着.x.名); },
});
function 收手(名) {
  几个.get(`字${名}`)?.removeAttribute('data-away');
  楼.指(null); 楼.放下(名); 圈住(null); 亮楼(null); 拖着 = null; 上层 = null;
}
const 起个名 = () => { let 名 = '新的一类'; for (let i = 2; 本.局.类们.includes(名); i++) 名 = `新一类${i}`; return 名; };

// —— 招牌：点了改名，拖着调先后，叉掉就删 ——
function 改名(类) {
  const 牌 = 几个.get(`牌${类}`), 原 = 牌?.querySelector('.kd');
  if (!原 || 牌.querySelector('input')) return;
  const 框 = 造(`<input data-nodrag value="${esc(类)}" aria-label="这一类叫什么">`), 说 = 造('<p class="no-good" role="alert"></p>');
  let 完了 = false;
  const 量 = () => { 框.style.width = `calc(${Math.max(2, [...框.value].length)}em + 20px)`; };
  const 定 = (要) => {
    if (完了) return;
    if (要) try { 本.做('改类名', 类, 名字行(本.局, 框.value, 类)); } catch (e) { 说.textContent = e.message; 牌.append(说); 框.focus(); return; }
    完了 = true; 框.remove(); 说.remove(); 原.hidden = false;
  };
  原.hidden = true; 原.after(框); 量();
  框.addEventListener('input', () => { 量(); 说.remove(); });
  框.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') 定(true);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); 定(false); 原.focus(); }
  });
  框.addEventListener('blur', () => { if (完了) return; try { 名字行(本.局, 框.value, 类); 定(true); } catch { 定(false); } });
  框.focus(); 框.select();
}
找('.signs').addEventListener('click', (e) => {
  const 牌 = e.target.closest('.sign[data-kind]');
  if (e.target.closest('.x')) 本.做('删类', 牌.dataset.kind); else if (e.target.closest('.kd')) 改名(牌.dataset.kind);
});
加.addEventListener('click', () => { const 新 = 起个名(); 本.做('加类', 新); 改名(新); });
let 牌动 = null;
能拖(找('.signs'), {
  选: '.sign[data-kind]',
  拿(el) { if (el.querySelector('input')) return null; 牌动 = el.dataset.kind; return { 影: el.cloneNode(true), 框: 框住(el) }; },
  移({ x }) {
    const [px] = 楼里({ x, y: 0 }), 旁 = 本.局.类们.filter((k) => k !== 牌动), 宽 = 到.列宽, 头 = 到.井[1];
    const 位 = Math.min(旁.length, Math.max(0, Math.floor((px - 头) / 宽))), 新 = [...旁.slice(0, 位), 牌动, ...旁.slice(位)];
    if ((先看 ?? 本.局.类们).join() !== 新.join()) { 先看 = 新; 重排(); }
  },
  放() {
    const 序 = 先看?.indexOf(牌动) ?? -1, 段 = 到.列.get(牌动), r = 场地.getBoundingClientRect(), 牌 = 几个.get(`牌${牌动}`);
    if (序 >= 0) 本.做('挪类', 牌动, 序);
    return { left: r.left + (段[0] + 段[1]) / 2 - 牌.offsetWidth / 2, top: r.top + 到.顶 - 67 };
  },
  完() { 牌动 = null; if (先看) { 先看 = null; 重排(); } },
});
const 框住 = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
window.__楼 = { 楼, get 法() { return 法; }, 几个 };
