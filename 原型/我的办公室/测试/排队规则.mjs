// 拍板排队的规则（不用开预览，只用 node）：定了 / 挑一件 / 新来的。
// 运行：node 原型/我的办公室/测试/排队规则.mjs（工具/跑检查.sh 的「排队」部分，CI 也跑）
import { DecisionQueue } from '../拍板/queue.js';

const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const ids = (q) => q.line.map((x) => x.id).join(' ');
const mk = (...names) => names.map((id) => ({ id }));

{
  const q = new DecisionQueue(mk('a', 'b', 'c'));
  check(q.current.id === 'a', '一开始排第一的是第一件');
  q.decide('a');
  check(ids(q) === 'b c', '定了：这件离开，轮到下一件', ids(q));
  q.arrive({ id: 'n' });
  check(ids(q) === 'b c n', '新来的：排到队尾', ids(q));
  q.decide('b'); q.decide('c'); q.decide('n');
  check(q.current === null && q.size === 0, '都定完：队伍是空的');
  q.arrive({ id: 'm' });
  check(q.current?.id === 'm', '空了以后新来的：直接排第一');
}
{
  const q = new DecisionQueue(mk('a', 'b', 'c'));
  check(q.decide('zzz') === null && q.pick('zzz') === null && ids(q) === 'a b c', '不存在的件：什么也不变', ids(q));
  q.pick('a');
  check(ids(q) === 'a b c', '挑排第一的：什么也不变', ids(q));
}
{
  const q = new DecisionQueue(mk('s', 'a', 'b', 'c', 'd'));
  q.pick('a');
  check(ids(q) === 'a b c d s', '挑队首：原来第一个去队尾', ids(q));
  q.pick('s');
  check(ids(q) === 's a b c d', '挑队尾：原来第一个去队首', ids(q));
  q.pick('c');
  check(ids(q) === 'c s a b d', '挑靠后半的：它直接排第一，原来第一个去队首，别人顺序不变', ids(q));
  const q2 = new DecisionQueue(mk('s', 'a', 'b', 'c', 'd'));
  q2.pick('b');
  check(ids(q2) === 'b a c d s', '挑靠前半的：它直接排第一，原来第一个去队尾，别人顺序不变', ids(q2));
}
{
  const q = new DecisionQueue(mk('a', 'b', 'c', 'd'));
  for (let i = 0; i < 4; i++) q.pick(q.line[1].id);
  check(ids(q) === 'a b c d', '一直点队首：一圈轮完回到原样（首尾相连）', ids(q));
}

const bad = res.filter((r) => !r[0]);
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? '  · ' + extra : ''}`);
console.log(bad.length ? `\n${bad.length} 条没过` : `\n全部 ${res.length} 条通过`);
process.exit(bad.length ? 1 : 0);
