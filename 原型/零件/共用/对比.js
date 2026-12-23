// 对比页：几个方案换着看，点按钮或按数字键。对比(题, [['A', '名字'], …], 先看哪个)；正在看的记在网址的 # 后面
export function 对比(题, 方案, 先看 = 方案[0][0]) {
  document.body.innerHTML = `<header><h1>${题}</h1><nav style="display:contents" aria-label="方案">
    ${方案.map(([id, 名]) => `<button class="pill" data-id="${id}">${id} · ${名}</button>`).join('')}</nav></header><iframe title="方案"></iframe>`;
  const 钮们 = [...document.querySelectorAll('nav button')], 框 = document.querySelector('iframe');
  const 看 = (id) => {
    框.src = `./${id}/index.html`;
    for (const b of 钮们) b.setAttribute('aria-pressed', b.dataset.id === id);
    history.replaceState(null, '', `#${id}`);
  };
  for (const b of 钮们) b.addEventListener('click', () => 看(b.dataset.id));
  addEventListener('keydown', (e) => { const p = 方案[+e.key - 1]; if (p) 看(p[0]); });
  看(方案.some(([id]) => `#${id}` === location.hash) ? location.hash.slice(1) : 先看);
}
