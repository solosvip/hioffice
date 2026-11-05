// 队伍是首尾相连的一圈：舞台（第 0 格）→ 队首 → … → 队尾 → 从问题面板后面绕回舞台。
// 转圈时每个人都沿这条路、同一个方向、同一个速度走，所以谁也不会穿过谁。
// 人的大小只看离舞台多远：越近越大，站上舞台最大；走开就一路变小。往舞台后面走缩得快三倍（马上让开问题面板）。
// 对外：createLoop(THREE, { HERO, ROW, BACK }) → { slot(i), route(from, k, dir, N), sizeAt(p, far) }
export function createLoop(THREE, { HERO, ROW, BACK }) {
  const V = (x, z) => new THREE.Vector3(x, 0, z);
  const slot = (i) => (i === 0 ? V(HERO.x, HERO.z) : V(ROW.x + (i - 1) * ROW.gap, ROW.z));
  const back = BACK.map(([x, z]) => V(x, z)); // 舞台 → 队尾 那段背后的路（从舞台往队尾的顺序）

  // 从第 from 格沿圈走 k 格。dir = 1：往舞台方向（队首上舞台，舞台走背后的路到队尾）；dir = -1：反过来
  function route(from, k, dir, N) {
    const pts = [];
    let j = from;
    for (let s = 0; s < k; s++) {
      if (dir > 0) {
        if (j > 0) { j -= 1; pts.push(slot(j)); } else { pts.push(...back, slot(N - 1)); j = N - 1; }
      } else if (j < N - 1) { j += 1; pts.push(slot(j)); } else { pts.push(...[...back].reverse(), slot(0)); j = 0; }
    }
    return pts;
  }

  // 离舞台越近越大：舞台上 HERO.size，离开到队首那么远就是 far（排队的人的大小）
  const R = slot(0).distanceTo(slot(1));
  function sizeAt(p, far) {
    const dz = p.z - HERO.z, d = Math.hypot(p.x - HERO.x, dz < 0 ? dz * 3 : dz);
    const k = Math.min(1, Math.max(0, 1 - d / R));
    return far + (HERO.size - far) * k * k * (3 - 2 * k);
  }
  return { slot, route, sizeAt };
}
