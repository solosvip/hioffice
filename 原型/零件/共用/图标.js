// 各家 AI 工具自己的图标（地址由看板服务给）；没有的写名字头一个字。样式在 页.css 的 .logo
import { esc } from './写法.js';

export function 图标(p) {
  if (!p.图标) return `<span class="logo">${esc(p.名.slice(0, 1))}</span>`;
  if (p.单色) return `<span class="logo"><i style="--src:url('${esc(p.图标)}')"></i></span>`;
  return `<span class="logo"><img src="${esc(p.图标)}" width="28" height="28" alt=""></span>`;
}
