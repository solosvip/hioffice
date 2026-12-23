// 左上角一排「换个场面看」：平常、正在做、排着、等你点、没开着、第一次。只给挑样子用，接真的以后没有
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
