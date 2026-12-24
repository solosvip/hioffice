// 说话框：打字，回车发出去，Shift 加回车换行；中文选字时按回车只是选字，不发。
// 它没开着时换成「叫它来」；它在 Rex 里等你点「准不准」时换成「去看」——这时候不许送字，免得替你点了（工单 29 实测）。
// 没收下的那句放回框里，框上面写一句为什么；正在开的时候按了回车，等它来了自己送。
// 说话框(host, 总, { 提示 }) → { box, 填(字), 说明(字, 是坏事), 办(叫总控做的一件事) }；总是 假总控、真总控 那样的
const 箭头 =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" '
  + 'aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
export const 问问看 = ['谁在等我？', '今天做成了什么？', '有没有卡住的？', '额度还够用吗？'];
const 说不了 = ['没开', '等准'];

export function 说话框(host, 总, { 提示 = '跟总控说' } = {}) {
  host.classList.add('say');
  host.innerHTML = `<p class="note" role="status" hidden></p>
    <form><textarea rows="1" aria-label="跟总控说"></textarea><button class="send" aria-label="发出去">${箭头}</button></form>
    <div class="shut"><span></span><button type="button" class="look">去看</button><button type="button" class="call">叫它来</button></div>`;
  const 选 = (s) => host.querySelector(s), box = 选('textarea'), send = 选('.send'), 叫 = 选('.call'), 看 = 选('.look'), 注 = 选('.note');
  let 等它来 = false, 该还 = false; // 该还：正打着字，框换成了那一条；换回来时光标还给它

  const 合身 = () => {
    box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight, 132)}px`;
    send.disabled = !box.value.trim() || 总.看().态 === '断了';
  };
  const 说明 = (字, 坏) => { 注.textContent = 字 ?? ''; 注.hidden = !字; 注.toggleAttribute('data-bad', !!坏); };
  const 办 = async (事) => { const 果 = await 事; 说明(果.错 ?? 果.话, 果.错); return 果; };
  const 填 = (字) => { box.value = 字; 合身(); 总.记着(字); };
  async function 发() {
    const 字 = box.value, { 态 } = 总.看();
    if (!字.trim() || 态 === '断了') return;
    if (态 === '正在开') { 等它来 = true; 说明('它来了就送出去'); return; }
    填('');
    if ((await 办(总.说(字))).错) 填(box.value ? `${字}\n${box.value}` : 字);
  }

  box.addEventListener('input', () => { 合身(); 说明(''); 等它来 = false; 总.记着(box.value); });
  box.addEventListener('keydown', (e) => { // 按住不放连出来的回车不发：别处按下的回车可能带进框里
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (!e.repeat) 发(); }
  });
  选('form').addEventListener('submit', (e) => { e.preventDefault(); 发(); });
  看.onclick = () => 办(总.去看());
  叫.onclick = async () => {
    该还 = true; 叫.disabled = true; 叫.textContent = '正在叫';
    await 办(总.叫它来());
    叫.disabled = false; 叫.textContent = '叫它来';
  };
  总.变(({ 态, 等什么, 可看 }) => {
    if (document.activeElement === box) 该还 = true;
    host.dataset.s = 态;
    box.placeholder = { 忙: '它在忙，说了先排着', 正在开: '它正在来，先写着', 断了: '连上了才能说，先写着' }[态] ?? 提示;
    选('.shut span').textContent = 等什么 || (态 === '等准' ? '它在 Rex 里等你点' : '它来了，就能在这儿说话'); // 没开着，上面的名字旁边写着了
    看.hidden = !可看 && 态 !== '等准'; 叫.hidden = 态 === '等准';
    合身();
    if (说不了.includes(态)) { 等它来 = false; return; }
    if (该还 && (document.activeElement === document.body || host.contains(document.activeElement))) box.focus({ preventScroll: true });
    该还 = false;
    if (等它来 && 态 !== '正在开' && 态 !== '断了') { 等它来 = false; 发(); }
  });
  new ResizeObserver(合身).observe(host); // 摆好、有了宽度再量高
  return { box, 填, 说明, 办 };
}
