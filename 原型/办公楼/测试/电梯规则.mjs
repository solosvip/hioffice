// 核对电梯的开关门规则（只算电梯自己，不用开预览）：node 原型/办公楼/测试/电梯规则.mjs
import { Lift, CAP, HOLD, TRIP, DOOR_T, MOVE, DROP, carFade } from '../office/lift.js';

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };
const dt = 1 / 30;
// 按 want / busy 跑一段时间，返回经过的秒数
const run = (L, sec, ctx) => { for (let t = 0; t < sec; t += dt) L.update(dt, ctx); };
const until = (L, cond, ctx, max = 30) => { let t = 0; while (!cond() && t < max) { L.update(dt, ctx); t += dt; } return t; };

// 1. 停在这层、没人要用：门一直关着
{
  const L = new Lift();
  run(L, 5, { want: false });
  check(L.state === 'idle' && L.open === 0, '没人用时门关着');
}
// 2. 有人来：开门，开到底大约 DOOR_T 秒
{
  const L = new Lift();
  const t = until(L, () => L.state === 'open', { want: true });
  check(Math.abs(t - DOOR_T) < 0.1 && L.open === 1, '有人来就开门', `用了 ${t.toFixed(2)} 秒`);
}
// 3. 门开着、附近一直有人往这边走：不关门
{
  const L = new Lift();
  until(L, () => L.state === 'open', { want: true });
  run(L, HOLD * 3, { want: true });
  check(L.state === 'open', '附近有人就一直等着不关门');
  // 附近没人了：等 HOLD 秒开始关门
  const t = until(L, () => L.state === 'closing', { want: false });
  check(Math.abs(t - HOLD) < 0.1, '附近没人了等几秒再关门', `等了 ${t.toFixed(2)} 秒`);
}
// 4. 有人正在进出（busy）：附近没别人也不关门
{
  const L = new Lift();
  until(L, () => L.state === 'open', { want: true });
  run(L, HOLD * 2, { want: false, busy: true });
  check(L.state === 'open', '有人正在进出时不关门');
}
// 5. 满了：马上关门，外面还有人也不等
{
  const L = new Lift();
  until(L, () => L.state === 'open', { want: true });
  for (let i = 0; i < CAP; i++) L.riders.push({});
  L.update(dt, { want: true });
  check(L.state === 'closing', `装满 ${CAP} 个人马上关门`);
}
// 6. 关门中有人来：不重新开门，等下一趟
{
  const L = new Lift();
  until(L, () => L.state === 'open', { want: true });
  until(L, () => L.state === 'closing', { want: false });
  L.update(dt, { want: true });
  check(L.state === 'closing', '关门中再来的人等下一趟');
}
// 7. 关上门、里面有人：电梯走，TRIP 秒后回来，回来时还有人等就再开门
{
  const L = new Lift();
  let arrived = 0;
  L.onClosed = (l) => { const n = l.riders.length; l.riders = []; return n > 0; };
  L.onArrive = () => { arrived++; };
  until(L, () => L.state === 'open', { want: true });
  L.riders.push({}, {});
  until(L, () => L.state === 'closing', { want: false });
  until(L, () => L.state !== 'closing', { want: true });
  check(L.state === 'away' && L.riders.length === 0, '关上门里面有人：电梯走了');
  const t = until(L, () => L.state !== 'away', { want: true });
  check(Math.abs(t - TRIP) < 0.1 && arrived === 1, '走了以后过一会儿回来', `用了 ${t.toFixed(2)} 秒`);
  L.update(dt, { want: true });
  check(L.state === 'opening', '回来时还有人在等：开门');
}
// 8. 关上门、里面没人：停在这层不走
{
  const L = new Lift();
  L.onClosed = (l) => l.riders.length > 0;
  until(L, () => L.state === 'open', { want: true });
  until(L, () => L.state === 'idle', { want: false });
  check(L.state === 'idle' && L.open === 0, '空着关门就停在这层');
}
// 9. 从楼下叫上来：call(delay) 后 delay 秒到，但轿厢得先下去再上来，最快 2×MOVE 秒；只在停着关门时才算数
{
  const L = new Lift();
  let arrived = 0;
  L.onArrive = () => { arrived++; };
  L.call(1.2);
  const t = until(L, () => L.state !== 'away', { want: false });
  check(Math.abs(t - 2 * MOVE) < 0.1 && arrived === 1, '从楼下叫上来：轿厢先下去再上来', `用了 ${t.toFixed(2)} 秒`);
  until(L, () => L.state === 'open', { want: true });
  L.call(1.2);
  check(L.state === 'open', '门开着时叫电梯不会把它叫走');
}
// 10. 轿厢看得见（玻璃电梯）：门在动时轿厢停在这层；关上门先往下走出视野才算走了，回来前先从下面升上来，停稳了才开门
{
  const L = new Lift();
  let left = -1, rose = -1, t = 0, movedWithDoor = 0, openBelow = 0, lowest = 0;
  L.onClosed = () => true;
  L.onLeft = () => { left = t; };
  L.onRise = () => { rose = t; };
  until(L, () => L.state === 'open', { want: true });
  const watch = () => {
    if (L.state !== 'away' && L.y !== 0) movedWithDoor++;
    if (L.open > 0 && L.y < 0) openBelow++;
    lowest = Math.min(lowest, L.y);
  };
  until(L, () => L.state === 'away', { want: false });
  for (; L.state === 'away' && t < 30; t += dt) { L.update(dt, { want: true }); watch(); }
  run(L, 2, { want: true }); watch();
  check(movedWithDoor === 0, '门开着、开门中、关门中轿厢都停在这层', `${movedWithDoor} 帧`);
  check(Math.abs(left - MOVE) < 0.1 && Math.abs(lowest + DROP) < 0.01, '关上门先往下走出视野才算走了', `第 ${left.toFixed(2)} 秒，最低 ${lowest.toFixed(2)}`);
  check(Math.abs(rose - (TRIP - MOVE)) < 0.1, '回来前先从下面升上来', `第 ${rose.toFixed(2)} 秒开始升`);
  check(openBelow === 0 && L.state === 'open', '停稳了才开门');
  check(carFade(0) === 1 && carFade(-DROP) === 0 && carFade(-DROP / 2) > 0 && carFade(-DROP / 2) < 1, '轿厢在这层看得清，走到楼下看不见，中间渐渐淡');
}
process.exit(bad ? 1 : 0);
