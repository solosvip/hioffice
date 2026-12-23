// 横着的二选一：灰槽里一片白滑过去，和右下角的「标准／极简」一个样子。一格 36 高、至少 64 宽，能点的上下补到 44。要引 拨片.css。
// 拨片(host, { 名, 两边: [甲, 乙], 换 }) → { 记数([甲几样要管, 乙几样]) }。一打开停在甲；拨到另一边叫 换(哪边)。
// 有要管的那一格，字后面跟一个小红数字；一样都没有就什么都不跟。键盘左右键能拨
export function 拨片(host, { 名, 两边, 换 }) {
  host.classList.add('sw');
  host.setAttribute('role', 'radiogroup');
  host.setAttribute('aria-label', 名);
  host.innerHTML = `<i aria-hidden="true"></i>${两边.map((x) => `<button type="button" role="radio" data-v="${x}">${x}<b class="n"></b></button>`).join('')}`;
  const 们 = [...host.querySelectorAll('button')];
  let 现 = 两边[0];
  const 停 = (哪) => {
    现 = 哪; host.dataset.at = 两边.indexOf(哪);
    for (const b of 们) { const 是 = b.dataset.v === 哪; b.setAttribute('aria-checked', 是); b.tabIndex = 是 ? 0 : -1; }
  };
  const 拨 = (哪) => { if (哪 !== 现) { 停(哪); 换(哪); } };
  host.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 拨(b.dataset.v); });
  host.addEventListener('keydown', (e) => { // 单选那样：上下左右都是换到另一个。用掉了要拦住，不然会捎给外面那一页去翻
    if (!/^Arrow/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const 另 = 们.find((b) => b.dataset.v !== 现);
    拨(另.dataset.v); 另.focus();
  });
  停(现);
  return {
    记数(数们) {
      们.forEach((b, i) => {
        const n = 数们[i];
        b.querySelector('.n').textContent = n || '';
        if (n) b.setAttribute('aria-label', `${两边[i]}，${n} 样要管`); else b.removeAttribute('aria-label');
      });
    },
  };
}
