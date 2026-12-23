// 楼层页的走查用的看板服务：样例模式，读一份拷出来改着用的快照，不碰问答台。走查一退出跟着收。
//   const 台 = await 起看板(快照);   台.网址('相册') 是那一层的网址；台.写(新的) 换一份快照，服务每 0.02 秒看一眼文件
//   await 台.停()，await 台.起()      停掉、在原来那个端口上重开（看断开了、回来了页面怎么样）
//   样例快照()                       看板/测试/样例快照.json 的一份拷贝，随便改（看不出忙闲的样子）
//   忙闲样例()                       看板/测试/样例快照-忙闲.json 的一份拷贝：每种状态都有一个人
// 几段同时走（分段.mjs）、又各改各的快照，就各起一台：改的是各自的文件，互不相干；几份走查同时跑也一样。
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const 仓库 = fileURLToPath(new URL('../../../', import.meta.url)), 夹 = fileURLToPath(new URL('./截图/样例看板', import.meta.url));
const 原样 = readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8');
const 楼层页 = ['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/');
let 第几台 = 0;

export const 样例快照 = () => JSON.parse(原样);
export const 忙闲样例 = () => JSON.parse(readFileSync(`${仓库}看板/测试/样例快照-忙闲.json`, 'utf8'));

export async function 起看板(快照) {
  const 文件 = `${夹}/${process.pid}-${第几台 += 1}.json`; // 带上进程号：一台机器上同时跑两份走查，各写各的，不串
  let 服务 = null, 端口 = 0;
  const 写 = (新的) => { writeFileSync(`${文件}.新`, JSON.stringify(新的)); renameSync(`${文件}.新`, 文件); }; // 写好再换上，服务不会读到半截
  const 起 = async () => {
    const 话 = ['-B', `${仓库}看板/服务.py`, '--样例', 文件, '--端口', String(端口), '--测试间隔', '0.02'];
    服务 = spawn('python3', 话, { stdio: ['ignore', 'pipe', 'inherit'] });
    端口 = await new Promise((好, 坏) => {
      createInterface({ input: 服务.stdout }).once('line', (行) => 好(JSON.parse(行).端口));
      服务.once('exit', (码) => 坏(new Error(`看板服务没开起来，退出码 ${码}`)));
    });
  };
  const 停 = () => new Promise((好) => { 服务.once('exit', 好); 服务.kill(); });
  mkdirSync(夹, { recursive: true });
  写(快照);
  process.on('exit', () => 服务.kill());
  await 起();
  return { 写, 起, 停, 网址: (哪层) => `http://127.0.0.1:${端口}/${楼层页}${哪层 ? `#${encodeURIComponent(哪层)}` : ''}` };
}
