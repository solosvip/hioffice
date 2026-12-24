// 演示外壳：顶上一条演示按钮（快进一步、自动走、放进哪种格子），和分给「进度」的那一格 #board。
// 放进 iframe、或网址带 ?embed / ?bare 时不显示演示按钮，整页就是这一格（给对比页用）。
// 对外：mountShell({ title, model, onSize }) → { board, toast(话, 秒) }
//   onSize({ w, h, side, lay, look, rest, shape: 'wide'|'square'|'tall', small }) 格子变了就调；side 是要不要自己的侧栏，lay 是外面定好的排法（没定是空的），
//     look 是会场那块画什么（画法.js）；网址带 ?look=长河 能单独看。rest 是外面开着设置：左边歇着不露（真数据页.js）
//   demo: false 整页就是这一格：没有演示按钮，也不自动往前走（真数据用）
//   foot 底下正中那颗随身话筒从这一格底边往上占多少像素，没有话筒是 0
import { 捎出去 } from '../../共用/捎话.js';

const SHAPES = { full: ['铺满', null], wide: ['宽 16:9', 16 / 9], square: ['方', 1], tall: ['竖', 9 / 16], small: ['小格子', 'small'] };

export function mountShell({ title, model, onSize, tickMs = 7000, demo = true }) {
  const qs = new URLSearchParams(location.search);
  const bare = !demo || qs.has('bare') || qs.has('embed') || window.self !== window.top;
  document.body.classList.toggle('bare', bare);
  const room = document.createElement('div'); room.id = 'room';
  const board = document.createElement('div'); board.id = 'board';
  room.append(board);
  document.body.append(room);

  let shape = 'full', auto = true, side = true, lay = '', look = qs.get('look') || '会场', rest = false;
  if (!bare) {
    const bar = document.createElement('div'); bar.className = 'demo';
    bar.innerHTML = `<span class="ttl">${title}</span>
      <button data-a="step">快进一步</button>
      <button data-a="auto" aria-pressed="true">自动走</button>
      <label>格子 <select data-a="shape">${Object.entries(SHAPES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>`;
    document.body.append(bar);
    bar.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'step') model.next();
      if (a === 'auto') { auto = !auto; e.target.setAttribute('aria-pressed', String(auto)); }
    });
    bar.querySelector('select').onchange = (e) => { shape = e.target.value; size(); };
  }

  function size() {
    const W = room.clientWidth, H = room.clientHeight, s = SHAPES[shape][1];
    let w = W, h = H;
    if (s === 'small') { w = Math.min(W, 720); h = Math.min(H, 440); }
    else if (s) { w = Math.min(W, H * s); h = w / s; }
    w = Math.floor(w); h = Math.floor(h);
    board.style.width = `${w}px`; board.style.height = `${h}px`;
    board.classList.toggle('boxed', shape !== 'full');
    const r = w / h;
    const info = { w, h, side, lay, look, rest, shape: r >= 1.3 ? 'wide' : r > 0.8 ? 'square' : 'tall', small: w < 520 || h < 480 };
    board.dataset.shape = info.shape;
    board.classList.toggle('small', info.small);
    onSize?.(info);
  }
  new ResizeObserver(size).observe(room);

  // 嵌在「我的办公室」里时，四边各让出多少给浮着的面板、要不要自己的侧栏，由外面那一页说了算：
  // 网址带 ?inset=上,右,下,左&side=0&mic=1；之后要变，外面那一页 postMessage({ 早会: { inset: [上, 右, 下, 左], side: true, mic: true, show: true } })
  // mic：窗口底下正中浮着随身话筒，飘字冒在它上面，会场那块要是能滚，滚到它上面为止（--foot）
  // show：侧栏里的字露不露（网址写 &show=0 是一上来就不露）。外面那一页翻到别的，就站在侧栏这块玻璃上：玻璃不动，字淡掉（侧栏.css）；
  //   这时按 Esc 先归外面，还没归到这一页（ownEsc）
  // lay：左右排还是上下排（版式.js），外面照整个窗口定；look：会场那块画什么（画法.js）
  // rest：外面开着设置，左边那一块让出去（网址写 &rest=1 是一上来就让着）
  let edges = [0, 0, 0, 0], mic = false, shown = true, 筒占 = 0;
  function give({ inset, side: want, mic: has, show, lay: how, look: draw, rest: away }) {
    if (typeof away === 'boolean') { rest = away; board.toggleAttribute('data-rest', away); }
    if (Array.isArray(inset) && inset.length === 4 && inset.every(Number.isFinite)) {
      edges = inset.map((n) => Math.max(0, n));
      room.style.inset = edges.map((n) => `${n}px`).join(' ');
      board.style.overflow = edges.some(Boolean) ? 'visible' : ''; // 让出来的地方还是同一张底，侧栏的影子别在边上被切断
    }
    if (typeof want === 'boolean') side = want;
    if (typeof has === 'boolean') mic = has;
    if (typeof how === 'string') lay = how;
    if (typeof draw === 'string') look = draw;
    if (typeof show === 'boolean') { shown = show; board.toggleAttribute('data-turned', !show); }
    筒占 = Math.max(0, mic ? 76 - edges[2] : 0); // 话筒离底 16、高 52，再空 8
    board.style.setProperty('--toast-bottom', `${Math.max(16, 筒占)}px`);
    board.style.setProperty('--foot', `${筒占}px`);
  }
  if (window.self !== window.top) {
    give({
      inset: qs.get('inset')?.split(',').map(Number), side: qs.get('side') !== '0', mic: qs.get('mic') === '1',
      show: qs.get('show') !== '0', lay: qs.get('lay'), rest: qs.get('rest') === '1',
    });
    addEventListener('message', (e) => {
      if (e.source !== window.parent || !e.data?.早会) return;
      give(e.data.早会);
      size();
    });
    window.__让 = (话) => { give(话); size(); };
    window.parent.postMessage({ 早会: '在' }, '*'); // 告诉外面那一页：听得见了
    捎出去();
  }

  // 自动演示：每隔一会儿有一组往前走
  if (demo) setInterval(() => { if (auto && !document.hidden) model.next(); }, tickMs);

  function toast(text, 秒 = 2.5) { // 话长、要照着做的多留几秒
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
    el.style.setProperty('--stay', `${秒 - 0.45}s`);
    board.append(el); setTimeout(() => el.remove(), 秒 * 1000 + 100);
  }
  return { board, toast, size, get look() { return look; }, get ownEsc() { return shown; }, get foot() { return 筒占; } };
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 组的颜色：shell.css 里的 --c-<颜色名>（和小人调色板 figure.js 的 PALETTE 一致）
export const colorOf = (g) => `var(--c-${g.color})`;
// 从这里去那一层楼（楼层页还不认 #floor，先打开楼层页）
export const floorHref = (g) => `../../../办公楼/office.html#floor=${encodeURIComponent(g.name)}`;
