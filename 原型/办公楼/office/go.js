// 「切过去」：让 Rex 站到前面、翻到这个人那一格。只翻过去，不往里打字。快照里「能去」是真的才有得切。
// goTo(名) → 空的是到了；别的是一句话，说清为什么没到（系统在问许不许、那个窗口刚关了……），页面照着写给用户看
const ask = (name) => fetch('/api/people/show', { method: 'POST', body: JSON.stringify({ 名: name }),
  headers: { 'Content-Type': 'application/json', 'X-Hioffice-Key': globalThis.__总控口令 ?? '' } }); // 口令由看板服务写进网页（看板/总控入口.py）

export async function goTo(name) {
  try {
    let r = await ask(name);
    if (r.status === 401) { // hioffice 重开过，口令换了：从新的这一页里取来，再叫一次
      const page = await (await fetch(location.pathname + location.search)).text();
      globalThis.__总控口令 = /__总控口令="([^"]+)"/.exec(page)?.[1];
      r = await ask(name);
    }
    const back = await r.json();
    return back.错 ?? back.话 ?? '';
  } catch {
    return '和看板断开了，没切过去';
  }
}
