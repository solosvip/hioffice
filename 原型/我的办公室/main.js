// 我的办公室：会场一直在左边，右边是一本能翻的册子，册子边上竖着五张标签（用户 2026-12-23 从三种摆法里挑的，工单 32）。
// 翻到「在等你」就是早会自己的侧栏；翻到别的，册子从侧栏那儿长出来，会场跟着让，镜头一帧一帧重新取景。
// 右下角能拨成极简（两版.js）：左边不放小人，铺上长河，右边定成侧栏那么宽。
import { live } from '../办公楼/office/feed.js';
import { 五块, 嵌早会, 装块 } from './五块.js';
import { 递进去 } from '../零件/共用/捎话.js';
import { 假总控 } from '../零件/跟总控说/共用/假总控.js';
import { 真总控 } from '../零件/跟总控说/共用/真总控.js';
import { 话筒 } from '../零件/跟总控说/B/话筒.js';
import { 摆标签 } from './标签.js';
import { 跟着料 } from './料.js';
import { 算要紧 } from './算要紧.js';
import { 两版 } from './两版.js';
import { 在等你, 一页, 标签, 版式, 是竖的, 并排, 筒宽 } from './摆.js';

const 号们 = 五块.map((x) => x.号), 首 = 号们[0];
const 面 = document.getElementById('leaf'), 场 = document.getElementById('scene'), 根 = document.documentElement;
let 现 = 号们.includes(decodeURIComponent(location.hash.slice(1))) ? decodeURIComponent(location.hash.slice(1)) : 首;

const 宽 = () => innerWidth, 高 = () => innerHeight;
const 版 = 两版(document.getElementById('mode'), 换版);
// 极简时左边画什么：长河 或 清单，两种还等用户挑（工单 35），网址带 ?左=清单 看另一种
const 极简画 = new URLSearchParams(location.search).get('左') ?? '长河', 画什么 = () => (版.极简 ? 极简画 : '会场');
const 定栏 = () => 画什么() === '长河'; // 长河铺满左边：右边翻到哪页都一样宽，左边一点不动；「动态」就是它，不用再有那张标签
const 有的 = () => (定栏() ? 号们.filter((x) => x !== '动态') : 号们);
if (!有的().includes(现)) 现 = 首;
const 等你位 = () => 在等你(宽(), 高());
const 筒在会场 = () => !是竖的(宽(), 高()); // 上下排时话筒站在册子下面，会场不用给它留地方
const 会 = 嵌早会(场, { inset: 等你位().让, side: 现 === 首, esc: 现 === 首, mic: 筒在会场(), lay: 版式(宽(), 高()), look: 画什么() });
const 筒 = 话筒(live ? 真总控() : 假总控()); // 假的只会背台词：只给没有看板服务、单独打开的原型用
const 签们 = 摆标签(document.getElementById('tabs'), 去);
跟着料((料们) => 签们.写(算要紧(料们)));

// —— 四块：每块一页，都装好了藏着，翻到就在，不用等 ——
const 页们 = new Map(号们.slice(1).map((号) => {
  const 页 = document.createElement('div'), 台 = document.createElement('div');
  页.className = 'page'; 页.id = `page-${号}`; 页.setAttribute('role', 'tabpanel'); 页.setAttribute('aria-labelledby', `tab-${号}`);
  台.className = 'host'; 页.append(台); 面.append(页);
  return [号, { 号, 页, 台, 框: null, 件: null, 高: 0, 缩过: 1 }];
}));
function 装(块) {
  if (块.框) return;
  const 报高 = (高) => {
    块.高 = 高;
    块.页.classList.add('ready');
    摆一页(块);
    装下一块();
  };
  const { 至少 } = 一页(块.号, 宽(), 高(), { 定栏: 定栏() });
  块.件 = 装块(块.台, 块.号, { 最小: 1, 撑满: true, 至少, 素: 版.极简, 报高 }); // 缩多少由 摆.js 定，这里不让它再缩；撑满：它看得到有多高能用
  块.框 = 块.件.框;
}
// 在会场里点了小人、或点了「查看」：翻回「在等你」，那一组的事写在那儿
addEventListener('message', (e) => { if (e.source === 会.框.contentWindow && e.data?.早会 === '看组') 去(首); });
// 会场先出来，另外几块再一块一块装：一起装会把会场卡住
const 闲时 = window.requestIdleCallback?.bind(window) ?? ((f) => setTimeout(f, 200)); // Mac 应用用的网页内核没有前一个
function 装下一块() { const 下 = [...页们.values()].find((x) => !x.框 && 有的().includes(x.号)); if (下) 闲时(() => 装(下), { timeout: 800 }); }
setTimeout(装下一块, 900);

