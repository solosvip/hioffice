// 早会在多大的窗口里怎么排（原型/零件/进度/M/版式.js）。只用 node，不用开预览：node 原型/零件/测试/早会版式.mjs（工具/跑检查.sh 的「早会」会跑它）
// 用户 2026-12-23：1440 宽、窗口很高时被排成上下，会场只剩顶上一条，最下面还空着一大块。
import { readFileSync } from 'node:fs';
import { 怎么排 } from '../进度/M/版式.js';

const res = [], check = (ok, what, got = '') => res.push([ok, what, got]);
const 排 = (们) => 们.map(([w, h]) => 怎么排({ w, h })).join();

const 宽 = 排([[1440, 1500], [1440, 900], [1000, 1400], [2560, 3000]]), 窄 = 排([[999, 1400], [900, 1200], [390, 800]]);
check(宽 === 'lr,lr,lr,lr', '1000 宽以上一律左右排，窗口再高也不变', 宽);
check(窄 === 'tb,tb,tb', '不到 1000 又偏高的才上下排', 窄);
check(排([[960, 640]]) === 'lr', '应用窗口最小时（960×640）还是左右排', 排([[960, 640]]));
check(怎么排({ w: 700, h: 900, side: false }) === 'solo', '不要侧栏时只剩会场');
const 听的 = [怎么排({ w: 952, h: 1250, lay: 'lr' }), 怎么排({ w: 1200, h: 1250, lay: 'tb' })].join();
check(听的 === 'lr,tb', '嵌在「我的办公室」里：外面照整个窗口定好了就照它的，不自己再量', 听的);
check(排([[700, 480]]) === 'float', '又小又矮时侧栏收起来', 排([[700, 480]]));

// 上下排只有会场和侧栏两行：多写一行，最下面就空着一块
const 样 = readFileSync(new URL('../进度/M/侧栏.css', import.meta.url), 'utf8');
const 行 = 样.match(/#board\[data-layout="tb"\] \{ grid-template-rows: ([^;]+);/)?.[1] ?? '';
check((行.match(/minmax\([^)]*\)|auto/g) ?? []).length === 2, '上下排时两行分完，底下不留空', 行);

for (const [ok, what, got] of res) console.log(ok ? '✓' : '✗', what, ok ? '' : `（实际：${got}）`);
process.exit(res.every(([ok]) => ok) ? 0 : 1);
