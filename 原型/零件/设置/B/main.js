// 「设置」那一页：一栋楼铺满这一页。「我的办公室」把它嵌在左边（我的办公室/设置.js），嵌着时底是透明的。
// 有看板服务就是真的：谁住几楼、归哪一类照快照来，改一下存一下；单独打开、没有看板服务，用编的项目，改了不存。
//   嵌着时：画好了往外说 { 设置: '好了' }；网址带 等 的先黑着灯，收到 { 设置: '亮相' } 才亮
import { live } from '../../../办公楼/office/feed.js';
import { 捎出去 } from '../../共用/捎话.js';
import { 冒一句 } from '../共用/冒一句.js';
import { 说不通 } from '../共用/楼类.js';
import { 一栋楼 } from './一栋楼.js';

const 嵌着 = window.self !== window.top;
document.documentElement.toggleAttribute('data-in', 嵌着);
async function 编的() {
  const [{ 快照 }, { 从快照 }, { 记事本 }] = await Promise.all([import('../共用/样例.js'), import('../共用/料.js'), import('../共用/楼类.js')]);
  return 记事本(从快照(快照));
}
const 本 = live ? await (await import('../共用/真账本.js')).真账本() : await 编的();

let 能撤 = false;
const 冒 = 冒一句(document.getElementById('say'), 撤);
async function 撤() {
  if (!能撤) return;
  try { await 本.撤(); } catch (e) { if (!(e instanceof 说不通)) throw e; 冒(e.message, { 秒: 4 }); }
}
本.听((事) => {
  能撤 = 事.能撤;
  if (事.话) 冒(事.话, { 能撤: 能撤 && 事.话 !== '改回来了' }); // 没话的是别处变的，不出声
});
const 房 = 一栋楼({ 本, 左: document.getElementById('left'), 冒 });

addEventListener('keydown', (e) => { // ⌘Z：那句话走了以后也还撤得了
  if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.target.closest?.('input')) return;
  e.preventDefault();
  if (!e.repeat) 撤();
});
addEventListener('message', (e) => { if (e.source === window.parent && e.data?.设置 === '亮相') 房.亮相(); });
addEventListener('pagehide', () => 房.收()); // 关上设置，整个框就拿掉了：显卡里占的还回去
捎出去();
window.__楼 = 房; // 看的时候、量的时候、走查用
await 房.好了;
if (嵌着) window.parent.postMessage({ 设置: '好了' }, '*');
if (!new URLSearchParams(location.search).has('等')) 房.亮相();