// —— 摆 ——
const 减动 = matchMedia('(prefers-reduced-motion: reduce)');
const 侧栏位 = () => 等你位().面;

// 会场让到册子边上：册子左边在 左（竖排时上边在 上）。
// 侧实：早会自己的侧栏有多实（0～1）。翻开、收回时它贴着册子左边一起走，和玻璃上的新内容叠着一出一进，哪一帧都不是空白
let 侧实 = 现 === 首 ? 1 : 0, 跟着 = 0;
function 让会场(左, 上) {
  const W = 宽(), H = 高(), { 让, 栏 } = 等你位(), 露 = 侧实 > 0, side = 露, show = 侧实;
  const inset = 是竖的(W, H) ? (露 ? 让 : [0, 0, H - 上, 0]) : [0, Math.max(0, W - 左 - (露 ? 栏 : 0)), 0, 0];
  会.让({ side, show, inset, mic: 筒在会场(), lay: 版式(W, H) }); // 版式照整个窗口定：会场变窄的半路上，早会不会自己改成上下排
}
const 淡 = 160; // 早会的侧栏淡掉、淡出来要多久（毫秒）
function 跟(动) { // 册子在动时，每一帧都让到它边上，镜头就一帧一帧跟着重新取景
  cancelAnimationFrame(跟着);
  let 上回 = performance.now();
  const 一步 = (时) => {
    const r = 面.getBoundingClientRect(), 要 = 现 === 首 ? 1 : 0, 步 = 动 && !减动.matches ? Math.max(0, 时 - 上回) / 淡 : 1;
    上回 = 时;
    侧实 = 要 ? Math.min(1, 侧实 + 步) : Math.max(0, 侧实 - 步);
    让会场(Math.round(r.left), Math.round(r.top));
    if (面.getAnimations().length || 侧实 !== 要) 跟着 = requestAnimationFrame(一步);
  };
  一步(上回);
}
// 册子去 位；盖：窗口太小、册子整个盖上来，会场留着原来的样子淡掉。
// 从盖着的样子出来：会场早淡掉了，直接摆到位再淡回来，不从一条缝里长出来
function 动(位, { 盖 = false, 直接 = false } = {}) {
  const 原来盖 = 场.classList.contains('away'), 左 = 宽() - 位.右 - 位.宽, 竖 = 是竖的(宽(), 高());
  Object.assign(面.style, { right: `${位.右}px`, top: `${位.上}px`, width: `${位.宽}px`, height: `${位.高}px` });
  场.classList.toggle('away', 盖);
  // 话筒站在会场底下正中，和册子同样快慢地滑过去；上下排时和标签排在一条里，右边和册子对齐（话筒.css、样子.css）
  const 会场宽 = 竖 ? 宽() : 盖 ? 宽() - 位.右 : 现 === 首 || 定栏() ? 等你位().会场 : 左;
  根.style.setProperty('--mic-x', `${并排(宽(), 高()) ? 宽() - 位.右 - 筒宽 / 2 : 会场宽 / 2}px`);
  根.style.setProperty('--stage-w', `${会场宽}px`);
  cancelAnimationFrame(跟着);
  if (盖) return;
  if (原来盖) { 侧实 = 现 === 首 ? 1 : 0; 让会场(左, 位.上); } else 跟(!直接);
}
function 摆一页(块, 直接) {
  const { 面: 位, 盖, 至少, 台 } = 一页(块.号, 宽(), 高(), { 内容高: 块.高, 缩过: 块.缩过, 定栏: 定栏() });
  块.缩过 = 台.比;
  块.件?.改({ 至少 });
  Object.assign(块.台.style, { left: `${台.左}px`, top: `${台.上}px`, width: `${台.宽}px`, height: `${台.高}px`, transform: `scale(${台.比})` });
  // 页贴着册子的右边和上边，册子变宽变窄时里面的字不动。减 2 是玻璃那圈描边
  Object.assign(块.页.style, { width: `${位.宽 - 2}px`, height: `${位.高 - 2}px` });
  if (块.号 === 现) 动(位, { 盖, 直接 });
}

