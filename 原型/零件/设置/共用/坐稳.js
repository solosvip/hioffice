// 小人照片四周留着白边，扁的高的留得还不一样；量出实在画着东西的那一块，让每个都脚踩在同一条线上、大小差不多。
// 坐稳(img)：img 绝对定位在一个方座位里，照片自己放大到正好坐满
const 量过 = new Map();
function 量边(img) {
  const n = img.naturalWidth, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, n, n).data;
  let 左 = n, 右 = -1, 上 = n, 下 = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (d[(y * n + x) * 4 + 3] < 128) continue;
    左 = Math.min(左, x); 右 = Math.max(右, x); 上 = Math.min(上, y); 下 = Math.max(下, y);
  }
  return 右 < 0 ? null : { 宽: (右 - 左 + 1) / n, 高: (下 - 上 + 1) / n, 中: (左 + 右 + 1) / 2 / n, 底: (下 + 1) / n };
}
export function 坐稳(img) {
  img.decode().then(() => {
    if (!量过.has(img.src)) 量过.set(img.src, 量边(img));
    const r = 量过.get(img.src);
    if (!r) return;
    const 大 = 100 / Math.max(r.宽, r.高); // 按座位的百分之几
    Object.assign(img.style, { width: `${大}%`, height: `${大}%`, left: `${50 - r.中 * 大}%`, top: `${100 - r.底 * 大}%` });
  }, () => {});
}
