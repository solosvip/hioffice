// 长河里收走一条、放回一条要用的几样怎么画：项目名旁边的眼睛、白卡最底下那句「藏了几个」、点开后的名字（样式在 藏.css，藏着谁见 藏着谁.js）
import { esc } from '../../共用/写法.js';

const 图 = (线) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${线}"/></svg>`;
const 眼 = {
  睁: 图('M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8zM8 6.25a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5z'),
  闭: 图('M6.4 3.95A6 6 0 0 1 8 3.75C12 3.75 14.25 8 14.25 8a11 11 0 0 1-1.75 2.2M4.25 5.1A11 11 0 0 0 1.75 8S4 12.25 8 12.25a6 6 0 0 0 3.05-.85'
    + 'M6.75 6.8a1.75 1.75 0 0 0 2.45 2.45M2.75 2.75l10.5 10.5'),
};

export const 眼睛 = (名) => `<button class="eye" aria-label="把${esc(名)}藏起来" title="藏起来（有事等你，右边照样提醒）">${眼.闭}</button>`;
const 名字们 = (们) => `<div class="back">${们.map((名) => `<button data-show="${esc(名)}" title="放回来">${眼.睁}${esc(名)}</button>`).join('')}</div>`;
export const 藏了几句 = (们, 翻开) => `<div class="hid">
  <button class="hid-n" aria-expanded="${翻开}">${眼.闭}藏了 ${们.length} 个</button>${翻开 ? 名字们(们) : ''}</div>`;
export const 都藏了 = (们) => `<p>${眼.闭}都藏起来了</p>${名字们(们)}`;
