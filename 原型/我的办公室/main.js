// 我的办公室：会场铺满整窗，右边是早会自己那条侧栏，玻璃边上竖着五张标签（用户 2026-12-23 从三种摆法里挑的，工单 32）。
// 「进行中」就是侧栏自己；翻到用量、出问题、定时，那一页站到同一块玻璃上：旧的字淡掉、新的淡进来，别的都不动（工单 37）。
// 点「动态」是换成极简：小人收走，长河铺到左边，这张标签在原地换成「会场」，再点就换回来。和拨右下角的开关是一回事（两版.js）。
// 点齿轮（或 Mac 菜单的 ⌘,）开设置：左边让给那栋楼，右边照旧是「进行中」；设置.js。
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
import { 设置层 } from './设置.js';
import { 玻璃, 里面, 标签, 版式, 是竖的, 并排, 开关, 左边, 筒宽 } from './摆.js';

const 号们 = 五块.map((x) => x.号), 首 = 号们[0], 左边的 = '动态'; // 左边的：不在右边翻，点它是把左边换成另一种
const 设 = '设置'; // 不占标签：现 是它时，右边照旧是「进行中」
const 叶 = document.getElementById('leaf'), 场 = document.getElementById('scene'), 层 = document.getElementById('settings'), 根 = document.documentElement;
const 宽 = () => innerWidth, 高 = () => innerHeight;

const 想看 = decodeURIComponent(location.hash.slice(1));
const 版 = 两版(document.getElementById('mode'), 换版, 想看 === 左边的 ? '极简' : undefined);
const 画什么 = () => (版.极简 ? '长河' : '会场');
let 现 = 想看 === 设 || (号们.includes(想看) && 想看 !== 左边的) ? 想看 : 首;
let 开前 = 首; // 开设置之前在哪一页：关上回那儿
const 右边 = () => (现 === 设 ? 首 : 现);
const 清井号 = () => history.replaceState(null, '', location.pathname + location.search);
if (想看 === 设) 清井号(); // 认过就清掉，刷新不会又开
const 筒在会场 = () => !是竖的(宽(), 高()); // 上下排时话筒站在玻璃下面，会场不用给它留地方
const 会 = 嵌早会(场, { inset: 玻璃(宽(), 高()).让, show: 右边() === 首, mic: 筒在会场(), lay: 版式(宽(), 高()), look: 画什么(), rest: 现 === 设 });
const 筒 = 话筒(live ? 真总控() : 假总控()); // 假的只会背台词：只给没有看板服务、单独打开的原型用
const 签们 = 摆标签(document.getElementById('tabs'), 去);
跟着料((料们) => 签们.写(算要紧(料们)));

// —— 用量、出问题、定时：每块一页，装好了藏着，翻到就在，不用等 ——
const 页们 = new Map(号们.filter((x) => x !== 首 && x !== 左边的).map((号) => {
  const 页 = document.createElement('div'), 台 = document.createElement('div');
  页.className = 'page'; 页.id = `page-${号}`; 页.setAttribute('role', 'tabpanel'); 页.setAttribute('aria-labelledby', `tab-${号}`);
  台.className = 'host'; 页.append(台); 叶.append(页);
  return [号, { 号, 页, 台, 框: null }];
}));
// 缩多少由 摆.js 定，这里不让它再缩；素：右边只有一栏宽，不画小人头像，3D 那一套也就不用装
function 装(块) {
  if (块.框) return;
  const 报高 = () => { 块.页.classList.add('ready'); 装下一块(); };
  块.框 = 装块(块.台, 块.号, { 最小: 1, 素: true, 报高 }).框;
}
// 「定时」里点了一句样例：放进话筒，改不改、发不发都由他。只认自己嵌着的那几块发来的，只收字、限长度
addEventListener('message', (e) => {
  const 句 = e.data?.说一句;
  if (typeof 句 === 'string' && [...页们.values()].some((x) => x.框?.contentWindow === e.source)) 筒.放进(句.slice(0, 200));
});
// 会场先出来，另外几块再一块一块装：一起装会把会场卡住
const 闲时 = window.requestIdleCallback?.bind(window) ?? ((f) => setTimeout(f, 200)); // Mac 应用用的网页内核没有前一个
function 装下一块() { const 下 = [...页们.values()].find((x) => !x.框); if (下) 闲时(() => 装(下), { timeout: 800 }); }
setTimeout(装下一块, 900);

