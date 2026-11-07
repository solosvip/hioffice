// 早会上每个组长说的话：第一人称，先说要你做什么，再说做到哪、谁在做、为什么、之前定过什么。
// 对外：speech(g) → 一段话；agenda(groups) → 发言顺序（等你的先说，其次停了的，再是在动的，做完的最后）
import { current, counts, stateOf, ATTENTION, ago, lead, indexOfCurrent } from './model.js';

const MIN = 60000;

export function speech(g) {
  const st = stateOf(g), c = current(g), { done, total } = counts(g), L = lead(g);
  const me = `我是 ${g.name} 的组长 ${L.name}。`;
  if (st === 'done') return `${me}我们的总计划 ${total} 项都做完了，没有要你管的事。`;
  const where = `总计划 ${total} 项，做完 ${done} 项；现在做第 ${indexOfCurrent(g) + 1} 项「${c.t}」，第 ${c.step + 1} 步、共 ${c.steps} 步，${c.who.join('、')}在做。`;
  const why = c.why ? `做它是因为：${c.why}` : '';
  const dec = c.decided?.length ? `之前定过：${c.decided[0].text}。` : '';
  // 要你定的那件事写在下面的卡片里，这里只说进度，不重复问题
  if (st === 'need') return `${me}有件事要你定，已经等了 ${ago(g.need.since).replace('前', '')}，就在下面。${where}`;
  if (st === 'stuck') return `${me}我们停了 ${Math.round((Date.now() - g.lastMove) / MIN)} 分钟——${g.now}。${where}${dec}`;
  return `${me}${where}眼下：${g.now}。${why}${dec}`;
}

export function agenda(groups) {
  return [...groups].sort((a, b) => ATTENTION[stateOf(a)] - ATTENTION[stateOf(b)] || (a.need?.since ?? a.lastMove) - (b.need?.since ?? b.lastMove));
}
