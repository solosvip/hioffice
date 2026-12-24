// 把一段 html 变成一个元素。写进去的字先过 esc（写法.js）
export const 造 = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
