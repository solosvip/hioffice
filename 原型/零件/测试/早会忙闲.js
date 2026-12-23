// 早会分得清谁在忙、谁闲着，点小人就去找他（工单 41、42）：只用 node 的规则，和在画面里真点一遍的几段。由 真数据早会.mjs 走
import { translate, createLiveModel } from '../进度/M/真数据.js';
import { 找他, 指着说 } from '../进度/M/找他.js';
import { 忙闲样例, 照抄 } from './早会底子.mjs';

export async function 忙闲规则({ check }) {
  const eq = 照抄(check), t = translate(忙闲样例());
  const 组 = (名, d = t) => d.groups.find((g) => g.name === 名), 人 = (名, d = t) => d.groups.flatMap((g) => g.people).find((p) => p.name === 名);

  // 每个人的字、神态、头顶
  eq(t.groups.flatMap((g) => g.people.map((p) => [p.name, p.text, p.mood, p.badge])), [
    ['读书笔记-j0', '等你', 'waiting', true],
    ['相册-a1', '等你', 'waiting', true], ['相册-b2', '在忙', 'working', false], ['相册-c3', '等你', 'waiting', true], ['相册-d4', '等你点头', 'waiting', true],
    ['天气调研-h8', '刚忙完', 'done', true], ['记账本-e5', '停住了', 'error', true],
    ['音乐盒-f6', '等你', 'waiting', true], ['音乐盒-g7', '在忙', 'working', false], ['小工具-i9', '闲着', 'idle', true],
  ], '七种样子：字、神态、头顶挂不挂牌子');
  eq(t.groups.map((g) => [g.name, g.stateText, g.tone, g.mood, g.badge]), [
    ['读书笔记', '在等你', 'you', 'waiting', true], ['相册', '在等你', 'you', 'waiting', true], ['天气调研', '刚忙完', 'done', 'done', true],
    ['记账本', '停住了', 'stuck', 'error', true], ['音乐盒', '在等你', 'you', 'waiting', true], ['小工具', '闲着', 'stall', 'idle', true],
  ], '一组写哪几个字、组长头顶挂什么：有事等你最要紧，再照里面的人');
  eq([t.today.need, t.today.busy, t.today.known, t.today.duty], [5, 4, 9, 10], '停在终端里等点头的也算在等你；几个在忙、几个看得出');
  eq([人('记账本-e5').why, 人('相册-d4').why, 人('相册-b2').why], ['5 小时的额度用完了，16:40 清零', '想做一件事，等你准不准', ''], '停住、等点头的说得出为什么');
  const 远 = t.waits.filter((w) => w.far);
  eq(远.map((w) => [w.who, w.to]), [['相册-d4', '相册-d4']], '等点头的那件认得出：这里答不了，去找谁');

  // 组长自己在忙、组里没事等你：头顶「…」；看不出的照旧不挂；总计划全做完了，还有人忙就写在忙
  const 换 = (改) => { const s = 忙闲样例(); 改(s); return translate(s); };
  const 盒 = (d) => { const g = 组('音乐盒', d); return [g.stateText, g.mood, g.badge]; };
  const 没人问 = (s) => { for (const g of s.组) g.在等你 = []; };
  eq(盒(换(没人问)), ['在忙', 'working', true], '问的事撤下了：组长退回本来在忙，头顶「…」，这组写在忙');
  eq(人('音乐盒-f6', 换(没人问)).since, null, '退回来的，不知道从什么时候起，不写多久');
  eq(盒(换((s) => { 没人问(s); for (const g of s.组) for (const p of g.人) [p.状态, p.忙] = ['在岗', null]; })), ['在岗', 'done', false], '一个都看不出来：写在岗，不挂牌子');
  const 做完 = (状态, 忙) => 换((s) => {
    没人问(s);
    const g = s.组.find((x) => x.名 === '读书笔记');
    [g.人[0].状态, g.人[0].忙] = [状态, 忙];
  });
  eq([['在忙', true], ['闲着', false], ['在岗', null]].map(([a, b]) => { const g = 组('读书笔记', 做完(a, b)); return [g.stateText, g.mood, g.badge]; }),
    [['在忙', 'working', true], ['做完了', 'idle', true], ['做完了', 'done', true]], '总计划全做完：有人忙还是写在忙，没人忙才写做完了；看不出忙闲的组长挂勾');

  // 刚答掉、快照还没跟上：那个人退回他本来忙不忙
  const m = createLiveModel();
  m.load(忙闲样例());
  m.sent(m.waits.find((w) => w.who === '相册-c3').key);
  eq([人('相册-c3', m).text, 组('相册', m).stateText, m.today.need], ['闲着', '在等你', 4], '答掉一件：问的那个人退回闲着，组里还有别的就还是在等你');

  // 连不上问答台：终端里等点头的不靠它，照样摆；断开了：什么都不摆，字一律退成在岗，点了也不去
  const down = translate({ ...忙闲样例(), 连上: false }), lost = translate({ ...忙闲样例(), 断了: true });
  eq([down.waits.map((w) => w.who), down.today.need, down.today.busy, 人('相册-a1', down).text], [['相册-d4'], null, 4, '在忙'],
    '连不上问答台：只剩停在终端里等点头的，忙闲照样分得清');
  eq([lost.waits.length, [lost.today.busy, lost.today.known], [...new Set(lost.groups.flatMap((g) => g.people.map((p) => p.text)))]], [0, [0, 0], ['在岗']],
    '和看板断开：不拿旧的冒充，都写在岗');
  eq([lost, t].map((d) => d.groups.flatMap((g) => g.people).filter((p) => p.canGo).length), [0, 7], '断开了谁都切不过去；平常能切的七个');

  // 点他去哪
  const 到哪 = (g, 名) => { const 到 = 找他(g, 名); return 到.看?.slice(-4) ?? 到.去 ?? ''; };
  const 去哪 = (d) => Object.fromEntries(d.groups.flatMap((g) => g.people.map((p) => [p.name, 到哪(g, p.name)])));
  eq(去哪(t), {
    '读书笔记-j0': 'dddd', '相册-a1': 'bbbb', '相册-b2': '相册-b2', '相册-c3': 'cccc', '相册-d4': '相册-d4', '天气调研-h8': '天气调研-h8',
    '记账本-e5': '记账本-e5', '音乐盒-f6': 'aaaa', '音乐盒-g7': '', '小工具-i9': '小工具-i9',
  }, '点小人：问着你的看那件，别的翻到他那一格，切不过去的哪也不去');
  const 只留 = (谁) => 换((s) => {
    const g = s.组.find((x) => x.名 === '相册');
    g.在等你 = g.在等你.filter((w) => w.谁 === 谁); g.人[0].状态 = '在忙';
  });
  const 替 = 只留('相册-c3'), 只剩点头 = 只留('相册-d4');
  eq([去哪(替)['相册-a1'], 去哪(只剩点头)['相册-a1']], ['cccc', '相册-d4'], '组长头顶的「!」是替组员举的：点他就去看组员那件、去找那个组员');

  // 指着他冒的那一小条
  const 说 = (名, going, d = t) => {
    const s = 指着说(d.groups.find((g) => g.people.some((p) => p.name === 名)), 名, going);
    return [s.说.replace(/ · .*/, ' · 多久'), s.话, s.点];
  };
  eq(说('相册-b2'), ['在忙 · 多久', '', '点一下切过去'], '在忙的：忙了多久、点了会怎样');
  eq(说('记账本-e5'), ['停住了 · 多久', '5 小时的额度用完了，16:40 清零', '点一下切过去'], '停住的：为什么停');
  eq(说('相册-c3'), ['等你 · 多久', '搜索结果按时间排还是按相似度排', '点一下看它在问什么'], '问着你的：问的什么');
  eq(说('相册-d4', (名) => 名 === '相册-d4'), ['等你点头 · 多久', '想做一件事，等你准不准', '正在切过去'], '正在切的时候写着正在切');
  eq(说('天气调研-h8')[0], '刚忙完', '刚忙完的不写多久');
  eq(说('音乐盒-g7'), ['在忙 · 多久', '', ''], '切不过去、也没问什么的：不说点一下');
  eq(说('相册-a1', undefined, 替), ['在忙 · 多久', '相册-c3 在等你：搜索结果按时间排还是按相似度排', '点一下看它在问什么'], '组长替组员举着：说清是谁在等你');
  eq(说('相册-a1', undefined, 只剩点头)[2], '点一下切到 相册-d4', '点了是去找组员的：写明去谁那');
  eq(指着说(t.groups[0], '不在这组的人'), null, '人刚走：什么都不冒');
}
