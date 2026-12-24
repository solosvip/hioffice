// 把名字牌从一个盒子拖进另一个：手里拿着影子、指着的盒子套黑圈别的退淡、里面让出要落的位子；松手告诉外头落进了哪一盒。
// 能拖牌({ 叶, 栏, 添, 拿起, 落下 })
//   叶 会滚的那一页；栏 装盒子的那一列；添 「加一类」那个框
//   拿起()          刚拎起来（外头收掉小卡之类）
//   落下(牌, 盒)    松在别的盒子上（盒 === 添 就是要新开一类）：改记事本，返回影子该飞去的框
import { 能拖 } from '../共用/拖.js';
import { 滑, 缩放 } from './动.js';

export function 能拖牌({ 叶, 栏, 添, 拿起, 落下 }) {
  let 起 = null, 占 = null;
  const 区 = ({ x, y }) => document.elementFromPoint(x, y)?.closest('.boxes > .box') ?? null;
  const 亮 = (到) => {
    for (const el of 栏.children) { el.classList.toggle('over', el === 到); el.classList.toggle('dim', !!到 && el !== 到); }
  };
  function 占位(到, el) { // 指着的盒子里让出这块牌子要落的位子（照楼层高低排，位子是定的）
    const 要 = 到 && 到 !== 起 && 到 !== 添 ? 到.querySelector('.tags') : null;
    if ((占?.parentElement ?? null) === 要) return;
    滑(叶, () => {
      占?.remove(); 占 = null;
      if (!要) return;
      占 = Object.assign(document.createElement('span'), { className: 'slot', ariaHidden: 'true' });
      占.style.width = `${el.offsetWidth}px`;
      要.insertBefore(占, [...要.children].find((t) => +t.dataset.floor < +el.dataset.floor) ?? null);
    });
  }
  能拖(叶, {
    选: '.tag', 滚: 叶,
    拿: (el) => {
      拿起();
      起 = el.closest('.box');
      const 框 = el.getBoundingClientRect(), 影 = document.createElement('div'), 副 = el.cloneNode(true);
      影.className = 栏.closest('.tight') ? 'shade tight' : 'shade';
      delete 副.dataset.slide; delete 副.dataset.name;
      副.style.cssText = `width:${el.offsetWidth}px;height:${el.offsetHeight}px;scale:${缩放(叶)};transform-origin:0 0`;
      影.append(副);
      return { 影, 框 };
    },
    移: (点, el) => { const 到 = 区(点); 亮(到); 占位(到, el); },
    放: (点, el) => {
      const 到 = 区(点);
      亮(null);
      // 共用/拖.js 拦「拖完那一下点击」的监听，牌子换了盒子就等不到那一下、会吃掉下一次点击：补一下空点把它用掉
      setTimeout(() => dispatchEvent(new MouseEvent('click')));
      if (!到 || 到 === 起) return null;
      占 = null; // 虚线位子跟着这一下重画一起换成真牌子
      return 落下(el, 到);
    },
    完: () => { 亮(null); if (占) 占位(null); },
  });
}
