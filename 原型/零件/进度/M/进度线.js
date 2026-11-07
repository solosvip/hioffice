// 每个工作分类在地上的进度：马蹄形里是一段弧，一排时是一根直条（摆法.js 给形状）；底色一整段 + 做完的那一截。
// 对外：createLine(THREE, scene, shape, { base, fill }) → { setFill(p 0～1), dispose() }
export function createLine(THREE, scene, shape, { base, fill }) {
  const mesh = (color, opacity, y) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y;
    scene.add(m);
    return m;
  };
  const back = mesh(base, 0.07, 0.008), front = mesh(fill, 0.75, 0.009);
  // 一段：从头画到第 p 处
  const geo = (p) => {
    if (shape.kind === 'arc') {
      // RingGeometry 的角度从 +x 往 -z 量，换算成摆法里的 φ（0 在圈的最里面）
      const a1 = shape.a0 + (shape.a1 - shape.a0) * p;
      return new THREE.RingGeometry(shape.rIn, shape.rOut, 48, 1, Math.PI / 2 - a1, Math.max(0.001, a1 - shape.a0));
    }
    const len = Math.max(0.001, (shape.x1 - shape.x0) * p);
    const g = new THREE.PlaneGeometry(len, shape.w);
    g.translate(shape.x0 + len / 2, -shape.z, 0); // 转平以后，平面的 y 就是地上的 -z
    return g;
  };
  const set = (m, p) => { m.geometry.dispose(); m.geometry = geo(p); };
  set(back, 1); set(front, 0);
  return {
    setFill: (p) => set(front, p),
    dispose() { for (const m of [back, front]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } },
  };
}
