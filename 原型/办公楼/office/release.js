// 楼层重建（换主题色、换楼层）后，把旧楼层占着的显卡内存还回去：
// 几何体、材质、贴图里新楼层还在用的留着（零件箱里缓存的那些会两边共用），其余的都释放。
// 对外：releaseOld(oldRoot, newRoot)
const MAPS = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'];

function resources(root) {
  const set = new Set();
  root.traverse((o) => {
    if (o.geometry) set.add(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m) continue;
      set.add(m);
      for (const k of MAPS) if (m[k]) set.add(m[k]);
    }
  });
  return set;
}

export function releaseOld(oldRoot, newRoot) {
  const keep = resources(newRoot);
  for (const r of resources(oldRoot)) if (!keep.has(r)) r.dispose();
}
