// 内容区：显示舞台上那件事。
//   两层（layers 2）：先一张极简卡片，够你当场定；拿不准点「查看详情」，打开完整的查看页
//   一层（layers 1）：点到谁，直接是他的查看页
// 查看页三种打开法（只在两层时有用）：inplace 原地放大占满内容区、cover 盖住整个拍板、drawer 从右边滑出抽屉
// 查看页在隔离框里，只认当前这一页加载完之后发来的选项（换人那一下点到的不能算到新的人头上）
// 对外：createContent(area, board, { onChoose(i) }) → { show(item, { left, keepDetail }), setMode({ layers, open }), setLeft(n), chosen(i) }
import { cardHTML, whoHTML } from './panel.js';
import { pageFor, optionOf } from './查看页.js';

export function createContent(area, board, { onChoose }) {
  let it = null, left = 0, detail = false, sheet = null, frame = null, loaded = null;
  const mode = { layers: 2, open: 'inplace' };

  const shell = (close) => `
    <header class="v-head"><div>${whoHTML(it, { left })}</div>${close ? `<button class="v-close" data-close>${close}</button>` : ''}</header>
    <iframe title="查看页：${it.q}"></iframe>`;
  function mountFrame(el) {
    frame = el.querySelector('iframe');
    loaded = null;
    const f = frame, p = pageFor(it);
    f.addEventListener('load', () => { if (frame === f) loaded = f; });
    if (p.src) f.src = p.src; else f.srcdoc = p.srcdoc;
  }
  function closeSheet() { sheet?.remove(); sheet = null; }

  function draw() {
    closeSheet();
    frame = null;
    if (!it) { area.innerHTML = '<section class="card glass empty"><h2>都拍完了</h2><p>没有在等你的事了。</p></section>'; return; }
    const one = mode.layers === 1;
    if (one || (detail && mode.open === 'inplace')) {
      area.innerHTML = `<section class="view glass">${shell(one ? '' : '← 回到卡片')}</section>`;
      mountFrame(area.firstElementChild);
    } else {
      area.innerHTML = `<section class="card glass">${cardHTML(it, { left })}</section>`;
      if (detail) {
        sheet = document.createElement('section');
        sheet.className = `sheet glass ${mode.open}`;
        sheet.innerHTML = shell('关掉');
        board.append(sheet);
        mountFrame(sheet);
      }
    }
    area.firstElementChild.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
  }

  board.addEventListener('click', (e) => {
    const o = e.target.closest('.p-opt');
    if (o) return onChoose(Number(o.dataset.i));
    if (e.target.closest('[data-detail]')) { detail = true; draw(); }
    else if (e.target.closest('[data-close]')) { detail = false; draw(); }
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return;
    if (/^[1-9]$/.test(e.key)) onChoose(Number(e.key) - 1);
    if (e.key === 'Escape' && detail) { detail = false; draw(); }
  });
  addEventListener('message', (e) => {
    if (!it || !frame || e.source !== frame.contentWindow || loaded !== frame) return;
    if (e.data?.hioffice !== 'reply' || typeof e.data.text !== 'string') return;
    const i = optionOf(it, e.data.text);
    if (i >= 0) onChoose(i);
  });

  return {
    // keepDetail：换人时查看页开着就接着开着（边看边换人）；拍完一件回到卡片
    show(item, { left: n = 0, keepDetail = false } = {}) { it = item; left = n; if (!keepDetail) detail = false; draw(); },
    setMode(m) { Object.assign(mode, m); detail = false; draw(); },
    setLeft(n) { left = n; board.querySelectorAll('.p-left').forEach((x) => { x.textContent = `还有 ${n} 件`; }); },
    chosen(i) { area.querySelector(`.p-opt[data-i="${i}"]`)?.classList.add('chosen'); },
  };
}
