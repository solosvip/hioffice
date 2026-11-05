// 站位和大小：舞台是第 0 格，队首到队尾一排（第 1 格起）。
// 人的大小只看离舞台多远：越近越大，站上舞台最大；走开就一路变小。
// 对外：createLoop(THREE, { HERO, ROW }) → { slot(i), sizeAt(p, far) }
export function createLoop(THREE, { HERO, ROW }) {
  const slot = (i) => (i === 0 ? new THREE.Vector3(HERO.x, 0, HERO.z) : new THREE.Vector3(ROW.x + (i - 1) * ROW.gap, 0, ROW.z));

  // 离舞台越近越大：舞台上 HERO.size，离开到队首那么远就是 far（排队的人的大小）
  const R = slot(0).distanceTo(slot(1));
  function sizeAt(p, far) {
    const k = Math.min(1, Math.max(0, 1 - Math.hypot(p.x - HERO.x, p.z - HERO.z) / R));
    return far + (HERO.size - far) * k * k * (3 - 2 * k);
  }
  return { slot, sizeAt };
}
