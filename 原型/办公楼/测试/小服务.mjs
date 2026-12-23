// 走查示例页用的小服务：只发 原型/ 里的文件，端口随机。起小服务({ '/多出来的一页': 网页内容 }) → { 根, 关 }，网址是 根 + 路径。
// 也能拿来换掉原有的文件（测试替身），按后缀认是什么；内容写 null 就回「没有内容」：嵌它的那个框一直空着，不算装好。
// 换文件走这里，别用 playwright 的 route：开了它，每个请求都要绕回脚本这边等一趟，开一页多花半秒。
// 第二个参是发哪个文件夹里的，不写就是这个工作区的 原型/（比样式.mjs 拿主线的那份一起开）。
// 照问答台那样让谁都能读：页面关进隔离框以后，没有这一条连自己的脚本都取不到。所以 原型/ 外面的一律不给。
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const 原型 = fileURLToPath(new URL('../../', import.meta.url));
const 种类 = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', glb: 'model/gltf-binary' };

export async function 起小服务(多出来 = {}, 发的 = 原型) {
  const 台 = createServer((问, 答) => {
    const 路 = decodeURIComponent(new URL(问.url, 'http://x').pathname), 件 = resolve(发的, `.${路}`);
    if (多出来[路] === null) return 答.writeHead(204).end();
    let 内容 = 多出来[路];
    try { 内容 ??= 件.startsWith(发的) ? readFileSync(件) : null; } catch { 内容 = null; } // 没有这个文件
    if (内容 === null) return 答.writeHead(404).end();
    const 种 = 种类[路.split('.').pop()] ?? (路 in 多出来 ? 'text/html' : 'application/octet-stream');
    答.writeHead(200, { 'content-type': `${种}; charset=utf-8`, 'access-control-allow-origin': '*' }).end(内容);
  });
  await new Promise((好) => 台.listen(0, '127.0.0.1', 好));
  return { 根: `http://127.0.0.1:${台.address().port}`, 关: () => 台.close() };
}
