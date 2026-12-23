// 查看页：把一件要你拍板的事讲全的那一页（术语见 CONTEXT.md）。
// 有手工做好的（item.page）就打开它；没有的按这件事的内容现排一页，排法照 办公楼/asks/page.css。
// 以后由做页面的 AI 现做（规格：查看页），这里只是原型的替身。（从拍板拷来，M 方案用）
// 对外：pageFor(item) → { src } 或 { srcdoc }
import { esc } from './shell.js';

// 手工做好的查看页（原型/办公楼/asks/ 里），按 need.page 找
const PAGES = { ci: '../../../办公楼/asks/ci.html' };

export function pageFor(it) {
  if (PAGES[it.page]) return { src: new URL(PAGES[it.page], import.meta.url).href };
  const at = (f) => new URL(`../../../办公楼/asks/${f}`, import.meta.url).href; // 地址写全，不用 <base>：看板服务为了挡混进来的脚本，不许网页改地址从哪算起
  const rec = it.options[it.pick];
  const opts = it.options.map((o, i) => `
      <div class="opt${i === it.pick ? ' pick' : ''}">
        ${i === it.pick ? '<span class="tag">推荐</span>' : ''}
        <h3>${esc(o.label)}</h3>
        <p class="why">${esc(o.note)}</p>
        <div class="act"><button data-reply="${esc(o.reply ?? o.label)}">${esc(o.label)}</button></div>
      </div>`).join('');
  return {
    srcdoc: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<link rel="stylesheet" href="${at('../base.css')}"><link rel="stylesheet" href="${at('page.css')}"></head><body><main>
  <header class="hero">
    <span class="kind">等你决定</span>
    <h1>${esc(it.q)}</h1>
    <p class="lede">${esc(it.why)}</p>
    <div class="facts">
      <div class="fact"><span>谁问的</span><b>${esc(it.who)}</b></div>
      <div class="fact"><span>项目</span><b>${esc(it.project)}</b></div>
      <div class="fact"><span>总计划</span><b>${esc(it.plan ?? '不在总计划里')}</b></div>
      <div class="fact hi"><span>${esc(it.who)} 推荐</span><b>${esc(rec?.label ?? '没有推荐')}</b></div>
    </div>
  </header>
  <section class="block"><h2 class="label">选一个</h2><div class="options">${opts}</div></section>
</main><script src="${at('page.js')}"></script></body></html>`,
  };
}

// 查看页里点了选项，发来的是那句话：对回是第几个选项（没对上返回 -1）
export function optionOf(it, text) {
  return it.options.findIndex((o) => (o.reply ?? o.label) === text);
}
