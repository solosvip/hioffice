// 页面上一直循环的小动画（头顶打字的三个点、空闲的 zz、「实时」的呼吸点、总计划的脉冲点）：
// 不让浏览器自己按屏幕刷新率（每秒 60～120 次）播，改成跟着 3D 画面每画一帧走一步。
// 原因：这些小动画每动一下，浏览器都要把整页的玻璃面板重新模糊一遍；跟 3D 同一帧变，一秒只重算 30 次。
// 一次性的进场动画不管，照常播。对外：tickLoops(毫秒)
export function tickLoops(now) {
  for (const a of document.getAnimations()) {
    if (!(a instanceof CSSAnimation) || a.effect?.getTiming().iterations !== Infinity) continue;
    if (a.playState !== 'paused') a.pause();
    a.currentTime = now;
  }
}