// —— 翻：册子从早会侧栏那儿长出来、收回去；尺寸、会场、新旧两页一起变 ——
function 翻到(号) {
  const 第 = 号们.indexOf(号);
  for (const { 号: x, 页 } of 页们.values()) { 页.classList.toggle('on', x === 号); 页.classList.toggle('past', 号们.indexOf(x) < 第); }
}
export function 去(号) {
  if (号 === 现 || !有的().includes(号)) return;
  现 = 号;
  会.让({ esc: 号 === 首 });
  签们.选(号);
  if (号 === 首) { 面.classList.remove('on'); 动(侧栏位()); return; } // 那一页留在玻璃上，跟着玻璃一起淡掉
  if (!面.classList.contains('on') && !面.getAnimations().length) { // 从收好的样子翻开：先放到侧栏那儿，新的一页直接在玻璃上，跟着玻璃一起出来
    面.classList.add('still');
    const 位 = 侧栏位();
    Object.assign(面.style, { right: `${位.右}px`, top: `${位.上}px`, width: `${位.宽}px`, height: `${位.高}px` });
    翻到(号);
    面.getBoundingClientRect();
    面.classList.remove('still');
  } else 翻到(号);
  面.classList.add('on');
  装(页们.get(号));
  摆一页(页们.get(号));
}

function 摆全(直接) {
  const 位 = 标签(宽(), 高(), 有的().length), 一条 = 并排(宽(), 高());
  根.dataset.form = 是竖的(宽(), 高()) ? 'tall' : 'wide';
  根.toggleAttribute('data-row', 一条);
  根.style.setProperty('--mic-w', 一条 ? `${筒宽}px` : '');
  签们.摆(位);
  根.style.setProperty('--mode-right', `${位.左 + (一条 ? 筒宽 + 8 : 0)}px`);
  根.style.setProperty('--mode-bottom', `${一条 ? 20 : 高() - 位.上 - 位.高}px`); // 一条时和话筒对着同一条中线：话筒离底 16、高 52，它高 44
  for (const 块 of 页们.values()) { 块.缩过 = 1; 摆一页(块, 直接); }
  if (现 === 首) 动(侧栏位(), { 直接 });
}
// —— 开场、窗口变大变小：直接到位，不做动作 ——
function 重摆() {
  根.classList.add('still');
  摆全(true);
  面.getBoundingClientRect();
  requestAnimationFrame(() => 根.classList.remove('still'));
}
// —— 拨成标准或极简：左边当场换，右边滑到新的位置。正看着「动态」拨成极简，它就到左边去了，右边回「在等你」 ——
function 换版() {
  会.让({ look: 画什么() });
  签们.留(有的());
  for (const { 件 } of 页们.values()) 件?.改({ 素: 版.极简 });
  if (!有的().includes(现)) 去(首);
  摆全(false);
  setTimeout(装下一块, 900); // 换回标准：「动态」那页还没装过的补上
}
签们.留(有的()); 签们.选(现); 翻到(现);
if (现 !== 首) { 装(页们.get(现)); 面.classList.add('on'); }
重摆();
addEventListener('resize', 重摆);

// —— 键盘：1～5 翻到那一页。Esc 一次退一层：右边翻着别的，先回「在等你」；已经在了，才关掉开着的题、请台上的人回座位（早会自己管）。
// 焦点在外面、在会场里、在哪一页里，都是这个顺序。话筒开着时 Esc 归它 ——
function 按键(键) {
  if (键 === 'Escape') { if (现 === 首) 递进去(会.框, 键); else 去(首); }
  else if (/^[1-5]$/.test(键)) 去(有的()[键 - 1]);
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.target.closest?.('input, textarea')) return;
  if (e.key === 'Escape' && 筒.开着()) return;
  按键(e.key);
}, true);

window.__办公室 = { 去, 会, 筒, 页们, 版, get 现() { return 现; } }; // 测试用
