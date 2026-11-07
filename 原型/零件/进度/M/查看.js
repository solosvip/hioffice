// 「查看」面板：原样用楼层页那个（办公楼/office/ask.js：整理后 / 原话、点选项或自己写几句、发出前几秒能撤回），
// 这里只把 M 的组翻成它认的样子（楼层页按「楼层 + 人名」找人，这里一组就是一层，人是这组组长）。
// 对外：createLook({ model, bounds, onSend(id, text), onGo(id), onClose(id) }) → { open(id), close(), place(), current }
//   bounds() 给面板摆在哪：{ left, right, top }（会场那块、叠的下面）
import { setupAsk } from '../../../办公楼/office/ask.js';
import { current } from './model.js';

const ASKS = '../../../办公楼/asks/'; // 楼层页那几页手工做好的查看页

// 还没有查看页的，「原话」就照它问的写一遍
const rawOf = (n) => `**${n.q}**\n\n${n.why ?? ''}${n.options?.length ? `\n\n**可以选的**\n${n.options.map((o, i) => `${i + 1}. ${o.label}：${o.note}${i === n.pick ? '（推荐）' : ''}`).join('\n')}` : ''}`;

export function createLook({ model, bounds, onSend, onGo, onClose }) {
  if (!document.getElementById('ask')) document.body.insertAdjacentHTML('beforeend', '<div id="ask" class="ask" role="dialog" aria-label="在等你" hidden></div>');
  const lead = (g) => g.people.find((p) => p.lead);
  // 楼层页的看板那几样：member(楼层, 人名)、floor(楼层)、subscribe(有变化时叫我)
  const board = {
    member(id, name) {
      const g = model.byId(id), L = g && lead(g);
      if (!L || L.name !== name) return null;
      const n = g.need;
      return {
        name: L.name, tool: L.tool, lead: true, status: n ? 'waiting' : 'working', since: n?.since ?? g.lastMove, doing: n?.q ?? g.now,
        ask: n ? { page: n.page ? `${ASKS}${n.page}.html` : null, raw: n.raw ?? rawOf(n), item: g.plan.indexOf(current(g)) } : null,
      };
    },
    floor(id) {
      const g = model.byId(id);
      return { label: g.floor, name: g.name, plan: { title: g.title, items: g.plan.map((it) => ({ title: it.t, status: it.st })) } };
    },
    subscribe(fn) { model.on(() => fn()); },
  };
  const ask = setupAsk({
    board, bounds,
    onSend: (id, name, text) => onSend(id, text),
    onGo: (id) => onGo(id),
    onClose: (was) => onClose(was.floor),
  });
  return {
    open(id) { ask.open(id, lead(model.byId(id)).name); },
    close: () => ask.close(),
    place: () => ask.place(),
    get current() { return ask.current?.floor ?? null; },
  };
}
