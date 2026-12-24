// 抓着盒头上下拖，调分类的先后：这一盒跟着手走，别的让开一个身位；松手滑进位子，Esc 放回原处。
// 能排(栏, { 比(), 定(类, 第几个) })：定 之后由页面重画，滑过去的动画在那儿
const 起步 = 5, 缝 = 12;

export function 能排(栏, { 比, 定 }) {
  let 手 = null;
  const 盒们 = () => [...栏.querySelectorAll(':scope > .cat')];
  function 起() {
    const 们 = 盒们(), 原 = 们.indexOf(手.盒);
    Object.assign(手, { 们, 原, 到: 原, 框们: 们.map((x) => x.getBoundingClientRect()), 高: 手.盒.offsetHeight + 缝 });
    手.盒.classList.add('held');
    document.documentElement.classList.add('dragging');
  }
  function 移(y) {
    // 只在这几盒之间走，不盖到「加一类」和没分类上；下沿过了谁的腰就排到它后面，上沿过了谁的腰就排到它前面
    const 己 = 手.框们[手.原], 低 = 手.框们[0].top - 己.top, 高 = 手.框们.at(-1).bottom - 己.bottom;
    const d = Math.max(低 - 缝, Math.min(高 + 缝, y - 手.y0)), 腰 = (r) => r.top + r.height / 2;
    手.盒.style.translate = `0 ${d / 比()}px`;
    手.到 = 手.原 + 手.框们.filter((r, i) => i > 手.原 && 己.bottom + d > 腰(r)).length
      - 手.框们.filter((r, i) => i < 手.原 && 己.top + d < 腰(r)).length;
    手.们.forEach((x, i) => {
      if (i === 手.原) return;
      const 让 = i > 手.原 && i <= 手.到 ? -手.高 : i < 手.原 && i >= 手.到 ? 手.高 : 0;
      x.style.translate = 让 ? `0 ${让}px` : '';
    });
  }
  function 落(到) {
    const { 盒, 影 } = 手;
    手 = null;
    if (!影) return;
    盒.classList.remove('held');
    document.documentElement.classList.remove('dragging');
    定(盒.dataset.kind, 到);
  }
  栏.addEventListener('pointerdown', (e) => {
    const 头 = e.target.closest('.khead'), 盒 = 头?.closest('.cat');
    if (手 || e.button || !e.isPrimary || !盒 || e.target.closest('.kx, input')) return;
    手 = { 盒, id: e.pointerId, y0: e.clientY, 影: false };
  });
  addEventListener('pointermove', (e) => {
    if (!手 || e.pointerId !== 手.id) return;
    if (!手.影 && Math.abs(e.clientY - 手.y0) >= 起步) { 手.影 = true; 起(); }
    if (手.影) 移(e.clientY);
  });
  addEventListener('pointerup', (e) => {
    if (!手 || e.pointerId !== 手.id) return;
    if (!手.影) { 手 = null; return; }
    const 吞 = (c) => { c.stopPropagation(); c.preventDefault(); }; // 拖完那一下不算点
    addEventListener('click', 吞, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', 吞, { capture: true })); // 盒子挪过位子浏览器就不发这一下了，别留着吃掉下一下
    落(手.到);
  });
  addEventListener('pointercancel', () => { if (手) 落(手.原); });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !手?.影) return;
    e.preventDefault(); e.stopImmediatePropagation();
    落(手.原);
  }, true);
}
