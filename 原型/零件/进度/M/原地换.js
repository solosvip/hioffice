// 把一块的内容换成新的 HTML，原来就在的节点留着、只改文字和属性：滚动位置、焦点、鼠标悬停、入场动画都不受打扰（真数据几秒一变）。
// 同一层里带 data-key 的按 key 认同一个（挪了位置也认得），没带的按位置和标签认。
// 对外：morph(el, html)
export function morph(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patch(el, t.content);
}

function patch(old, next) {
  const keyed = new Map([...old.children].filter((c) => c.dataset.key).map((c) => [c.dataset.key, c]));
  let at = old.firstChild;
  for (const n of [...next.childNodes]) {
    const key = n.nodeType === 1 ? n.getAttribute('data-key') : null;
    const same = at && at.nodeName === n.nodeName && !at.dataset?.key;
    const o = key ? keyed.get(key) : same ? at : null;
    if (!o) { old.insertBefore(n, at); continue; }
    if (o === at) at = at.nextSibling; else old.insertBefore(o, at);
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; continue; }
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    patch(o, n);
  }
  while (at) { const nx = at.nextSibling; at.remove(); at = nx; }
}
