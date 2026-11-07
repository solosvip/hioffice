// 拍板排队：等你拍板的人站成一列，站第一个的就是现在处理的。只管谁排在哪，不管长什么样（小人在 lineup.js）。
//   定了 decide：离队，轮到下一个
//   待定 defer：去队尾；这一轮其他人处理完再轮到他（轮到他时开始新一轮，待定标记清掉）
//   搁置 shelve：离开队伍进搁置栏，不再轮转；restore 从搁置栏回到队尾
//   点一个人 select：他到最前面，其他人顺序不变（点的是待定的人，就不再算待定）
//   新来的 arrive：排在待定的人前面（这一轮还没轮到新来的）
// 对外：createQueue(ids) → { order, shelf, current, left, round, isDeferred(id), decide, defer, shelve, restore, select, arrive, onChange }
export function createQueue(ids = []) {
  const deferred = new Set();
  const q = {
    order: [...new Set(ids)],
    shelf: [],
    round: 1,
    onChange: null,
    get current() { return q.order[0] ?? null; },
    // 这一轮还剩几个没处理（待定的不算）
    get left() { return q.order.filter((id) => !deferred.has(id)).length; },
    isDeferred: (id) => deferred.has(id),
  };
  const has = (id) => q.order.includes(id);
  const out = (id) => q.order.splice(q.order.indexOf(id), 1);
  // 每次变化后：站第一个的是待定的 → 这一轮处理完了，开始新一轮
  const changed = () => {
    if (q.current !== null && deferred.has(q.current)) { q.round++; deferred.clear(); }
    q.onChange?.(q);
  };

  q.decide = (id) => { if (!has(id)) return; out(id); deferred.delete(id); changed(); };
  q.defer = (id) => { if (!has(id)) return; out(id); q.order.push(id); deferred.add(id); changed(); };
  q.shelve = (id) => { if (!has(id)) return; out(id); deferred.delete(id); q.shelf.push(id); changed(); };
  q.restore = (id) => {
    const i = q.shelf.indexOf(id);
    if (i < 0) return;
    q.shelf.splice(i, 1); q.order.push(id); changed();
  };
  q.select = (id) => { if (!has(id)) return; out(id); deferred.delete(id); q.order.unshift(id); changed(); };
  q.arrive = (id) => {
    if (has(id) || q.shelf.includes(id)) return;
    const i = q.order.findIndex((x) => deferred.has(x));
    if (i < 0) q.order.push(id); else q.order.splice(i, 0, id);
    changed();
  };
  return q;
}
