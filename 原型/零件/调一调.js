// 「调一调」面板：打磨阶段和用户一起定细节用。用户提一个要改的地方，就在这里加一组选项，用户在页面上点着比较、挑一个。
// 挑了哪个：本机浏览器记住（刷新还在）；同时发给预览服务记进 临时/打磨选择.json，AI 直接读，不用用户转述
// （只有用 工具/打磨预览.py 起的预览才会记进文件；别的预览照样能点，只是不记文件）。
// 定稿后把挑中的写死进代码，删掉这一组。
// 对外：mountPolish(page, groups)
//   page：哪个零件，如 '拍板'
//   groups：[{ key, title, note?, choices: [{ v, label, hint? }], value（现在代码里用的）, apply(v) }]
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountPolish(page, groups) {
  if (!groups.length) return; // 没有要挑的就不显示面板
  if (new URLSearchParams(location.search).has('nopolish')) return; // 拼进「我的办公室」时不显示（要调去零件自己的页面），挑过的演示选项也不套用
  const KEY = `打磨:${page}`;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  const el = document.createElement('aside');
  el.className = 'polish glass';
  el.setAttribute('aria-label', '调一调');
  document.body.append(el);
  let open = true, note = '';

  function draw() {
    el.classList.toggle('closed', !open);
    el.innerHTML = `
      <header><b>调一调</b><span class="note">${esc(note)}</span><button class="fold" aria-expanded="${open}" title="${open ? '收起' : '展开'}">${open ? '收起' : '调一调'}</button></header>
      ${open ? groups.map((g) => `
        <section data-key="${g.key}">
          <h3>${esc(g.title)}</h3>${g.note ? `<p>${esc(g.note)}</p>` : ''}
          <div class="choices">${g.choices.map((c) => `<button data-v="${esc(c.v)}" aria-pressed="${String(cur(g) === c.v)}"${c.hint ? ` title="${esc(c.hint)}"` : ''}>${esc(c.label)}${c.v === g.value ? '<small>现在</small>' : ''}</button>`).join('')}</div>
        </section>`).join('') : ''}`;
  }
  const cur = (g) => saved[g.key] ?? g.value;

  el.addEventListener('click', (e) => {
    if (e.target.closest('.fold')) { open = !open; draw(); return; }
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const g = groups.find((x) => x.key === b.closest('section').dataset.key);
    const c = g.choices.find((x) => x.v === b.dataset.v);
    saved[g.key] = c.v;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* 隐私模式记不住，照样能点 */ }
    g.apply(c.v);
    note = '';
    draw();
    fetch('/打磨选择', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, key: g.key, title: g.title, value: c.v, label: c.label }) })
      .then((r) => { note = r.ok ? '已记下' : ''; draw(); }).catch(() => {});
  });
  // 打开时按上次挑的来
  for (const g of groups) if (cur(g) !== g.value) g.apply(cur(g));
  draw();
}
