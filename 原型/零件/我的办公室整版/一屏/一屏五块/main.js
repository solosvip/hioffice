// 一屏五块：早会铺满整屏当底，另外四块各画成一张小样浮在边上；点哪张，哪张从原地长大，会场退到后面去。
// 怎么摆在 摆.js，小样在 小样.js 和 画/，长大和收回在 长大.js。1 回早会，2～5 去那一块，Esc 收回。
import { 嵌早会 } from '../../../../我的办公室/五块.js';
import { 话筒 } from '../../../跟总控说/B/话筒.js';
import { 假总控 } from '../../../跟总控说/共用/假总控.js';
import { 摆 } from './摆.js';
import { 小样, 顺序 } from './小样.js';
import { 长大 } from './长大.js';

const 页 = document.documentElement, 选 = (s) => document.querySelector(s);
const 现摆 = () => 摆({ 宽: innerWidth, 高: innerHeight, 应用: 页.classList.contains('in-app') });
let 摆法 = 现摆(), 键盘开的 = false;

const 样 = 小样(选('#tiles'), { 点: (号, 键盘) => 点(号, 键盘) });
照着摆();
const 早 = 嵌早会(选('#scene'), { inset: 摆法.让, mic: true });
const 大块 = 长大({
  小样们: 样.们, 摆法: () => 摆法,
  变(号, 旧) {
    样.开(号);
    页.toggleAttribute('data-open', !!号);
    if (!号 && document.activeElement !== 早.框) 焦点回(旧); // 点到早会里去的，焦点归早会
  },
});
const 筒 = 话筒(假总控());

function 照着摆() {
  页.dataset.form = 摆法.式;
  页.dataset.size = 摆法.大;
  页.toggleAttribute('data-cover', 摆法.幕 === innerWidth);
  for (const [名, 数] of Object.entries({ len: 摆法.长, 'mic-x': 摆法.筒, top: 摆法.台.上, veil: 摆法.幕 })) 页.style.setProperty(`--${名}`, `${数}px`);
  样.画(摆法);
}
addEventListener('resize', () => {
  摆法 = 现摆();
  照着摆();
  早.让({ inset: 摆法.让 });
  大块.重摆();
});

function 点(号, 键盘) {
  键盘开的 = 键盘;
  if (大块.开着() === 号) 大块.收(); else 大块.开(号);
}
// 收回以后焦点回到那张小样。蓝圈只给键盘走到的：鼠标点开的，收回来不画
function 焦点回(号) {
  const 钮 = 样.们[号].querySelector('.hit');
  钮.toggleAttribute('data-quiet', !键盘开的);
  钮.addEventListener('blur', () => 钮.removeAttribute('data-quiet'), { once: true });
  钮.focus({ preventScroll: true });
}

// 点空处就收回：会场那边有一层幕接着；右边侧栏没盖住，点它是点在早会里，这一页只看得到焦点归了早会
选('#veil').addEventListener('click', () => 大块.收());
addEventListener('blur', () => setTimeout(() => { if (document.activeElement === 早.框) 大块.收(); }));

// 键盘。话筒开着时都归话筒；焦点在嵌着的哪一块里，按键由 共用/捎话.js 捎出来，在这里当自己收到的
function 按(键) {
  if (键 === 'Escape') { 大块.收(); return true; }
  if (键 === '1') { 大块.收(); 早.框.focus(); return true; }
  const 号 = 顺序[Number(键) - 2];
  if (!号) return false;
  const 钮 = 样.们[号].querySelector('.hit');
  钮.removeAttribute('data-quiet');
  钮.focus({ preventScroll: true });
  键盘开的 = true;
  大块.开(号);
  return true;
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || 筒.开着() || e.target.closest?.('input, textarea')) return;
  if (按(e.key)) e.preventDefault();
}, true);

// 早会露面以后，小样一张张浮上来；再趁空把四块挨个备好，点开就是现成的
function 露面() {
  if ('ready' in 页.dataset) return;
  页.dataset.ready = '';
  顺序.forEach((号, i) => setTimeout(() => 大块.备好(号), 1200 + i * 250));
}
addEventListener('message', (e) => { if (e.source === 早.框.contentWindow && e.data?.早会 === '在') 露面(); });
setTimeout(露面, 4000); // 早会迟迟不来，小样也不能一直不见

window.__五 = { 大块, 摆法: () => 摆法, 早, 筒 }; // 测试用
