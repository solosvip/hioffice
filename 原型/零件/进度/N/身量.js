// 小人的身量：都按大小是 1 时算，同一种身子只算一回（几个人共用一份形状）。
// 对外：
//   girth(小人)      [身子最宽的地方离正中多远, 那儿有多高]：他转来转去、一呼一吸都不超出它
//   冠高(仰)(小人)   镜头从 仰（弧度）那么高往下看：屏幕上头顶离脚下圆心多高（米）
const 宽们 = new WeakMap();
export function girth({ body: { geometry } }) {
  if (!宽们.has(geometry)) {
    const a = geometry.attributes.position;
    let 最宽 = 0, 哪点 = 0;
    for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)); if (r > 最宽) { 最宽 = r; 哪点 = i; } }
    宽们.set(geometry, [最宽 * 1.02, a.getY(哪点)]);
  }
  return 宽们.get(geometry);
}

export function 冠高(仰) {
  const 高们 = new WeakMap(), 正 = Math.sin(仰), 侧 = Math.cos(仰);
  return ({ body: { geometry } }) => {
    if (!高们.has(geometry)) {
      const p = geometry.attributes.position;
      let 高 = 0;
      for (let i = 0; i < p.count; i++) 高 = Math.max(高, p.getY(i) * 侧 - p.getZ(i) * 正);
      高们.set(geometry, 高 - geometry.boundingBox.min.y * 侧);
    }
    return 高们.get(geometry);
  };
}
