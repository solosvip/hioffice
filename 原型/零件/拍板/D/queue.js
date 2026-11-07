// 要你拍板的排队：谁排第一，定了 / 挑一件先处理 / 新来的。
// 只管顺序，不碰页面，node 里也能跑（测试见 ../../测试/排队规则.mjs）。
//   定了：这件离开队伍，轮到下一件。
//   挑一件：它直接排第一；原来第一的那件，挑的在前半就去队尾、在后半就去队首，别的顺序不变。
//     点队首、点队尾就能一圈一圈轮着看，所以不用「待定」「搁置」（2026-11-05 用户去掉）。
//   新来的：排到队尾。
export class DecisionQueue {
  constructor(items = []) {
    this.line = items.map((it) => ({ ...it }));
  }

  get current() { return this.line[0] ?? null; }
  get size() { return this.line.length; }
  find(id) { return this.line.find((x) => x.id === id) ?? null; }

  decide(id) {
    const i = this.line.findIndex((x) => x.id === id);
    return i < 0 ? null : this.line.splice(i, 1)[0];
  }

  pick(id) {
    const k = this.line.findIndex((x) => x.id === id);
    if (k < 0) return null;
    const it = this.line[k];
    if (k > 0) {
      const [top, ...rest] = this.line.filter((x) => x !== it);
      this.line = k <= this.line.length / 2 ? [it, ...rest, top] : [it, top, ...rest];
    }
    return it;
  }

  arrive(item) {
    const it = { ...item };
    this.line.push(it);
    return it;
  }
}
