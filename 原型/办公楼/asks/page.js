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
