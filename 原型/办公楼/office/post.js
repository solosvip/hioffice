// 往看板服务发一句，等它回话。口令由看板服务写进网页（看板/总控入口.py）；没连上、八秒没回话就抛错。
// post(路, 料) → 服务回的那份：成了是 { 好: true, … }，不成是 { 错: '给用户看的一句' }
const ask = (path, body) => fetch(path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  headers: { 'Content-Type': 'application/json', 'X-Hioffice-Key': globalThis.__总控口令 ?? '' } });

export async function post(path, body) {
  let r = await ask(path, body);
  if (r.status === 401) { // hioffice 重开过，口令换了：从新的这一页里取来，再叫一次
    const page = await (await fetch(location.pathname + location.search)).text();
    globalThis.__总控口令 = /__总控口令="([^"]+)"/.exec(page)?.[1];
    r = await ask(path, body);
  }
  return r.json();
}
