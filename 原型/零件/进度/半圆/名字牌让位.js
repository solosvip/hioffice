// 会场里名字牌挤在一起时怎么让（真数据里项目多、名字长）：撞上了就在自己脚下近处找空位——
// 往边上让不过半张、往下最多一格、往上最多提一点（贴进自己脚下那圈），挑挪得最少的；出画面的往回收，往下绝不出画面。
// 只算挪多少，不碰网页和 3D。
// 对外：spreadTags(spots, blocks, W, { gentle, H }) → [[spot, [往右几像素, 往下几像素]]]
//   spots   每张牌 { id, x 正中, y 上沿, w 宽, h 高, last 上回挪了多少（没有就不写）}，别的键原样带回去
//   blocks  先占着位、挪不动的框 [{ l, r, t, b, of, give }]（头顶的「!」「✓」、组长的脸和身子）；W 画面多宽；H 画面多高（不写就不管）
//           of 是哪组自己的（不挡他自己的牌子）；give 是实在没空位时肯不肯让压：不写＝绝不（头顶标记、别的牌子），
//           2＝身子先让，1＝脸最后让
//   gentle  组少时（版面是用户逐个定过的）：先当小人不存在排一遍，只挪真盖到别组的人的那几张（框上带的 pts：人身上的取样点）
const EDGE = 12, SPACE = 2, DROP = 32, LIFT = 8, STICK = 12; // 离画面边、牌子之间至少空多少；最多往下让一格、往上提多少；省出这么多才换位置
const price = ([dx, dy]) => Math.abs(dx) + (dy < 0 ? 200 - dy : 1.5 * dy); // 往上提会贴着自己的小人：别处都放不下才用
const MOVES = []; // 挪法 [往边上, 往下]，挪得少的排前面
for (let dy = -LIFT; dy <= DROP; dy += 4) for (let n = 0; n <= 96; n += 4) for (const dx of n ? [-n, n] : [0]) MOVES.push([dx, dy]);
MOVES.sort((a, b) => price(a) - price(b));

// slack：容忍压住几像素（已经挪好的位置，头顶标记一晃压到一点点不用再换；小人的框是不动的，不用容忍）
const clash = (a, b, slack) => (
  Math.min(a.r, b.r) - Math.max(a.l, b.l) > slack - SPACE && Math.min(a.b, b.b) - Math.max(a.t, b.t) > slack - SPACE);
// 牌子挪 (dx, dy) 之后占的框
const boxOf = ({ x, y, w, h }, dx, dy) => ({ l: x + dx - w / 2, r: x + dx + w / 2, t: y + dy, b: y + dy + h });
const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const COST = 12; // 实在要压时：挪远一像素顶多压住这么多平方像素
const FACE = 1e6; // 脸比身子贵这么多倍：有压身子就够的地方，绝不压脸

// 按给的先后一张张放（keep：上回的位置还放得下就尽量不换）。回每张挪多少、这一轮没放舒服的那些，和有多糟
function lay(order, blocks, W, H, keep) {
  const taken = [...blocks], moves = [], tight = [];
  let bad = 0;
  for (const spot of order) {
    const { id, x, w, last } = spot, half = w / 2;
    const edge = Math.max(0, EDGE - (x - half)) - Math.max(0, x + half - (W - EDGE));
    const at = (dx, dy) => boxOf(spot, dx, dy);
    const near = (p) => p.of !== undefined && p.of === id;
    const inside = (dx) => Math.abs(dx) <= half && x + dx - half >= EDGE - 1 && x + dx + half <= W - EDGE + 1;
    // over：肯让到第几级的框当它不在（3＝一个都不让）
    const slackFor = (p, slack) => (p.give ? 0 : p.tag ? Math.min(slack, SPACE) : slack); // 小人一点不让；名字牌之间只让到贴着
    const hits = (dx, dy, p, slack, over) => !near(p) && !(p.give >= over) && clash(at(dx, dy), p, slackFor(p, slack));
    const floor = H - spot.y - spot.h; // 最多往下挪这么多，再下就出画面了
    const fits = ([dx, dy], slack = 0, over = 3) => inside(dx) && dy <= floor && !taken.some((p) => hits(dx, dy, p, slack, over));
    const covered = (dx, dy) => taken.reduce((sum, p) => sum + (near(p) || !p.give ? 0 : area(at(dx, dy), p) * (p.give === 1 ? FACE : 1)), 0);
    const spots = MOVES.map(([n, dy]) => [edge + n, dy]);
    let best = spots.find((m) => fits(m));
    if (keep && last?.[1] <= DROP && fits(last, 3) && (!best || price(last) < price(best) + STICK)) best = last;
    if (!best) { // 哪儿都要压着点什么：头顶标记和别的牌子不让，挑压得少又挪得近的
      tight.push(spot);
      let least = Infinity;
      for (const m of spots) {
        if (!fits(m, 0, 1)) continue;
        const sum = covered(...m) + COST * price(m);
        if (sum < least) { least = sum; best = m; }
      }
      if (best) bad += covered(...best) >= FACE ? 100 : 1;
    }
    if (!best) {
      bad += 10000;
      const blocked = (dy) => taken.some((p) => !near(p) && !p.give && clash(at(edge, dy), p, 0));
      let dy = DROP;
      while (dy < 3 * DROP && blocked(dy)) dy += DROP;
      if (dy > floor) { // 往下没地方了就往上让：压着自己脚下，总比掉到画面外头看不见强
        dy = Math.min(DROP, floor);
        while (spot.y + dy > 0 && blocked(dy)) dy -= 4;
      }
      best = [edge, dy];
    }
    moves.push([spot, best]);
    taken.push({ ...at(...best), tag: true }); // 名字牌之间可以贴着，不能叠
  }
  return { moves, tight, bad };
}
// 这张牌有没有盖到别组小人身上的点（贴边 1 像素不算；取样点比真身稀，所以比检查那边严一档）
const covers = ([{ id, x, y, w, h }, [dx, dy]], blocks) => blocks.some((p) => p.of !== id
  && p.pts?.some(([px, py]) => Math.abs(px - x - dx) < w / 2 - 1 && py > y + dy + 1 && py < y + dy + h - 1));
export function spreadTags(spots, blocks, W, { gentle = false, H = Infinity } = {}) {
  if (gentle) {
    const plain = arrangeTags(spots, blocks.filter((p) => !p.give), W, H).moves;
    const hit = plain.filter((move) => covers(move, blocks));
    if (!hit.length) return plain;
    // 只挪真盖到人的那几张，别的原地当固定的牌子；这样摆不舒服才整个重排
    const rest = plain.filter((move) => !hit.includes(move)), fixed = rest.map(([spot, m]) => ({ ...boxOf(spot, ...m), tag: true }));
    const moved = arrangeTags(hit.map(([spot]) => spot), [...blocks, ...fixed], W, H);
    if (!moved.bad) return [...rest, ...moved.moves];
  }
  return arrangeTags(spots, blocks, W, H).moves;
}
// 从上往下放；有没放舒服的，扔掉上回的位置重排：先当第一次摆，再让放不下的先挑，取最不糟的那一轮（一样糟就不换，免得来回跳）
function arrangeTags(spots, blocks, W, H) {
  let order = [...spots].sort((a, b) => a.y - b.y || a.x - b.x), done = lay(order, blocks, W, H, true), prev = done;
  for (let round = 0; round < 5 && done.bad; round++) {
    if (round) order = [...prev.tight, ...order.filter((o) => !prev.tight.includes(o))];
    prev = lay(order, blocks, W, H, false);
    if (prev.bad < done.bad) done = prev;
  }
  return done;
}
