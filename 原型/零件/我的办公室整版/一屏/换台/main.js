// A · 换台：一屏只放一块，早会是第一台；底下一条换台，正中是随身话筒。
// 1～5 去那一台，← → 前后换，两指左右滑也行，Esc 回早会。
import { 五块, 嵌早会, 装块 } from '../../../../我的办公室/五块.js';
import { 假总控 } from '../../../跟总控说/共用/假总控.js';
import { 话筒 } from '../../../跟总控说/B/话筒.js';
import { 走廊 } from './走廊.js';
import { 底栏, 楼层页 } from './底栏.js';
import { 横滑 } from './手势.js';
import { 排, 最宽 } from './摆板.js';
import { 小人们, 闲着的 } from './小人.js';
import { 最要紧在 } from './看哪.js';

const 屋 = document.getElementById('rooms'), nav = document.getElementById('bar');
const 几台 = 五块.map((x) => x.号);
屋.innerHTML = [...几台, '楼层'].map((号) => `<section class="room" data-room="${号}"><div class="${号 === '早会' ? 'meet' : 'block'}"></div></section>`).join('');
const 里 = (号) => 屋.querySelector(`[data-room="${号}"] > div`);

const 栏 = 底栏(nav, (号) => 廊.去(号));
const 廊 = 走廊(屋, [...几台, '楼层'], {
  变: (号) => { 栏.选(号); 装上(号); 换人(false); },
  到: (号) => { if (号 === '楼层') location.href = 楼层页; else 人们?.到了(); },
  随: ({ 格, ...走 }) => 人们?.随({ ...走, 格们: [...格].filter(([号]) => 装了.get(号)?.人).map(([, i]) => i) }),
});
const 筒 = 话筒(假总控());
栏.选('早会');
let 睡 = 0;
function 醒着(毫秒) { 屋.toggleAttribute('data-awake', true); clearTimeout(睡); if (毫秒) 睡 = setTimeout(() => 屋.removeAttribute('data-awake'), 毫秒); }
醒着();
addEventListener('pageshow', (e) => { if (e.persisted) 廊.去('早会', true); }); // 从楼层页按「后退」回来

// —— 早会：底下给这条让位。它自己的侧栏离边 16，侧栏和这条之间要 8 ——
const 底下 = () => Math.round(innerHeight - nav.getBoundingClientRect().top);
const 让位 = () => [0, 0, 底下() + 8 - (innerWidth > 760 ? 16 : 12), 0];
const 早会 = 嵌早会(里('早会'), { inset: 让位() });
addEventListener('resize', () => { 醒着(都好了() ? 600 : 0); 早会.让({ inset: 让位() }); });

// —— 另外四台：早会先出来，再一台一台装好；还没轮到就点了它，马上装。怎么摆由 摆板.js 算 ——
const 装了 = new Map(), 都好了 = () => 屋.querySelectorAll('.block[data-ready]').length === 几台.length - 1, 有人 = 闲着的().length > 0;
function 装上(号) {
  if (装了.has(号) || 号 === '早会' || 号 === '楼层') return;
  const host = 里(号), 这台 = { 倍: 1, 人: null };
  let 高 = 0;
  const { 框, 放不下 } = 装块(host, 号, { 报高(多高) {
    高 = 多高; 摆好();
    host.toggleAttribute('data-ready', true);
    if (都好了()) { 醒着(600); 请人(); }
  } });
  装了.set(号, 这台);
  // host 按放大前的大小排，再整个放大
  const 摆好 = () => {
    if (!高) return;
    const 上面 = innerHeight - 底下(), { 倍, 顶, 人 } = 排({ 高, 宽: innerWidth, 上面, 有人 });
    const 宽 = 最宽 + Math.floor((innerWidth / 倍 - 最宽) / 16) * 16;
    host.style.cssText = 倍 === 1 ? '' : `left:${Math.round((innerWidth - 宽 * 倍) / 2)}px;width:${宽}px;height:${(上面 + 24) / 倍}px;transform:scale(${倍})`;
    框.style.top = `${顶}px`;
    host.toggleAttribute('data-long', 放不下());
    Object.assign(这台, { 倍, 人 });
    if (号 === 廊.在()) 换人(!屋.getAnimations().length); // 正滑着就别一步到位，等滑完
  };
  new ResizeObserver(摆好).observe(框);
  addEventListener('resize', 摆好);
  框.addEventListener('load', 装下一台, { once: true });
}

// —— 小人：四台板子都好了才请来，只有一份，站在走廊外面 ——
let 人们 = null;
function 请人() {
  if (人们 || !有人 || innerWidth <= 760) return;
  人们 = 小人们(document.getElementById('crew'), () => { // 最要紧的那处眼下在屏幕上的横坐标，板子滑着也跟得上
    const 号 = 廊.在(), r = 里(号).getBoundingClientRect(), 宽 = 最宽 * (装了.get(号)?.倍 ?? 1);
    return r.left + (r.width - 宽) / 2 + (最要紧在[号] ?? 0.5) * 宽;
  });
  换人(true);
}
// 眼前这台换了，或者窗口变大小了。马上 是不用走过去
function 换人(马上) {
  const 样 = 装了.get(廊.在())?.人;
  if (人们 && 样) 人们.站(样, 马上);
  if (马上) 人们?.随({ 从: 0, 往: 0, 毫秒: 0, 格们: 样 ? [0] : [] });
}
const 装下一台 = () => { const 号 = 几台.slice(1).find((x) => !装了.has(x)); if (号) 装上(号); };
早会.框.addEventListener('load', 装下一台, { once: true });

// —— 键盘和两指滑 ——
const 滑 = 横滑({
  推: (多少) => 廊.拖(多少, 几台[几台.indexOf(廊.在()) + Math.sign(多少)]),
  换: (向) => 挪(向),
  松: () => 廊.松(),
});
function 挪(向) { const 号 = 几台[几台.indexOf(廊.在()) + 向]; if (号) 廊.去(号); else 廊.松(); }
const 正打字 = (e) => e.isComposing || e.target.closest?.('input, textarea, select, [contenteditable]');
function 按键(e) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || 筒.开着() || 正打字(e)) return;
  if (几台[+e.key - 1]) 廊.去(几台[+e.key - 1]);
  else if (e.key === 'Escape') 廊.去('早会');
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') 挪(e.key === 'ArrowLeft' ? -1 : 1);
}
addEventListener('keydown', 按键, true); // 赶在话筒收起来之前看它开没开着：开着时 Esc 只收话筒
addEventListener('wheel', 滑, { passive: true }); // 嵌着的那几页里的键和横滑，共用/捎话.js 会捎出来，当这一页自己收到的

window.__台 = { 廊, 筒 }; // 测试脚本用
