// 演示用的格子：把「进度」放进办公室里大小、形状不同的格子看看（铺满 / 宽 / 方 / 竖 / 小）。
// 放进 iframe、或网址带 ?embed 时，不显示顶上一条，直接铺满窗口；网址带 ?shape=tall 等可直接选形状
const SHAPES = { full: ['铺满', null], wide: ['宽 16:9', 16 / 9], square: ['方', 1], tall: ['竖', 9 / 16], small: ['小', 'small'] };

export function setupCell({ title, sim }) {
  const q = new URLSearchParams(location.search);
  const embed = q.has('embed') || q.has('bare') || window.self !== window.top;
  document.body.classList.toggle('embed', embed);
  const room = document.getElementById('room'), cell = document.getElementById('cell');
  let shape = SHAPES[q.get('shape')] ? q.get('shape') : 'full';

  const bar = document.createElement('div');
  bar.className = 'demo';
  bar.innerHTML = `<span class="ttl">${title}</span>
    <span class="seg" role="group" aria-label="放进哪种格子">${Object.entries(SHAPES).map(([k, [n]]) => `<button data-shape="${k}">${n}</button>`).join('')}</span>
    <button class="act" data-do="step">推进一步</button>
    <button class="act" data-do="auto"></button>`;
  document.body.prepend(bar);
  const autoBtn = bar.querySelector('[data-do="auto"]');
  const paint = () => {
    for (const b of bar.querySelectorAll('[data-shape]')) b.setAttribute('aria-pressed', b.dataset.shape === shape);
    autoBtn.textContent = sim.running ? '暂停自动变化' : '继续自动变化';
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.shape) { shape = b.dataset.shape; size(); }
    if (b.dataset.do === 'step') sim.step();
    if (b.dataset.do === 'auto') sim.running ? sim.stop() : sim.start();
    paint();
  });

  function size() {
    if (embed) { cell.style.width = '100vw'; cell.style.height = '100vh'; cell.classList.remove('boxed'); return; }
    const W = room.clientWidth, H = room.clientHeight, s = SHAPES[shape][1];
    let w = W, h = H;
    if (s === 'small') { w = Math.min(W, 720); h = Math.min(H, 440); }
    else if (s) { w = Math.min(W, H * s); h = w / s; }
    cell.style.width = `${Math.floor(w)}px`; cell.style.height = `${Math.floor(h)}px`;
    cell.classList.toggle('boxed', !!s);
  }
  new ResizeObserver(size).observe(room);
  size(); paint();
  return cell;
}
