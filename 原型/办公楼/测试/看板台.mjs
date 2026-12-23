// 走查真数据的楼层页用：起一台看板服务，读一份临时的快照（不碰问答台），端口随机。跑完它自己跟着退、临时夹也删掉。
//   起看板台(快照) → 楼层页的网址(项目名)，不写项目名就是默认那层
//   样例  看板/测试/样例快照.json；要改几项就写 { ...样例, 组: … }
// 几段走查要的数据不一样，就各起一台：一台里来回换数据的话，得等它换上，还得一段等一段。
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const 仓库 = fileURLToPath(new URL('../../../', import.meta.url));
export const 样例 = JSON.parse(readFileSync(`${仓库}看板/测试/样例快照.json`, 'utf8'));

export async function 起看板台(快照) {
  const 夹 = mkdtempSync(`${tmpdir()}/走查-`), 文件 = `${夹}/快照.json`;
  writeFileSync(文件, JSON.stringify(快照));
  const 服务 = spawn('python3', ['-B', '看板/服务.py', '--样例', 文件, '--端口', '0', '--资料', 夹, '--跟着外壳'], { cwd: 仓库, stdio: ['pipe', 'pipe', 'inherit'] });
  process.on('exit', () => { 服务.kill(); rmSync(夹, { recursive: true, force: true }); });
  const { 端口 } = JSON.parse(await new Promise((好, 坏) => {
    服务.stdout.once('data', 好);
    服务.once('exit', () => 坏(new Error('看板服务没起来')));
  }));
  return (项目 = '') => `http://127.0.0.1:${端口}/${encodeURI('原型/办公楼/office.html')}${项目 && `#${encodeURIComponent(项目)}`}`;
}
