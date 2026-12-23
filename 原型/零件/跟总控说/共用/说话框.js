// 说话框：打字，回车发出去，Shift 加回车换行；中文选字时按回车只是选字，不发。
// 它没开着时换成「叫它来」；它在 Rex 里等你点「准不准」时换成「去看」——这时候不许送字，免得替你点了（工单 29 实测）。
// 说话框(host, 总, { 提示 }) → { 填(字), 停(), box }；总是 假总控 那样的
const 箭头 =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" '
  + 'aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
export const 问问看 = ['谁在等我？', '今天做成了什么？', '有没有卡住的？', '额度还够用吗？'];

export function 说话框(host, 总, { 提示 = '跟总控说' } = {}) {
  host.classList.add('say');
  host.innerHTML = `<form><textarea rows="1" aria-label="跟总控说"></textarea><button class="send" aria-label="发出去">${箭头}</button></form>
    <div class="shut"><span></span><button type="button" class="call"></button></div>`;
  const form = host.querySelector('form'), box = host.querySelector('textarea'), send = host.querySelector('.send');
  const 合身 = () => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight, 132)}px`; send.disabled = !box.value.trim(); };
  const 发 = () => { if (!box.value.trim()) return; 总.说(box.value); box.value = ''; 合身(); };
  box.addEventListener('input', 合身);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); 发(); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); 发(); });
  host.querySelector('.call').onclick = () => { if (总.看().态 === '没开') { 总.叫它来(); box.focus(); } else 总.去看(); };
  总.变(({ 态 }) => { host.dataset.s = 态; 
    box.placeholder = 态 === '忙' ? '它在忙，说了先排着' : 提示;
    host.querySelector('.shut span').textContent = 态 === '等准' ? '它在 Rex 里等你点' : '总控没开着';
    host.querySelector('.call').textContent = 态 === '等准' ? '去看' : '叫它来';
  });
  new ResizeObserver(合身).observe(host); // 摆好、有了宽度再量高
  return { box, 填(字) { box.value = 字; 合身(); box.focus(); } };
}
