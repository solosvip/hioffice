// 把一层楼里不动的东西合并起来少画几次：材质相同、投影设置相同的零件拼成一个网格。
// 原来一层要画九百多次（每张桌子、每个杯子各一次），合并后按材质算只要一两百次，看起来完全一样。
// 不合并的：半透明的（玻璃要按远近排序）、看不见的、标了 userData.noMerge 的（要点击、要开关或以后要动的，整棵子树都留着）。
// 以后楼层里加会动、会被点的东西，记得标 noMerge，不然它会被拼进大网格里，动不了也点不到。
// 对外：mergeStatic(root)
import * as THREE from 'three';

const _m = new THREE.Matrix4();

// 只拼普通的：单一不透明材质、几何体全是普通的浮点数组（交错存放或整数格式的拼起来会错）
const plainAttrs = (g) => Object.values(g.attributes).every((a) => a.isBufferAttribute && a.array instanceof Float32Array && !a.normalized)
  && Object.keys(g.morphAttributes).length === 0;
function mergeable(o) {
  const m = o.material;
  return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && m && !Array.isArray(m)
    && !m.transparent && o.renderOrder === 0 && o.layers.mask === 1 && plainAttrs(o.geometry);
}

// 一组零件的几何体拼成一个：位置按各自在楼层里的摆放换算好
function mergeGroup(list, toRoot) {
  const names = Object.keys(list[0].geometry.attributes);
  const sizes = names.map((n) => list[0].geometry.attributes[n].itemSize);
  let verts = 0, idx = 0;
  const parts = list.map((o) => {
    const g = o.geometry.clone();
    g.clearGroups(); // 只有一种材质时分面不起作用（方块、圆柱自带分面）
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    _m.multiplyMatrices(toRoot, o.matrixWorld);
    g.applyMatrix4(_m);
    if (_m.determinant() < 0) { // 镜像摆放会把正反面弄反，换回来
      const a = g.index.array;
      for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    }
    verts += g.attributes.position.count;
    idx += g.index.count;
    return g;
  });
  const out = new THREE.BufferGeometry();
  names.forEach((n, k) => {
    const arr = new Float32Array(verts * sizes[k]);
    let at = 0;
    for (const g of parts) { arr.set(g.attributes[n].array, at); at += g.attributes[n].array.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, sizes[k]));
  });
  const index = new (verts > 65535 ? Uint32Array : Uint16Array)(idx);
  let at = 0, base = 0;
  for (const g of parts) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i++) index[at + i] = a[i] + base;
    at += a.length;
    base += g.attributes.position.count;
    g.dispose();
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const walk = (o) => {
    if (!o.visible || o.userData.noMerge) return;
    if (o !== root && mergeable(o)) {
      const g = o.geometry.attributes;
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, ...Object.keys(g).map((n) => n + g[n].itemSize)].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const mesh = new THREE.Mesh(mergeGroup(list, toRoot), list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    for (const o of list) {
      // 零件下面挂的子零件（没合并的那些）挪到上一层，保持原位，再拿掉这个零件
      for (const c of [...o.children]) o.parent.attach(c);
      o.removeFromParent();
    }
    root.add(mesh);
  }
}
