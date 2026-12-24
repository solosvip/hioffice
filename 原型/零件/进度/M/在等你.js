// 「在等你」一叠（用户 11-07）：会场顶上正中，几件在等你就叠几张，最前一张最大，后面的从上沿露出一条边、一张比一张小（近大远小）。
// 点最前那张：打开它的「查看」面板（面板从叠的下面弹出来），挨个处理；面板开着时最前那张写「下一个」（只有一件时没有）。
// 停在终端里等你点头的（far）这里答不了：写「切过去」（也走 onOpen，外面去切），「下一个」不翻到它那儿；它排在最前时自己带「下一个」，
// 不想现在去点头也看得到后面的。
// 先后顺序见 在等你排队.js。对外：createWaits(host, { onOpen(id), onNext(id), items, going(名) }) →
//   going(名)：正在切过去吗
//   items(groups) 把在等你的事列出来 [{ key, id, who, since, sub, urgent, risk, far, to }]；不传就按示例数据的样子：一组一件，id 就是组
//     （真数据一组可能好几件，id 是事号，见 真数据页.js；急的、高危的见 在等你排队.js 和 在等你.css）
//   sync(groups)  按现在在等你的事重画（回复了的那张飞走，后面的往前挪）
//   front(id)     把这件挪到最前（侧栏点了它的「查看」）
//   opened(id)    面板现在开着哪一件（null 为关着），最前那张跟着换按钮
//   tune({ peek, shrink })  后面几张露多少、每张缩多少（调一调用）
//   order         现在的先后顺序（测试用）
import { goButton } from '../../../办公楼/office/jumps.js';
import { arrange, toFront, toNext, hasNext } from './在等你排队.js';
import { morph } from './原地换.js';
import { ago, esc } from './侧栏数据.js';

const SHOWN = 4; // 最多画几张，再多的藏在后面

// 示例数据：一组同时只问一件
const fromGroups = (groups) => groups.filter((g) => g.need).map((g) => ({
  key: `${g.id}:${g.need.since}`, id: g.id, who: g.people.find((p) => p.lead).name, since: g.need.since, sub: `${g.floor} ${g.name} · ${g.need.q}`,
}));

export function createWaits(host, { onOpen, onNext, items = fromGroups, going = () => false }) {
  const el = document.createElement('div');
  el.className = 'waits';
  el.setAttribute('aria-label', '在等你');
  host.append(el);
  // 叠里每一张认 key：示例数据是哪一组 + 什么时候开始等（同一组又冒出下一件算新的一件）；真数据是事号（AI 改了版本还在原来的位置）
  let order = [], byKey = new Map(), openId = null;
  const cards = new Map(); // 那一张 → 卡片
  const idOf = (key) => byKey.get(key).id;
  const farKey = (key) => !!byKey.get(key).far;
  const keyFor = (id) => order.find((k) => idOf(k) === id);

  function card(it) {
    const risk = it.risk ? '<em class="tag risk">高危</em>' : '';
    const title = `<b>${risk}${esc(it.who)} ${it.far ? '等你点头' : '在等你'}<small> · ${ago(it.since)}</small></b>`;
    // 要去终端里点头的：切得过去才露按钮（to 是空的就是切不过去）
    const act = !it.far ? '<button class="go" data-open>查看</button>' : it.to ? goButton('go', going(it.to)) : '';
    // 「下一个」保持灰色（用户 11-07 定）：它是「这件先跳过、等会儿再说」，属于次要操作，和查看面板里的「切过去」「原话」一样；不改黑
    return `<span class="w-tx"><i class="dot" data-status="waiting" aria-hidden="true"></i>${title}<small>${esc(it.sub)}</small></span>
      <span class="w-n" hidden></span>
      ${act}<button class="ghost-s" data-next hidden>下一个</button>`;
  }

  function paint() {
    el.hidden = !order.length;
    el.style.setProperty('--shown', Math.min(order.length, SHOWN));
    for (const [key, c] of cards) {
      if (order.includes(key)) continue;
      // 回复了：这张往下落、淡出，再拿掉
      cards.delete(key);
      c.classList.add('out');
      c.inert = true;
      setTimeout(() => c.remove(), 320);
    }
    order.forEach((key, k) => {
      const it = byKey.get(key), id = it.id;
      let c = cards.get(key);
      if (!c) {
        c = document.createElement('div');
        c.className = 'w-card in';
        c.dataset.id = id;
        el.append(c);
        cards.set(key, c);
        setTimeout(() => c.classList.remove('in'), 400);
      }
      const html = card(it);
      // 只改变了的地方：按钮还是那一个，键盘焦点停在「切过去」上的，转起圈来也不丢
      if (c.dataset.html !== html) { morph(c, html); c.dataset.html = html; }
      c.toggleAttribute('data-risk', !!it.risk);
      c.toggleAttribute('data-stuck', !!it.far && !it.to); // 这里答不了、又切不过去：不放按钮、指针不变手，点它只看那一组
      const front = k === 0;
      c.style.setProperty('--k', Math.min(k, SHOWN));
      c.style.zIndex = String(SHOWN + 1 - Math.min(k, SHOWN));
      c.toggleAttribute('data-front', front);
      c.toggleAttribute('data-gone', k >= SHOWN);
      c.inert = !front;
      c.setAttribute('aria-hidden', String(!front));
      // 最前那张：面板没开写「查看」、几件在等；开着写「下一个」。要去终端里点头的没有面板可开，「下一个」一直在
      const open = front && openId === id;
      const opener = c.querySelector('[data-open]');
      if (opener) opener.hidden = open;
      c.querySelector('[data-next]').hidden = !front || !(open || it.far) || !hasNext(order, farKey);
      const n = c.querySelector('.w-n');
      n.hidden = !front || open || order.length < 2;
      n.textContent = `共 ${order.length} 件`;
    });
  }

  el.addEventListener('click', (e) => {
    const c = e.target.closest('.w-card[data-front]');
    if (!c) return;
    if (e.target.closest('[data-next]')) {
      const skip = farKey(order[0]); // 从要去点头的那张翻过去：只露出后一张，不替你打开
      order = toNext(order, farKey);
      paint();
      if (!skip) onNext(idOf(order[0]));
      return;
    }
    if (openId !== c.dataset.id) onOpen(c.dataset.id);
  });

  return {
    sync(groups) {
      const list = items(groups);
      const pinned = openId === null ? null : keyFor(openId) ?? null; // 要在换掉 byKey 之前认
      byKey = new Map([...byKey, ...list.map((it) => [it.key, it])]);
      order = arrange(order, list.map((it) => ({ id: it.key, since: it.since, urgent: it.urgent })), pinned);
      byKey = new Map(list.map((it) => [it.key, it]));
      paint();
    },
    front(id) { const k = keyFor(id); if (k) { order = toFront(order, k); paint(); } },
    opened(id) { openId = id; paint(); },
    tune({ peek, shrink }) { el.style.setProperty('--peek', `${peek}px`); el.style.setProperty('--shrink', shrink); },
    get order() { return order.map(idOf); },
    get el() { return el; },
  };
}
