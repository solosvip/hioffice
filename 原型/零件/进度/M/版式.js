// 早会这一屏怎么排，看窗口多大：lr 左右排（会场在左、侧栏在右）、tb 上下排、float 又小又矮，侧栏收起来点了才浮出来；
// solo 只有会场：外面那一页自己另有侧栏（网址带 side=0）。
// 1000 宽以上一律左右排，窗口再高也不变（用户 2026-12-23：1440 宽就变上下排不合理）；不到 1000、又偏高的才上下排。
// lay：外面那一页（我的办公室）照整个窗口定好了，就照它的；它让出去的边不算在 w、h 里，自己再量一遍会和它对不上。
export function 怎么排({ w, h, side = true, lay }) {
  if (!side) return 'solo';
  if (lay) return lay;
  if (w >= 1000) return 'lr';
  if (h <= 520 && w <= 820) return 'float';
  return w / h >= 1.25 ? 'lr' : 'tb';
}
