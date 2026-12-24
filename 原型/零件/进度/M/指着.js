// 鼠标指着一个小人，他头顶冒一小条：名字、在干什么多久了；停住的写为什么停，问着你的写问的什么；最后一行说点一下会怎样。
// 只管摆：跟着他走，贴着头顶（挂着牌子的贴着牌子），头顶放不下就让到上沿，左右不出这块画面。不挡鼠标：点下去还是点到他。
// 说什么由外面给：say(小人) → { st 圆点颜色, 名, 说, 话, 点 }；空的那行不露，回 null 就什么都不冒。样子见 m.css 的 .point。
//   createPoint(host, say) → { at(小人 | null), place(top) 每帧调；top(小人) → { x, y } 头顶在画面里的哪一点（名字牌.js） }
import { esc } from './shell.js';

const GAP = 8, EDGE = 8; // 离头顶多远；离画面边多远

export function createPoint(host, say) {
  const el = document.createElement('div');
  el.className = 'point'; el.hidden = true;
  el.setAttribute('aria-hidden', 'true'); // 读屏听名字牌和右边「谁在做」，那里说的是同一份
  host.append(el);
  let who = null, html = '', w = 0, h = 0;

  function fill() {
    const it = who && say(who);
    el.hidden = !it;
    if (!it) { html = ''; return; }
    const line = (tag, text) => (text ? `<${tag}>${esc(text)}</${tag}>` : '');
    const next = `<b><i class="dot" data-status="${it.st}"></i>${esc(it.名)}${line('span', it.说)}</b>${line('p', it.话)}${line('small', it.点)}`;
    if (next === html) return;
    el.innerHTML = html = next;
    [w, h] = [el.offsetWidth, el.offsetHeight];
  }
  return {
    at(f) { who = f; fill(); },
    place(top) {
      if (!who) return;
      fill(); // 他的状态、点了会怎样，指着的时候也会变
      if (el.hidden) return;
      const { x, y } = top(who);
      const left = Math.min(Math.max(x - w / 2, EDGE), host.clientWidth - w - EDGE), up = Math.max(y - GAP - h, EDGE);
      el.style.transform = `translate(${Math.round(left)}px, ${Math.round(up)}px)`;
    },
  };
}
