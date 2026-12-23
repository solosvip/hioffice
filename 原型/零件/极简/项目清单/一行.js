// 项目清单里一行写什么：只出 html，不管摆在哪（样子在 样子.css）
import { ago, esc } from '../../进度/M/侧栏数据.js';

export const 浮 = (g) => g.waits.length > 0; // 在等你：那一行浮起来
export const 种 = (g) => (浮(g) ? (g.plan.length ? '等' : '问') : g.plan.length ? '有' : '没'); // 排.js 照它定一行多高
const 做完 = (g) => g.plan.filter((p) => p.st === 'done').length;

// 「在做什么」是 AI 在登记里写给别的 AI 看的：开头那个「主控」和括号里的补充（哪台机器、占到几点）不念给用户听；
// 全文在右边那个项目的详情里
export function 说(话) {
  const 原 = (话 ?? '').replace(/^主控[。，,：:\s]*/, ''), 括号 = /([\w#])?(?:（[^（）]*）|\([^()]*\))(?=(\p{sc=Han})?)/gu;
  let 前, 后 = 原;
  do { 前 = 后; 后 = 前.replace(括号, (_, 左 = '', 右) => 左 + (左 && 右 ? ' ' : '')); } while (后 !== 前); // 英文和中文之间留一个空格
  return 后.trim() || 原;
}
// 「我的办公室」这样开头的，左半个字是空的：往左挪一点，才和上下的字对得齐
const 悬 = (话) => (/^[「『《〈（【〔]/.test(话) ? ' data-hang' : '');

function 一步(p, i) {
  const 到 = p.st === 'doing' ? ` style="--p:${(p.n / (p.total || 1)).toFixed(3)}"` : '';
  return `<li data-key="${i}${esc(p.t)}" data-s="${p.st}"${到}><i></i><span><b>${esc(p.t)}</b><small>${p.n}/${p.total}</small></span></li>`;
}
function 路(g) {
  if (!g.plan.length) return '';
  const 在 = g.plan.filter((p) => p.st === 'doing').map((p) => p.t).join('、'), 完 = 做完(g);
  return `<div class="pl-way" data-key="way"><ol>${g.plan.map(一步).join('')}</ol>
      <p class="pl-at"${在 ? '' : ' data-quiet'}>${esc(在 || (完 === g.plan.length ? '都做完了' : '还没开始'))}</p></div>
    <span class="pl-n" data-key="n"><b>${完}</b>/${g.plan.length}</span>`;
}
export function 问(g) {
  const w = g.waits[0], 几 = g.waits.length;
  return `<div class="pl-ask" data-key="ask"><b${悬(w.问)}>${esc(w.问)}</b>
      <small>${w.高危 ? '<em>高危</em>' : ''}${esc(w.谁)} 在等你 · ${ago(w.从)}${几 > 1 ? ` · 一共 ${几} 件` : ''}</small></div>
    <button class="pl-look" data-key="look" data-look="${esc(w.号)}" aria-label="查看：${esc(w.问)}">查看</button>`;
}
const 念 = (g) => [g.name, `${g.people.length} 个 AI`, 浮(g) ? `在等你：${g.waits[0].问}` : g.stateText, g.plan.length && `${g.plan.length} 步做完 ${做完(g)} 步`]
  .filter(Boolean).join('，');

// 话：在等你那句的 html。刚答掉的那一会儿 g 已经不在等你了，它还在，好淡出去
export function 一行(g, 话) {
  const 在做 = 说(g.now) || g.stateText, 步 = 浮(g) && g.plan.length ? `<i> · ${做完(g)}/${g.plan.length}</i>` : ''; // 最小那档写在小字里
  return `<button class="pl-open" aria-label="${esc(念(g))}"></button>
    <div class="pl-who" data-key="who"><b>${esc(g.name)}</b><small>${g.floor} · ${g.people.length} 个 AI${步}</small></div>
    ${话}${路(g)}
    <p class="pl-now" data-key="now"${悬(在做)}>${esc(在做)}</p><time class="pl-t" data-key="t">${ago(g.lastMove)}</time>`;
}
