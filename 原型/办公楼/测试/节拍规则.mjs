// 走查里推画面的那只钟（节拍.mjs）接手得对不对：机器忙，手头那一帧晚了好几秒才走完，接着推一下，画面照样画一笔。
// 出过的岔子：钟停在接手那一刻，画面等它追上来之前一笔都不画，会场空着就被当成停稳了（早会「长名字：10、8 组」时好时坏）。
// 只用 node，不用开浏览器：node 原型/办公楼/测试/节拍规则.mjs（工具/跑检查.sh 的「早会」会跑它）
import { 节拍 } from './节拍.mjs';

let 真 = 1000, 要的 = []; // 假的浏览器：真时间、什么时候刷新一下，都由这里说了算
const 刷新 = () => { const 这批 = 要的; 要的 = []; for (const f of 这批) f(真); };
Object.assign(globalThis, { window: globalThis, requestAnimationFrame: (f) => 要的.push(f), cancelAnimationFrame() {} });
Object.defineProperty(globalThis, 'performance', { value: { now: () => 真 }, configurable: true });
节拍();

let 上次 = performance.now(), 几笔 = 0;
const 画 = (t) => { requestAnimationFrame(画); if (t > 上次) { 上次 = t; 几笔++; } }; // 照会场的写法：比上次还早就不画
requestAnimationFrame(画);

const 接好 = window.__接拍({ 连定时: true });
真 += 3000; // 机器忙了三秒，手头那一帧才走
刷新();
await 接好;
几笔 = 0;
await window.__走拍(3, 20);
const 过 = 几笔 === 3;
console.log(`${过 ? '✓' : '✗'} 接手时手头那一帧晚了三秒：往后推三下，还是画三笔  · 画了 ${几笔} 笔`);
process.exit(过 ? 0 : 1);
