// 底下一条：左边三台，正中空出来给随身话筒，右边两台加「去楼层」。每个两行：名字，和最要紧的一句；要管的带色点。
// 不换台也知道每块有没有事，全靠它。底栏(nav, 按了) → { 选(号) }
import { 五块 } from '../../../../我的办公室/五块.js';
import { 要紧 } from '../共用/要紧.js';
import { esc } from '../../../共用/写法.js';
import { createModel } from '../../../进度/M/model.js';

export const 楼层页 = '../../../../办公楼/office.html';
const 项 = [
  ...五块.map(({ 号, 名 }) => ({ 号, 名, ...要紧[号] })),
  { 号: '楼层', 名: '去楼层', 句: `${createModel().groups.length} 层有人`, 补: '', 色: '' },
];

export function 底栏(nav, 按了) {
  nav.innerHTML = `<i class="pick"></i>${项.map(({ 号, 名, 句, 补, 色 }) => {
    const 里 = `<b>${号 === '楼层' ? 名 : 号}${色 ? `<i class="dot" data-c="${色}"></i>` : ''}</b><span>${esc(句)}</span>${补 ? `<em>${esc(补)}</em>` : ''}`;
    return 号 === '楼层' ? `<a href="${楼层页}" data-go="楼层">${里}</a>` : `<button type="button" data-go="${号}" aria-label="${名}，${esc(句)}">${里}</button>`;
  }).join('')}`;
  nav.children[3].insertAdjacentHTML('afterend', '<span class="slot"></span>');
  nav.addEventListener('click', (e) => {
    const 钮 = e.target.closest('[data-go]');
    if (!钮 || e.metaKey || e.ctrlKey || e.shiftKey) return; // 按着 ⌘ 点「去楼层」是要在新页打开
    e.preventDefault();
    按了(钮.dataset.go);
  });
  return {
    选(号) {
      const i = 项.findIndex((x) => x.号 === 号);
      nav.style.setProperty('--i', i);
      nav.style.setProperty('--over', i > 2 ? 1 : 0);
      for (const e of nav.querySelectorAll('[data-go]')) {
        if (e.dataset.go === 号) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current');
      }
    },
  };
}
