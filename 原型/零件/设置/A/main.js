// 设置 A · 分类盒子：右边玻璃里翻出一页，一类一个盒子，把项目的名字牌拖进哪个盒子就归哪一类；左边真会场当场跟着换座位。
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';
import { 办公室 } from '../共用/办公室.js';
import { 小卡 } from '../共用/小卡.js';
import { 快照 } from '../共用/样例.js';
import { 在类, 没分类 } from '../共用/楼类.js';
import { 能拖 } from '../共用/拖.js';

const { 本, 叶 } = 办公室({ 快照, 占右边: true });
const 牌 = (x) => `<button class="tag" data-name="${esc(x.名)}">
  <img src="${头像(x.样, { px: 28 })}" width="28" height="28" alt=""><b>${x.楼}F</b>${esc(x.名)}</button>`;
function 画() {
  const 盒 = (类) => `<section class="box" data-kind="${esc(类)}"><h3>${esc(类)}</h3><div>${在类(本.局, 类).map(牌).join('')}</div></section>`;
  叶.innerHTML = `<div class="wrap">${[...本.局.类们, 没分类].map(盒).join('')}</div>`;
}
画();
本.听(画);
const 找牌 = (名) => 叶.querySelector(`[data-name="${CSS.escape(名)}"]`);
const 卡 = 小卡(本, { 锚: (名) => 找牌(名)?.getBoundingClientRect() });
叶.addEventListener('click', (e) => { const b = e.target.closest('.tag'); if (b) 卡.开(b.dataset.name, b); });
能拖(叶, {
  选: '.tag', 滚: 叶,
  拿: (el) => { 卡.关(); return { 影: el.cloneNode(true), 框: el.getBoundingClientRect() }; },
  移: ({ x, y }) => {
    const 到 = document.elementFromPoint(x, y)?.closest('.box');
    叶.querySelectorAll('.box').forEach((b) => b.classList.toggle('over', b === 到));
  },
  放: ({ x, y }, el) => {
    叶.querySelectorAll('.box').forEach((b) => b.classList.remove('over'));
    const 到 = document.elementFromPoint(x, y)?.closest('.box'), 名 = el.dataset.name;
    if (!到) return null;
    本.做('归类', 名, 到.dataset.kind);
    return 找牌(名).getBoundingClientRect();
  },
});
