// 每个工作分类在地上的一片分区（用户 11-07：进度不再按分类画，改到每组脚下；分类只当分区）：
// 马蹄形里是一块扇形，一排时是一块圆角方块（摆法.js 给 zone），颜色很淡，只为看出「这几组是一伙的」。
// 对外：createZone(THREE, scene, shape, { color, opacity }) → { dispose() }
let 料 = null; // 几片共用一份材质，不跟着丢：会场变窄时每一帧都重画分区，材质一丢显卡程序就要重编，应用里每帧卡十几毫秒
export function createZone(THREE, scene, shape, { color, opacity }) {
  const z = shape.zone;
  let geo;
  if (shape.kind === 'arc') {
    // RingGeometry 的角度从 +x 往 -z 量，换算成摆法里的 φ（0 在圈的最里面）
    geo = new THREE.RingGeometry(z.rIn, z.rOut, 64, 1, Math.PI / 2 - shape.a1, shape.a1 - shape.a0);
  } else {
    const { x0, x1, z0, z1, r } = z, s = new THREE.Shape();
    // 转平以后平面的 y 是地上的 -z，所以按 -z 画
    const t = -z0, b = -z1;
    s.moveTo(x0 + r, b); s.lineTo(x1 - r, b); s.quadraticCurveTo(x1, b, x1, b + r);
    s.lineTo(x1, t - r); s.quadraticCurveTo(x1, t, x1 - r, t);
    s.lineTo(x0 + r, t); s.quadraticCurveTo(x0, t, x0, t - r);
    s.lineTo(x0, b + r); s.quadraticCurveTo(x0, b, x0 + r, b);
    geo = new THREE.ShapeGeometry(s, 8);
  }
  料 ??= new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  料.color.set(color); 料.opacity = opacity; // 共用一份，所以几片只能同一个颜色；换了颜色照新的来
  const m = new THREE.Mesh(geo, 料);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003;
  if (z.wide) m.scale.set(z.wide, z.deep, 1); // 马蹄形左右收窄、前后拉长（摆法.js 的 shapeAt）
  m.renderOrder = -2; // 最先画：圆牌（-1）在它上面，人和地上的其它东西再往上（圆牌.js）
  scene.add(m);
  return { dispose() { scene.remove(m); m.geometry.dispose(); } };
}
