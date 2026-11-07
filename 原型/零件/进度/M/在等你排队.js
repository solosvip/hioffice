// 「在等你」那一叠的先后顺序（用户 11-07）：等得最久的在最前，新冒出来的排到最后；
// 点「下一个」：最前那件挪到最后；从侧栏点某一件的「查看」：那件挪到最前；你回复了的从叠里拿掉。
// 只管顺序，不碰页面，测试见 原型/零件/测试/在等你规则.mjs
// waiting：现在在等你的那几件 [{ id, since }]（since 是开始等的时间）

// 按现在在等你的，把原来的顺序更新一遍：不在等了的拿掉，原来就在的不动，新来的按开始等的时间排到最后
export function arrange(order, waiting) {
  const ids = new Set(waiting.map((w) => w.id));
  const kept = order.filter((id) => ids.has(id));
  const fresh = waiting.filter((w) => !kept.includes(w.id)).sort((a, b) => a.since - b.since).map((w) => w.id);
  return [...kept, ...fresh];
}
export const toFront = (order, id) => (order.includes(id) ? [id, ...order.filter((x) => x !== id)] : order);
export const toBack = (order, id) => (order.includes(id) ? [...order.filter((x) => x !== id), id] : order);
