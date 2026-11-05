// 园区排布：每组一间办公室，按格子平铺在一块地上，整体居中。一行几间按屏幕是横的来定（宽比高多排几间）；
// 每列取这列最宽的房间、每行取这行最深的房间，房间之间留小路。
// 只算位置和大小，不画东西（画在 room.js），可以单独测试。
// 对外：layout(floors) → { rooms: [{ f, x, z, w, d }], box: { x0, x1, z0, z1 } }；roomSize(f)；GAP、SEAT
export const GAP = 2.2;     // 房间之间的小路宽
export const SEAT = 1.5;    // 一个桌位占多宽
const ROOM_D = 4.4;         // 办公室进深

// 人多的房间宽一点：两排对坐，一排几个桌位就多宽
export function roomSize(f) {
  const cols = Math.max(2, Math.ceil(f.members.length / 2));
  return { w: 1.6 + cols * SEAT, d: ROOM_D };
}

export function layout(floors) {
  const n = floors.length;
  // 一行几间：空格越少越好，再看横竖比接近 1.8（屏幕是横的）
  let cols = 1, best = Infinity;
  for (let c = 1; c <= Math.max(1, n); c++) {
    const r = Math.ceil(n / c), score = (c * r - n) + Math.abs(c / r - 1.8);
    if (score < best) { best = score; cols = c; }
  }
  const rows = Math.ceil(n / cols);
  const colW = Array(cols).fill(0), rowD = Array(rows).fill(0);
  const at = floors.map((f, i) => [f, i % cols, Math.floor(i / cols)]);
  for (const [f, q, r] of at) { const s = roomSize(f); colW[q] = Math.max(colW[q], s.w); rowD[r] = Math.max(rowD[r], s.d); }
  const starts = (sizes) => { const o = []; let p = 0; for (const s of sizes) { o.push(p); p += s + GAP; } return [o, p - GAP]; };
  const [cx, W] = starts(colW), [cz, D] = starts(rowD);
  // 最后一行不满：整行挪到中间
  const lastN = n - (rows - 1) * cols;
  const lastW = colW.slice(0, lastN).reduce((a, b) => a + b, 0) + GAP * (lastN - 1);
  const shift = (r) => (r === rows - 1 && lastN < cols ? (W - lastW) / 2 : 0);
  const rooms = at.map(([f, q, r]) => ({ f, ...roomSize(f), x: cx[q] + colW[q] / 2 - W / 2 + shift(r), z: cz[r] + rowD[r] / 2 - D / 2 }));
  return { rooms, box: { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 } };
}
