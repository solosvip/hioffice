// 总控答的话怎么排版。它写的是 Markdown：分段、列表、小标题、粗体、代码、链接、小表格认得出，别的照原样当字。
// 先转义、再加样子：话里就算带着网页标签，也只会显示成字，不会真的跑起来。样子在 话.css 的 .ans
//   排版(字, 认) → 网页；认(字) → 网页，把话里的组名配上小人（话.js 的 认名），不给就只转义
//   一行字(字) → 去掉那些记号、并成一行的纯文字，冒出来的那句用
import { esc } from '../../共用/写法.js';

// 一行里头：代码、粗体、写成 [字](地址) 的链接、光一个网址
const 里头 = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|\*\*(?=\S)([\s\S]*?\S)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"'，。；、！？（）《》「」]+)/g;
function 行内(字, 认) {
  let 出 = '', 到 = 0;
  for (const m of 字.matchAll(里头)) {
    const [整, , 码, 粗, 名, 址, 光址] = m;
    出 += 认(字.slice(到, m.index));
    if (码) 出 += `<code>${esc(码)}</code>`;
    else if (粗) 出 += `<strong>${行内(粗, 认)}</strong>`;
    else 出 += `<a href="${esc(址 ?? 光址)}" target="_blank" rel="noopener">${esc(名 ?? 光址)}</a>`;
    到 = m.index + 整.length;
  }
  return 出 + 认(字.slice(到));
}

const 点 = /^(\s*)([-*+•](?=\s)|\d{1,3}[.)](?=\s)|\d{1,3}、)\s*(.*)$/, 隔 = /^\s*\|?[\s:|-]*-[\s:|-]*\|[\s:|-]*$/;
const 格们 = (行) => 行.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());

export function 排版(字, 认 = esc) {
  const 行们 = 字.replace(/\r/g, '').split('\n'), 出 = [], 写 = (x) => 行内(x, 认);
  let 段 = [], 单 = [];
  const 收 = () => {
    if (段.length) 出.push(`<p>${段.map(写).join('<br>')}</p>`);
    if (单.length) 出.push(`<ul>${单.map(({ 级, 头, 话 }) => `<li data-l="${级}"><i>${esc(头)}</i><span>${话.map(写).join('<br>')}</span></li>`).join('')}</ul>`);
    段 = []; 单 = [];
  };
  for (let i = 0; i < 行们.length; i++) {
    const 行 = 行们[i], 项 = 点.exec(行), 围 = /^\s*(```+|~~~+)/.exec(行);
    if (围) {
      const 到 = 行们.findIndex((x, n) => n > i && x.trim().startsWith(围[1])), 完 = 到 < 0 ? 行们.length : 到; // 没写完的代码块一直到底
      收(); 出.push(`<pre tabindex="0"><code>${esc(行们.slice(i + 1, 完).join('\n'))}</code></pre>`); i = 完;
    } else if (行.includes('|') && 隔.test(行们[i + 1] ?? '')) {
      const 身 = []; let n = i + 2;
      while (行们[n]?.includes('|')) 身.push(格们(行们[n++]));
      const 排 = (格, 名) => `<tr>${格.map((x) => `<${名}>${写(x)}</${名}>`).join('')}</tr>`;
      收(); 出.push(`<div class="tbl" tabindex="0"><table>${排(格们(行), 'th')}${身.map((x) => 排(x, 'td')).join('')}</table></div>`); i = n - 1;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(行)) { 收(); 出.push('<hr>'); } else if (项) {
      if (段.length) 收();
      单.push({ 级: Math.min(2, Math.floor(项[1].replace(/\t/g, '  ').length / 2)), 头: /\d/.test(项[2]) ? 项[2] : '•', 话: [项[3]] });
    } else if (!行.trim()) {
      if (单.length && 点.test(行们[i + 1] ?? '')) continue; // 列表里空一行，还是同一张
      收();
    } else if (/^#{1,6}\s/.test(行)) { 收(); 出.push(`<h4>${写(行.replace(/^#+\s+/, ''))}</h4>`); } else if (单.length && /^\s/.test(行)) 单.at(-1).话.push(行.trim());
    else { if (单.length) 收(); 段.push(行.replace(/^\s*>\s?/, '')); }
  }
  收();
  return 出.join('');
}

export const 一行字 = (字) => 字.replace(/^\s*(```+|~~~+).*$/gm, '').replace(/^\s*(#{1,6}|>|[-*+•])\s+/gm, '').replace(/^\s*\|?[\s:|-]*-[\s:|-]*\|[\s:|-]*$/gm, '')
  .replace(/\*\*|`/g, '').replace(/\[([^\]\n]+)\]\(https?:[^)]*\)/g, '$1').replace(/\s*\n\s*/g, ' ').trim();
