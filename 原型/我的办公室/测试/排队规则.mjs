// 拍板排队的规则（只用 node，不用开预览；工具/跑检查.sh 也会跑）：
//   站第一个的就是现在处理的；定了 → 离队，轮到下一个；待定 → 去队尾，这一轮其他人处理完再轮到他；
//   搁置 → 离开队伍进搁置栏，不再轮转；从搁置栏点回来 → 回到队尾；点队里任何一个 → 他到最前面，其他人顺序不变；
//   有人等你时新来的人：排在待定的人前面（这一轮还没轮到新来的）；轮到待定的人时开始新一轮，待定标记清掉
import { createQueue } from '../queue.js';

const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const ids = (q) => q.order.join('');

let q = createQueue(['A', 'B', 'C', 'D']);
check(q.current === 'A' && ids(q) === 'ABCD', '一开始站第一个的是 A', ids(q));
q.decide('A');
check(q.current === 'B' && ids(q) === 'BCD', '定了 A：A 离队，轮到 B', ids(q));
q.defer('B');
check(q.current === 'C' && ids(q) === 'CDB', '待定 B：B 去队尾，轮到 C', ids(q));
check(q.left === 2 && q.isDeferred('B'), '这一轮还剩 2 个没处理（待定的不算）', `${q.left}`);
q.arrive('E');
check(ids(q) === 'CDEB', '新来的 E 排在待定的 B 前面', ids(q));
q.decide('C'); q.decide('D'); q.decide('E');
check(q.current === 'B' && !q.isDeferred('B') && q.round === 2, '这一轮处理完又轮到 B，开始第 2 轮，待定标记清掉', `${ids(q)} 第${q.round}轮`);
q.arrive('F');
check(ids(q) === 'BF', '新一轮里没有待定的人，新来的直接排队尾', ids(q));
q.shelve('B');
check(q.current === 'F' && q.shelf.join('') === 'B' && ids(q) === 'F', '搁置 B：B 进搁置栏，不在队里', `${ids(q)} 搁置:${q.shelf.join('')}`);
q.restore('B');
check(ids(q) === 'FB' && q.shelf.length === 0, '从搁置栏点回 B：B 回到队尾', ids(q));

q = createQueue(['A', 'B', 'C', 'D']);
q.select('C');
check(ids(q) === 'CABD', '点队里的 C：C 到最前面，其他人顺序不变', ids(q));
q.defer('C'); q.defer('A');
check(ids(q) === 'BDCA' && q.left === 2, '连着待定两个：按待定的先后排到队尾', `${ids(q)} 还剩${q.left}`);
q.select('A');
check(ids(q) === 'ABDC' && !q.isDeferred('A'), '点了待定的 A：A 到最前面，不再算待定', ids(q));
q.decide('A'); q.decide('B'); q.decide('D');
check(q.current === 'C' && q.round === 2, '剩下的全是待定的：开始下一轮', `${ids(q)} 第${q.round}轮`);
q.decide('C');
check(q.current === null && q.order.length === 0, '都处理完了：没有人在排队', String(q.current));
q.arrive('G');
check(q.current === 'G', '空着时来了人：他直接站第一个', String(q.current));
// 不认识的人、重复操作：不出错、不乱序
q.decide('Z'); q.defer('Z'); q.shelve('Z'); q.restore('Z'); q.arrive('G');
check(ids(q) === 'G', '对不在队里的人操作、重复来的人：队伍不变', ids(q));
// 每次变化都通知一声（界面靠它重排小人）
let n = 0; q = createQueue(['A', 'B']); q.onChange = () => n++;
q.defer('A'); q.decide('B'); q.shelve('A');
check(n === 3, '每次排队变化都通知界面', `${n} 次`);

for (const [ok, what, extra] of res) console.log(ok ? '通过' : '不对', what, extra);
process.exit(res.every((r) => r[0]) ? 0 : 1);
