// 示例数据那条路（原型）：小人怎么动、面板怎么跟着变、「查看」怎么回
//   小人换状态 / 进出楼层 → 写进看板快照 → 面板跟着变；有人开始等你或出错 → 顶上弹提醒
//   「查看」→ 打开一页说清它在问什么；点选项或写几句发回给它，它就接着干活（原型里不真的送进终端）
//   你的回复记进总计划对应那一项；原型里它过一会儿会来问下一件，一项的事都定完了，那一项过一会儿算做完
import { sampleBoard, demoOtherFloors, DOING, toolOf, HOME, asksOf } from './sample.js';
import { setupAsk } from './ask.js';

const MIN = 60 * 1000;
const NEXT_ASK_MS = 7000; // 原型：回答完多久它来问下一件
const PAGE_MS = 4500;     // 原型：下一件的页面要「整理」多久
const ITEM_DONE_MS = 9000; // 原型：一项的事都定完了，多久算这一项做完

export function sampleSource({ people }) {
  people.sample();
  const crew = people.crew;
  const board = sampleBoard();
  const asMember = (m, lead = false, minsAgo = 0) => ({
    name: m.name, tool: toolOf(m.name), status: m.status, since: Date.now() - minsAgo * MIN, doing: DOING[m.name] ?? '', lead, ...asksOf(m.name),
  });
  // 本层现在有谁：照 3D 里的小人填（开场时各自已经在这个状态待了一会儿）
  const start = [9, 3, 21, 7, 2, 14, 30];
  board.floor(HOME).members = [crew.lead, ...crew.members].filter(Boolean).map((m, i) => asMember(m, m === crew.lead, start[i % start.length]));
  for (const m of crew.members) m.asking = !!asksOf(m.name).ask;

  crew.onChange = (kind, m) => {
    if (kind === 'status') board.setStatus(HOME, m.name, m.status);
    else if (kind === 'join') board.join(HOME, asMember(m));
    else if (kind === 'leave') board.leave(HOME, m.name);
  };

  let hud = null, ask = null;

  // 发回给它：问题清掉，它回到干活（以后由汇总程序送进它的 Rex 分屏）
  function reply(floor, name, text) {
    const mb = board.member(floor, name);
    if (!mb) return;
    const was = mb.ask;
    mb.ask = null;
    if (was?.item !== undefined) board.decide(floor, was.item, text, name);
    const m = hud.inScene(floor, name);
    if (m) { m.asking = !!mb.queue?.length; crew.setStatus(m, 'working'); } else board.setStatus(floor, name, 'working');
    board.log({ at: Date.now(), name, floor, status: 'working', text: `收到你的回复：${text.length > 24 ? `${text.slice(0, 24)}…` : text}` });
    board.emit();
    hud.panels.setPicked(null);
    hud.notice.hint(`已发给 ${name}（原型：没有真的送进终端）`);
    if (mb.queue?.length) setTimeout(() => nextAsk(floor, name), NEXT_ASK_MS);
    else if (was?.item !== undefined) maybeFinish(floor, was.item);
  }
  // 原型：它接着干了一会儿，又来问下一件；页面先「整理中」几秒再出来
  function nextAsk(floor, name) {
    const mb = board.member(floor, name);
    if (!mb?.queue?.length) return;
    const next = mb.queue.shift();
    mb.ask = { ...next, page: null };
    setTimeout(() => { if (mb.ask?.raw === next.raw) { mb.ask.page = next.page; board.emit(); } }, PAGE_MS);
    const m = hud.inScene(floor, name);
    if (m) { m.asking = true; crew.setStatus(m, 'waiting'); } else board.setStatus(floor, name, 'waiting');
  }
  // 原型：一项里等你定的事都定完了，过一会儿组长把这一项标成做完，下一项开始
  function maybeFinish(floor, i) {
    const f = board.floor(floor);
    const it = f?.plan?.items[i];
    if (!it || it.status !== 'doing') return;
    const left = f.members.some((m) => (m.ask?.item === i) || m.queue?.some((q) => q.item === i));
    if (left) return;
    setTimeout(() => {
      if (it.status !== 'doing') return;
      it.status = 'done';
      const next = f.plan.items.find((x) => x.status === 'todo');
      if (next && !f.plan.items.some((x) => x.status === 'doing')) next.status = 'doing';
      const n = f.plan.items.indexOf(next);
      board.emit();
      hud.notice.hint(`${f.label} 第 ${i + 1} 项做完了：${it.title}${next ? `　下一项：第 ${n + 1} 项 ${next.title}` : '　总计划全部做完'}`);
    }, ITEM_DONE_MS);
  }

  // 调试控制条：平时收起，点「调试」展开
  function wireDebug() {
    const dbg = document.getElementById('btnDebug');
    const controls = document.getElementById('controls');
    dbg.addEventListener('click', () => {
      controls.hidden = !controls.hidden;
      dbg.setAttribute('aria-pressed', String(!controls.hidden));
      document.body.classList.toggle('debug-on', !controls.hidden); // 气泡里换状态的小圆点跟着显示
    });
  }

  return {
    board,
    goHint: '原型里还不能切分屏：接上汇总程序后，「切过去」会直接切到它的 Rex 分屏',
    get ask() { return ask; },
    // 楼层列表里点了别的层：3D 画面还只有本层，只换右边卡片和总计划
    view: (id) => hud.plan.setFloor(id),
    start(ui) {
      hud = ui;
      ask = setupAsk({ board, bounds: hud.bounds, onSend: reply, onGo: (floor, name) => hud.go(floor, name), onClose: () => hud.panels.setPicked(null) });
      demoOtherFloors(board, () => crew.demo);
      wireDebug();
    },
  };
}
