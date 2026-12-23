// 左上角一排「换个场面看」，假总控 里有几种场面就几颗。只给看样子用，真的那一页没有
export function 示例开关(总) {
  if (new URLSearchParams(location.search).has('embed')) return;
  const el = document.createElement('div');
  el.className = 'scenes'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '换个场面看');
  el.innerHTML = 总.场景们.map((x, i) => `<button type="button" aria-pressed="${!i}">${x}</button>`).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    总.摆(b.textContent);
  });
  document.body.append(el);
}
