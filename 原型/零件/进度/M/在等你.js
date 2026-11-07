// 「在等你」一叠（用户 11-07）：会场顶上正中，几件在等你就叠几张，最前一张最大，后面的从上沿露出一条边、一张比一张小（近大远小）。
// 点最前那张：打开它的「查看」面板（面板从叠的下面弹出来），挨个处理；面板开着时最前那张写「下一个」（只有一件时没有）。
// 先后顺序见 在等你排队.js。对外：createWaits(host, { onOpen(id), onNext(id) }) →
//   sync(groups)  按现在各组在等你的事重画（回复了的那张飞走，后面的往前挪）
//   front(id)     把这件挪到最前（侧栏点了它的「查看」）
//   opened(id)    面板现在开着哪一件（null 为关着），最前那张跟着换按钮
//   tune({ peek, shrink })  后面几张露多少、每张缩多少（调一调用）
//   order         现在的先后顺序（测试用）
import { arrange, toFront, toBack } from './在等你排队.js';
import { ago, esc } from './侧栏数据.js';

const SHOWN = 4; // 最多画几张，再多的藏在后面

export function createWaits(host, { onOpen, onNext }) {
  const el = document.createElement('div');
  el.className = 'waits';
  el.setAttribute('aria-label', '在等你');
  host.append(el);
  // 叠里每一张认「哪一组 + 什么时候开始等」：同一组回复完又冒出下一件，算新的一件，排到最后
  let order = [], groups = [], openId = null;
  const cards = new Map(); // 那一张 → 卡片
  const keyOf = (g) => `${g.id}:${g.need.since}`;
  const idOf = (key) => key.slice(0, key.lastIndexOf(':'));
  const keyFor = (id) => order.find((k) => idOf(k) === id);

  function card(g) {
    return `<i class="dot" data-status="waiting" aria-hidden="true"></i>
      <span class="w-tx"><b>${esc(g.people.find((p) => p.lead).name)} 在等你<small> · ${ago(g.need.since)}</small></b><small>${g.floor} ${esc(g.name)} · ${esc(g.need.q)}</small></span>
      <span class="w-n" hidden></span>
      <button class="w-go" data-open>查看</button><button class="w-next" data-next hidden>下一个</button>`;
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
      const id = idOf(key), g = groups.find((x) => x.id === id);
      let c = cards.get(key);
      if (!c) {
        c = document.createElement('div');
        c.className = 'w-card in';
        c.dataset.id = id;
        el.append(c);
        cards.set(key, c);
        setTimeout(() => c.classList.remove('in'), 400);
      }
      const html = card(g);
      if (c.dataset.html !== html) { c.innerHTML = html; c.dataset.html = html; }
      const front = k === 0;
      c.style.setProperty('--k', Math.min(k, SHOWN));
      c.style.zIndex = String(SHOWN + 1 - Math.min(k, SHOWN));
      c.toggleAttribute('data-front', front);
      c.toggleAttribute('data-gone', k >= SHOWN);
      c.inert = !front;
      c.setAttribute('aria-hidden', String(!front));
      // 最前那张：面板没开写「查看」、几件在等；开着写「下一个」
      const open = front && openId === id;
      c.querySelector('[data-open]').hidden = open;
      c.querySelector('[data-next]').hidden = !open || order.length < 2;
      const n = c.querySelector('.w-n');
      n.hidden = !front || open || order.length < 2;
      n.textContent = `共 ${order.length} 件`;
    });
  }

  el.addEventListener('click', (e) => {
    const c = e.target.closest('.w-card[data-front]');
    if (!c) return;
    if (e.target.closest('[data-next]')) {
      order = toBack(order, order[0]);
      paint();
      onNext(idOf(order[0]));
      return;
    }
    if (openId !== c.dataset.id) onOpen(c.dataset.id);
  });

  return {
    sync(next) {
      groups = next;
      order = arrange(order, groups.filter((g) => g.need).map((g) => ({ id: keyOf(g), since: g.need.since })));
      paint();
    },
    front(id) { const k = keyFor(id); if (k) { order = toFront(order, k); paint(); } },
    opened(id) { openId = id; paint(); },
    tune({ peek, shrink }) { el.style.setProperty('--peek', `${peek}px`); el.style.setProperty('--shrink', shrink); },
    get order() { return order.map(idOf); },
    get el() { return el; },
  };
}
