// 拍板排队的规则（不用开预览，只用 node）：定了 / 待定 / 搁置 / 放回 / 挑一件 / 新来的 / 第几轮。
// 运行：node 原型/我的办公室/测试/排队规则.mjs（工具/跑检查.sh 的「排队」部分，CI 也跑）
import { DecisionQueue } from '../拍板/queue.js';

const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const ids = (q) => q.line.map((x) => x.id + (x.later ? '(待定)' : '')).join(' ');
const mk = (...names) => names.map((id) => ({ id }));

// —— 排队 ——
{
  const q = new DecisionQueue(mk('a', 'b', 'c'));
  check(q.current.id === 'a' && q.round === 1, '一开始排第一的是第一件、第 1 轮');
  q.decide('a');
  check(ids(q) === 'b c', '定了：这件离开，轮到下一件', ids(q));
  q.defer('b');
  check(ids(q) === 'c b(待定)' && q.round === 1, '待定：排到这一轮最后', ids(q));
  q.arrive({ id: 'n' });
  check(ids(q) === 'c n b(待定)', '新来的：排在待定的前面', ids(q));
  q.decide('c'); q.decide('n');
  check(q.current.id === 'b' && !q.current.later && q.round === 2, '这一轮别的处理完，又轮到待定的那件，进入第 2 轮', `${ids(q)} 第${q.round}轮`);
  q.defer('b');
  check(q.current.id === 'b' && q.round === 3, '只剩一件时待定：还是它，轮数 +1', `第${q.round}轮`);
}
{
  const q = new DecisionQueue(mk('a', 'b', 'c'));
  q.shelve('a');
  check(ids(q) === 'b c' && q.shelf.map((x) => x.id).join() === 'a', '搁置：离开队伍，进搁置栏');
  q.decide('b'); q.decide('c');
  check(q.current === null, '搁置的不再轮到：别的都定完，队伍是空的');
  q.restore('a');
  check(q.current?.id === 'a' && q.shelf.length === 0, '放回：回到队伍里');
}
{
  const q = new DecisionQueue(mk('a', 'b', 'c'));
  q.defer('a');
  q.restore('nope');
  q.pick('a');
  check(ids(q) === 'a b c', '挑一件先处理：排到第一个，不再算待定', ids(q));
  q.pick('c');
  check(ids(q) === 'c a b', '挑任意一件都行', ids(q));

  q.shelve('b'); q.restore('b');
  check(ids(q) === 'c a b', '放回的排在队尾', ids(q));
  check(q.decide('zzz') === null && q.size === 3, '不存在的件：什么也不变');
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

const bad = res.filter((r) => !r[0]);
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? '  · ' + extra : ''}`);
console.log(bad.length ? `\n${bad.length} 条没过` : `\n全部 ${res.length} 条通过`);
process.exit(bad.length ? 1 : 0);
