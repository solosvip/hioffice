// 让一样东西整体变淡：轿厢走到楼下时连同里面的人一起淡出，从楼下升上来时淡入。
// 小人的眼睛等材质是大家共用的，直接调透明会连累别人：淡的时候给这个人换一份自己的材质，看清了再换回去。
// 对外：fadeFigure(figure, k)、fadeMats(材质列表, k)（k：1 看得清 ~ 0 看不见）
const BASE = Symbol('opacity');

// 自己的材质（轿厢的）：k < 1 时打开透明，看清了关掉（不透明的东西画起来更省、前后不会乱）
export function fadeMats(mats, k) {
  for (const m of mats) {
    m[BASE] ??= m.opacity;
    const see = m.userData.glass || k < 0.999; // 玻璃本来就是透明的
    if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
    m.opacity = m[BASE] * k;
  }
}

export function fadeFigure(f, k) {
  if (k >= 0.999) {
    if (!f.faded) return;
    for (const [o, own, mine] of f.faded) { o.material = own; mine.dispose(); }
    f.faded = null;
    return;
  }
  if (!f.faded) {
    f.faded = [];
    f.root.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      const mine = o.material.clone();
      mine.transparent = true;
      f.faded.push([o, o.material, mine, o.material.opacity]);
      o.material = mine;
    });
  }
  for (const [, , mine, base] of f.faded) mine.opacity = base * k;
}
