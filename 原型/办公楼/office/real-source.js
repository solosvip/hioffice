// 真数据那条路：快照（feed.js）→ 面板（Board）和 3D 里的小人；换楼层；「查看」接问答台的答题面板
//   3D 只站正在看的那一层的真在岗窗口：组长坐组长桌，其余最多 6 个，坐不下的只在名单里（real-board.js 的 seatPlan）
//   换楼层：整层人换掉，不坐电梯；同一层里人来了坐电梯上来、走了坐电梯下去；第一次打开直接坐好
//   快照变了只动变了的地方：座位不挪、镜头不动
//   看哪一层记在地址栏的 # 后面（刷新、前进后退都对）
import { Board } from './board.js';
import { subscribe } from './feed.js';
import { toBoard, askKey, seatPlan, newAsks, keepFloor, pickFloor, stateOf } from './real-board.js';
import { setupRealState } from './real-state.js';
import { setFloorLabel } from './floor-sign.js';
import { setWallSign } from './wall-sign.js';
import { setLiftFloor } from './lift-shaft.js';

const wanted = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

export function realSource({ people }) {
  const crew = people.crew;
  crew.keepSeats = true;
  // 第一份快照到之前什么数都不知道：写「—」或留白，不拿 0 充数
  const board = Object.assign(new Board({ floors: [], current: '', mode: 'duty', blind: 'wait' }), { waitingItems: null, doneToday: null });
  const sent = new Set();  // 交过的事（问答台已经收下，快照还没跟上）
  const known = new Set(); // 提醒过的事
  const screen = setupRealState();
  let snap = null, hud = null, first = true, drawn = false;
  let present = new Set(); // 上一次正看着这一层的有谁（用来分清「刚来」和「原来就在、只是换了座位」）
  let seats = { lead: null, members: [] };

  // —— 3D 里的小人 ——
  // 看不出忙闲的（在岗）照旧坐在桌前敲字、头顶什么都不挂
  const def = (floor, m) => {
    const [shape, color] = floor.looks?.get(m.name) ?? ['dango', 'coral'];
    return { name: m.name, shape, color, status: m.status === 'duty' ? 'working' : m.status };
  };
  const at = (floor, name) => floor.members.find((m) => m.name === name);
  // 在岗的、正在下班走掉的：不挂牌子，名字就摆在头顶正中
  function dress() {
    const floor = board.floor(board.current);
    for (const m of [crew.lead, ...crew.members]) {
      if (!m) continue;
      const quiet = ((floor && at(floor, m.name)?.status) ?? 'duty') === 'duty';
      m.f.badgeEl.classList.toggle('quiet', quiet);
      m.tag.element.classList.toggle('quiet', quiet);
    }
  }

  // 整层换掉：都直接坐好
  function seatAll(floor) {
    crew.clear();
    if (seats.lead) crew.setLead(def(floor, seats.lead));
    for (const m of seats.members) {
      const made = crew.add(def(floor, m));
      if (made) crew.settle(made); // 闲着的一打开就在休息区，不是先坐着再站起来走过去
    }
  }

  // 同一层里只动变了的
  function reseat(floor) {
    const wantLead = seats.lead?.name;
    const wantMembers = new Set(seats.members.map((m) => m.name));
    const L = crew.lead;
    if (L && L.name !== wantLead) {
      if (at(floor, L.name)) crew.take(L); // 还在岗，换到组员座位上
      else crew.dismissLead();            // 下班了，坐电梯走
    }
    for (const m of [...crew.members]) {
      if (m.leaving) continue;
      if (m.name === wantLead) crew.take(m); // 当了组长
      else if (wantMembers.has(m.name)) continue;
      else if (at(floor, m.name)) crew.take(m); // 还在岗，只是坐不下了
      else crew.remove(m);
    }
    if (wantLead && !crew.lead) {
      const old = crew.members.find((m) => m.name === wantLead);
      if (old) crew.take(old);
      crew.setLead(def(floor, seats.lead), { fromLift: !present.has(wantLead) });
    }
    for (const x of seats.members) {
      const m = crew.members.find((o) => o.name === x.name);
      if (!m) crew.add(def(floor, x), { fromLift: !present.has(x.name) });
      else if (m.leaving && !crew.recall(m)) continue; // 已经进了下楼的电梯：等它下去了再上来
      else crew.setStatus(m, def(floor, x).status);
    }
    if (crew.lead) crew.setStatus(crew.lead, def(floor, seats.lead).status);
  }

  // 走了的人下到楼下、这时又回来了：让他坐电梯上来
  crew.onChange = (kind, m) => {
    if (kind !== 'leave') return;
    const floor = board.floor(board.current);
    const back = floor && seats.members.find((x) => x.name === m.name);
    if (back) { crew.add(def(floor, back), { fromLift: true }); dress(); }
  };

  // —— 一份快照进来（goto：用户要换到哪一层）——
  function apply(goto) {
    let next = toBoard(snap, { sent });
    const prev = board.current;
    let cur = goto ?? (prev || wanted());
    if (cur && cur === prev && !next.floors.some((f) => f.id === cur)) next = keepFloor(next, board.floor(cur));
    cur = pickFloor(next.floors, cur);
    const floor = next.floors.find((f) => f.id === cur);
    const switched = !drawn || cur !== prev;
    seats = seatPlan(floor?.members ?? [], switched ? new Set() : new Set(crew.members.filter((m) => !m.leaving).map((m) => m.name)));
    if (floor && seats.rest.length) floor.note = `另有 ${seats.rest.length} 个没有座位，只在名单里`;
    const fresh = newAsks(known, next, { first });
    if (!next.blind) first = false;

    board.current = cur;
    board.load(next);
    if (switched) {
      drawn = true;
      hud.bubble.hide();
      if (floor) seatAll(floor); else crew.clear();
      setFloorLabel(floor?.label || ' ');
      setWallSign(floor);
      setLiftFloor(floor?.label);
      hud.panels.setView(cur);
      hud.plan.setFloor(cur);
    } else if (floor) reseat(floor);
    present = new Set(floor?.members.map((m) => m.name));
    dress();
    if (cur && wanted() !== cur) history.replaceState(null, '', `#${encodeURIComponent(cur)}`);
    for (const x of fresh) board.ping(x.floor, x.name);
    screen.show(stateOf(next, cur));
  }

  // —— 「查看」：问答台的答题面板（answer.js）——
  let answer = null, asking = null; // asking：面板里是谁的事 { floor, name }
  // 能在「查看」里回的那件：终端里等点头的（带去）这里回不了
  const answerable = (m) => (m?.ask && !m.ask.去 ? m.ask : null);
  const askingNow = () => asking && answerable(board.member(asking.floor, asking.name));
  const openPanel = (ask) => {
    const f = board.floor(asking.floor);
    answer.open(ask.号, { 项目: f.name, 楼: f.楼, 窗口: asking.name });
    document.body.classList.add('ask-open');
  };
  const forget = () => {
    asking = null;
    document.body.classList.remove('ask-open');
    hud.panels.setPicked(null);
  };
  const ask = {
    open(floor, name) {
      if (!answerable(board.member(floor, name))) return;
      if (!answer) { hud.notice.hint('答题面板还没装好，先到问答台网页上答'); return; }
      asking = { floor, name };
      openPanel(board.member(floor, name).ask);
    },
    close() { answer?.close(); if (asking) forget(); },
    place() { answer?.place(); },
  };
  // 交上去了：这件马上从画面上撤掉。用户还停在这件上，才接着开下一件（先本人的，再「在等你」里排最前的），
  // 一件都没有了才关。带大图时要交几秒，这期间可能已经点开别的或关了面板——眼前的不能动
  function onSent(id) {
    const done = board.all.flatMap((m) => [m.ask, ...(m.queue ?? [])]).find((a) => a?.号 === id);
    if (done) sent.add(askKey(done));
    apply();
    if (answer.current !== id) return;
    const next = askingNow() ? asking : board.attention.find(answerable);
    if (!next) { ask.close(); return; }
    ask.open(next.floor, next.name);
    hud.panels.setPicked(asking);
  }
  async function loadAnswer() {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'answer.css';
    document.head.appendChild(css);
    try {
      const { setupAnswer } = await import('./answer.js');
      answer = setupAnswer({ bounds: hud.bounds, onSent, onClose: forget });
    } catch (e) {
      console.warn('答题面板没装上', e.message);
    }
  }

  return {
    board,
    get ask() { return ask; },
    // 楼层列表里点了哪层：改地址栏，画面跟着换
    view(id) { if (id !== wanted()) location.hash = encodeURIComponent(id); },
    place() { screen.place(hud.bounds()); },
    start(ui) {
      hud = ui;
      loadAnswer();
      screen.show(stateOf(null, ''));
      addEventListener('hashchange', () => { if (snap) apply(wanted()); });
      subscribe((s) => { snap = s; apply(); });
    },
  };
}
