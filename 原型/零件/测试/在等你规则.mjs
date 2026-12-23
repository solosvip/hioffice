// 「在等你」一叠的先后顺序（用户 11-07）：等得最久的在前、新来的排最后、「下一个」把最前的挪到最后、从侧栏查看的挪到最前、回复了的拿掉。
// 只用 node，不用开预览：node 原型/零件/测试/在等你规则.mjs（工具/跑检查.sh 也会跑它）
import { arrange, toFront, toBack, toNext, hasNext } from '../进度/M/在等你排队.js';
const res = [];
const check = (ok, what, got) => res.push([ok, what, got]);
const w = (...pairs) => pairs.map(([id, since]) => ({ id, since }));

let o = arrange([], w(['b', 20], ['a', 5], ['c', 30]));
check(o.join(' ') === 'a b c', '一开始：等得最久的在最前', o.join(' '));
o = arrange(o, w(['a', 5], ['b', 20], ['c', 30], ['n', 1]));
check(o.join(' ') === 'a b c n', '新冒出来的排到最后（哪怕它的时间更早，也不插队）', o.join(' '));
o = arrange(o, w(['b', 20], ['c', 30], ['n', 1]));
check(o.join(' ') === 'b c n', '回复了的拿掉，其余顺序不变', o.join(' '));
o = toBack(o, 'b');
check(o.join(' ') === 'c n b', '「下一个」：最前那件挪到最后', o.join(' '));
o = toFront(o, 'n');
check(o.join(' ') === 'n c b', '从侧栏查看某一件：它挪到最前', o.join(' '));
o = arrange(o, w(['n', 1], ['c', 30], ['b', 20]));
check(o.join(' ') === 'n c b', '大家都还在等：顺序一点不动', o.join(' '));
check(toBack(['a'], 'a').join() === 'a' && toFront(['a', 'b'], 'x').join() === 'a,b', '只有一件时「下一个」不变；不在叠里的不乱加', '');

// 停在终端里等点头的（这里写作大写）这里答不了：「下一个」不翻到它那儿
const far = (id) => id === id.toUpperCase();
const 翻 = (...ids) => toNext(ids, far).join(' ');
check(翻('a', 'F', 'b') === 'b a F', '最前能答：挪到最后，跳过要去点头的，翻到下一件能答的', 翻('a', 'F', 'b'));
check(翻('F', 'a', 'b') === 'a b F', '最前要去点头：挪走它，露出后一张', 翻('F', 'a', 'b'));
check(翻('F', 'G', 'a') === 'G a F', '从要去点头的翻过去只翻一张，后一张还是要点头的也照露', 翻('F', 'G', 'a'));
check(翻('a', 'F', 'G') === 'a F G', '没有别的能答的：转一圈回到原样', 翻('a', 'F', 'G'));
check(翻('a', 'b', 'c') === 'b c a', '一件要点头的都没有时和原来一样', 翻('a', 'b', 'c'));
const 留 = (...ids) => hasNext(ids, far);
check(!留('a') && !留('a', 'F') && !留('a', 'F', 'G') && 留('a', 'F', 'b') && 留('F', 'a') && 留('F', 'G') && !留('F'),
  '「下一个」：后面没有能转到的就不留；最前要去点头、后面还有的总留着', '');

for (const [ok, what, got] of res) console.log(`${ok ? '✓' : '✗'} ${what}${got ? `  · ${got}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `\n${bad} 条没通过` : `\n全部 ${res.length} 条通过`);
process.exit(bad ? 1 : 0);
