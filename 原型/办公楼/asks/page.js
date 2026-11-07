// 「查看」页的共用脚本：点带 data-reply 的按钮，把那句原话交给看板，由看板发给对应的 AI。
// 页面放在看板的隔离框里，碰不到看板本身，只能通过这一条消息说「用户选了这句」
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-reply]');
  if (b) parent.postMessage({ hioffice: 'reply', text: b.dataset.reply }, '*');
});
// 每个选项下面自动写上「会发送：……」，保证你看到的就是发出去的
for (const b of document.querySelectorAll('.opt [data-reply]')) {
  const s = document.createElement('span');
  s.className = 'says';
  s.textContent = `会发送：「${b.dataset.reply}」`;
  b.after(s);
}

// 右边一条滚动条（用户 11-07：放不下时要看得见）：系统的滚动条在 Mac 上只在滚的时候冒一下，这里自己画一条，
// 放得下时不显示；跟着滚；能拖，点空白处跳到那里
const bar = document.createElement('div');
bar.className = 'sbar';
bar.innerHTML = '<i></i>';
document.body.append(bar);
const thumb = bar.firstChild, doc = document.scrollingElement;
function paintBar() {
  const H = doc.scrollHeight, h = innerHeight, track = bar.clientHeight;
  bar.hidden = H <= h + 1;
  if (bar.hidden) return;
  const th = Math.max(36, (track * h) / H);
  thumb.style.height = `${th}px`;
  thumb.style.top = `${(doc.scrollTop / (H - h)) * (track - th)}px`;
}
addEventListener('scroll', paintBar, { passive: true });
addEventListener('resize', paintBar);
new ResizeObserver(paintBar).observe(document.body);
paintBar();
bar.addEventListener('pointerdown', (e) => {
  const H = doc.scrollHeight, h = innerHeight, track = bar.clientHeight, th = thumb.offsetHeight, k = (H - h) / (track - th);
  if (e.target !== thumb) doc.scrollTop = (e.clientY - bar.getBoundingClientRect().top - th / 2) * k; // 点空白处：跳过去，接着可以拖
  const y0 = e.clientY, top0 = doc.scrollTop;
  bar.setPointerCapture(e.pointerId);
  bar.classList.add('drag');
  const move = (ev) => { doc.scrollTop = top0 + (ev.clientY - y0) * k; };
  const up = () => { bar.classList.remove('drag'); bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
  bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerup', up);
  bar.addEventListener('pointercancel', up);
  e.preventDefault();
});
