// 要你拍板的排队：谁排第一，定了 / 待定 / 搁置 / 放回 / 挑一件先处理 / 新来的。
// 只管顺序，不碰页面，node 里也能跑（测试见 ../测试/排队规则.mjs）。
//   定了：这件离开队伍，轮到下一件。
//   待定：这件排到这一轮最后；这一轮别的都处理完、又轮到它时，算进入下一轮（第几轮 +1）。
//   搁置：这件离开队伍进搁置栏，不再轮到；放回时排到队尾。
//   挑一件：队伍是首尾相连的一圈，整圈转到这件排第一，前后顺序不变。
//   新来的：排在这一轮待定的那几件前面（待定的本来就说好了排最后）。
export class DecisionQueue {
  constructor(items = []) {
    this.line = items.map((it) => ({ ...it, later: false }));
    this.shelf = [];
    this.round = 1;
  }

  get current() { return this.line[0] ?? null; }
  get size() { return this.line.length; }
  find(id) { return this.line.find((x) => x.id === id) ?? this.shelf.find((x) => x.id === id) ?? null; }

  decide(id) {
    const it = this.take(id);
    if (it) this.roll();
    return it;
  }

  defer(id) {
    const it = this.take(id);
    if (!it) return null;
    it.later = true;
    this.line.push(it);
    this.roll();
    return it;
  }

  shelve(id) {
    const it = this.take(id);
    if (!it) return null;
    it.later = false;
    this.shelf.push(it);
    this.roll();
    return it;
  }

  restore(id) {
    const i = this.shelf.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [it] = this.shelf.splice(i, 1);
    this.line.push(it);
    return it;
  }

  // 挑一件先处理：它直接排第一；原来第一的那件，挑的在前半就去队尾、在后半就去队首（挑队首=它去队尾，挑队尾=它去队首）；别的顺序不变
  pick(id) {
    const k = this.line.findIndex((x) => x.id === id);
    if (k < 0) return null;
    const it = this.line[k];
    if (k > 0) {
      const [top, ...rest] = this.line.filter((x) => x !== it);
      this.line = k <= this.line.length / 2 ? [it, ...rest, top] : [it, top, ...rest];
    }
    it.later = false; // 你挑它先处理，它就不算「排到最后」的那件了
    return it;
  }

  arrive(item) {
    const it = { ...item, later: false };
    const i = this.line.findIndex((x) => x.later);
    if (i < 0) this.line.push(it); else this.line.splice(i, 0, it);
    return it;
  }

  // 只从队伍里拿（搁置栏里的不算）
  take(id) {
    const i = this.line.findIndex((x) => x.id === id);
    return i < 0 ? null : this.line.splice(i, 1)[0];
  }

  // 排第一的是待定过的：这一轮别的都处理完了，进入下一轮
  roll() {
    if (!this.current?.later) return;
    this.round += 1;
    for (const x of this.line) x.later = false;
  }
}
