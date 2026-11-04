// 楼层重建（换主题色、换楼层）后，把旧楼层占着的显卡内存还回去：
// 几何体、材质、贴图里新楼层还在用的留着（零件箱里缓存的那些会两边共用），其余的都释放。
// 零件箱缓存的材质如果这次没用上也会被释放；以后再用到时 three.js 会自动重新上传，只是那一下慢一点。
// 对外：releaseOld(oldRoot, newRoot)

function resources(root) {
  const set = new Set();
  root.traverse((o) => {
    if (o.geometry) set.add(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m) continue;
      set.add(m);
      for (const v of Object.values(m)) if (v?.isTexture) set.add(v); // 材质上挂的所有贴图
    }
  });
  return set;
}

export function releaseOld(oldRoot, newRoot) {
  const inUse = resources(newRoot);
  for (const r of resources(oldRoot)) if (!inUse.has(r)) r.dispose();
}