// —— 翻：往下翻，新的从下面上来，旧的往上走；往上翻反过来。侧栏在最上面，早会那边和这里同一下、同样快慢（进度/M/侧栏.css） ——
function 翻到(号) {
  const 第 = 号们.indexOf(号);
  for (const { 号: x, 页 } of 页们.values()) { 页.classList.toggle('on', x === 号); 页.classList.toggle('past', 号们.indexOf(x) < 第); }
  if (页们.has(号)) 装(页们.get(号));
}
function 去(号) {
  if (号 === 左边的) return 版.拨(版.极简 ? '标准' : '极简');
  if (号 === 现 || !(号 === 设 || 号们.includes(号))) return;
  if (号 === 设) 开前 = 现;
  现 = 号;
  上场();
}
// 照 现 摆出来：右边哪一页、左边歇不歇、齿轮和话筒
function 上场() {
  const 页 = 右边();
  会.让({ show: 页 === 首, rest: 现 === 设 });
  签们.选(页);
  翻到(页);
  设置.开着(现 === 设);
  让筒();
}
const 设置 = 设置层({ 齿: document.getElementById('gear'), 层, 开关: () => 去(现 === 设 ? 开前 : 设) });
// Mac 菜单的「设置…」只改 #
addEventListener('hashchange', () => {
  if (decodeURIComponent(location.hash.slice(1)) !== 设) return;
  清井号();
  去(设);
});
// 早会那边捎来的。看组：点了小人、或点了「查看」，翻回「进行中」，那一组的事写在那儿（开着设置也这样关上）；
// 答题：题打开着，话筒让到窗口底下，不压着「提交给 AI」那一排。开着设置也让（楼的地面在那儿）。上下排时它本来就不站在会场里，不用让
let 答着 = false;
const 让筒 = () => 筒.让((答着 || 现 === 设) && 筒在会场());
addEventListener('message', (e) => {
  if (e.source !== 会.框.contentWindow) return;
  if (e.data?.早会 === '看组') 去(首);
  if (e.data?.早会 === '答题') { 答着 = !!e.data.开; 让筒(); }
});

// —— 摆：窗口多大、哪一版，各样东西就在哪 ——
function 摆全() {
  const W = 宽(), H = 高(), { 让, 面, 会场 } = 玻璃(W, H), 一条 = 并排(W, H), 签位 = 标签(W, H), 位 = 里面(W, H);
  根.dataset.form = 是竖的(W, H) ? 'tall' : 'wide';
  根.toggleAttribute('data-row', 一条);
  根.style.setProperty('--mic-w', 一条 ? `${筒宽}px` : '');
  // 话筒站在会场底下正中；和标签排在一条里时站在最右头，右边和玻璃对齐。开关在上下排时跟着标签走（两版.css），
  // 一条时夹在标签和话筒中间，和话筒对着同一条中线：话筒离底 16、高 52，它高 44
  const 量 = {
    'mic-x': 一条 ? 面.左 + 面.宽 - 筒宽 / 2 : 会场 / 2, 'stage-w': 会场,
    'mode-right': 签位.左 + (一条 ? 筒宽 + 8 : 0), 'mode-bottom': 一条 ? 20 : H - 签位.上 - 签位.高,
  };
  量['gear-right'] = 量['mode-right'] + 开关(W) + 8; // 上下排时齿轮站在开关左边隔 8，和它同一条中线（开关那一条高 44，齿轮高 40）
  量['gear-bottom'] = 量['mode-bottom'] + 2;
  for (const [k, n] of Object.entries(量)) 根.style.setProperty(`--${k}`, `${n}px`);
  Object.assign(层.style, { width: `${左边(W, H).宽}px`, height: `${左边(W, H).高}px` });
  Object.assign(叶.style, { left: `${面.左 + 1}px`, top: `${面.上 + 1}px`, width: `${面.宽 - 2}px`, height: `${面.高 - 2}px` }); // 1 是玻璃边上那圈亮线
  for (const { 台 } of 页们.values()) {
    Object.assign(台.style, { left: `${位.左}px`, top: `${位.上}px`, width: `${位.宽}px`, height: `${位.高}px`, transform: `scale(${位.比})` });
  }
  会.让({ inset: 让, mic: 筒在会场(), lay: 版式(W, H), look: 画什么() });
  签们.摆(签位);
  让筒();
}
// 开场、窗口变大变小：直接到位，不做动作
function 重摆() {
  根.classList.add('still');
  摆全();
  叶.getBoundingClientRect();
  requestAnimationFrame(() => 根.classList.remove('still'));
}
// 拨成极简或标准：左边换一种画法，第二张标签跟着换字，右边都回「进行中」
function 换版() {
  签们.左边是(画什么());
  去(首);
  摆全();
}
签们.左边是(画什么()); 上场();
重摆();
addEventListener('resize', 重摆);

// —— 键盘：1～5 翻到那一张标签（2 是换左边）——
// Esc 一次退一层：开着设置先关上，回开之前那一页；右边翻着别的，先回「进行中」；已经在了，才关掉开着的题、请台上的人回座位（早会自己管）。
// 焦点在外面、在会场里、在哪一页里，都是这个顺序。话筒开着时 Esc 归它
function 按键(键) {
  if (键 === 'Escape') { if (现 === 设) 去(开前); else if (现 === 首) 递进去(会.框, 键); else 去(首); }
  else if (/^[1-5]$/.test(键)) 去(号们[键 - 1]);
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.target.closest?.('input, textarea')) return;
  if (e.key === 'Escape' && 筒.开着()) return;
  if (!e.repeat) 按键(e.key); // 按住不放只算一下
}, true);

window.__办公室 = { 去, 会, 筒, 页们, 版, get 现() { return 现; } }; // 测试用
