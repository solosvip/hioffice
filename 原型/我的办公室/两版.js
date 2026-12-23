// 标准 / 极简：右下角那个小开关。标准是一屋子小人；极简不放小人，左边换成图和字（画什么由 main.js 定）。
// 记在这台电脑里，下次打开还是它；网址带 ?版=极简 时照网址，不记（看方案、测试用）。
// 两版(host, 换, 一来就要) → { 极简（现在是不是）, 拨(版) }；拨了才叫 换()，这时 极简 已经是新的；一来就要：打开时就当拨过了，不叫 换()
const 钥匙 = 'hioffice.版', 写死 = new URLSearchParams(location.search).get('版');
const 读 = () => { try { return localStorage.getItem(钥匙); } catch { return null; } }; // 隔离框里不让存，就只管这一次
const 记 = (版) => { try { localStorage.setItem(钥匙, 版); } catch { /* 同上 */ } };

export function 两版(host, 换, 一来就要) {
  let 现 = (一来就要 ?? 写死 ?? 读()) === '极简' ? '极简' : '标准';
  if (一来就要 && 写死 === null) 记(现);
  host.innerHTML = `<i aria-hidden="true"></i>${['标准', '极简'].map((版) => `<button role="radio" data-mode="${版}">${版}</button>`).join('')}`;
  const 们 = [...host.querySelectorAll('button')];
  function 标() {
    host.dataset.on = 现;
    for (const b of 们) { const 是 = b.dataset.mode === 现; b.setAttribute('aria-checked', 是); b.tabIndex = 是 ? 0 : -1; }
  }
  function 拨(版) {
    if (版 === 现) return;
    现 = 版;
    if (写死 === null) 记(版);
    标();
    换();
  }
  host.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 拨(b.dataset.mode); });
  host.addEventListener('keydown', (e) => { // 单选那样：上下左右都是换到另一个
    if (!/^Arrow/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const 另 = 们.find((b) => b.dataset.mode !== 现);
    拨(另.dataset.mode); 另.focus();
  });
  标();
  return { 拨, get 极简() { return 现 === '极简'; } };
}
