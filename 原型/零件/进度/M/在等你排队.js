// 「在等你」那一叠的先后顺序（用户 11-07）：等得最久的在最前，新冒出来的排到最后；
// 点「下一个」：最前那件挪到最后；从侧栏点某一件的「查看」：那件挪到最前；你回复了的从叠里拿掉。
// 急的事（真数据里卡住的、高危的）新来时插到急事后面、不急的前面；正开着的那件（pinned）不被顶掉。
// 只管顺序，不碰页面，测试见 原型/零件/测试/在等你规则.mjs、真数据早会.mjs
// waiting：现在在等你的那几件 [{ id, since, urgent }]（since 是开始等的时间）

// 按现在在等你的，把原来的顺序更新一遍：不在等了的拿掉，原来就在的不动，新来的按开始等的时间排到最后（急的插到前面）
export function arrange(order, waiting, pinned = null) {
  const ids = new Set(waiting.map((w) => w.id));
  const kept = order.filter((id) => ids.has(id));
  const fresh = waiting.filter((w) => !kept.includes(w.id)).sort((a, b) => a.since - b.since);
  const out = [...kept, ...fresh.filter((w) => !w.urgent).map((w) => w.id)];
  const urgent = new Set(waiting.filter((w) => w.urgent).map((w) => w.id));
  let at = out.reduce((k, id, i) => (urgent.has(id) ? i + 1 : k), 0); // 最后一件急事后面
  if (pinned !== null && out[0] === pinned) at = Math.max(at, 1);
  out.splice(at, 0, ...fresh.filter((w) => w.urgent).map((w) => w.id));
  return out;
}
export const toFront = (order, id) => (order.includes(id) ? [id, ...order.filter((x) => x !== id)] : order);
export const toBack = (order, id) => (order.includes(id) ? [...order.filter((x) => x !== id), id] : order);
