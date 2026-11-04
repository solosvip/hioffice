// 把信息面板、气泡、提醒条和 3D 小人接在一起：
//   小人换状态 / 进出楼层 → 写进看板快照 → 面板跟着变；有人开始等你或出错 → 顶上弹提醒
//   点某个 AI（面板里、提醒条里、3D 里）→ 镜头飞过去、小人跳一下、冒气泡（别的楼层的人只冒气泡）
//   「切过去」→ 以后切到它的 Rex 分屏；原型里先飞过去，再提示一句还不能切
//   「查看」→ 打开一页说清它在问什么；点选项或写几句发回给它，它就接着干活（原型里不真的送进终端）
//   你的回复记进总计划对应那一项；原型里它过一会儿会来问下一件，一项的事都定完了，那一项过一会儿算做完
import * as THREE from 'three';
import { sampleBoard, demoOtherFloors, DOING, toolOf, HOME, asksOf } from './sample.js';
import { needsYou } from './board.js';
import { setupPlan } from './plan.js';
import { setupPanels } from './panels.js';
import { setupBubble } from './bubble.js';
import { setupNotice } from './notice.js';
import { setupAsk } from './ask.js';

const MIN = 60 * 1000;
const NEXT_ASK_MS = 7000; // 原型：回答完多久它来问下一件
const PAGE_MS = 4500;     // 原型：下一件的页面要「整理」多久
const ITEM_DONE_MS = 9000; // 原型：一项的事都定完了，多久算这一项做完
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export function setupHud({ crew, focusOn, setInsets, project, onPlan }) {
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

  let insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const bounds = () => ({ left: insets.left, right: innerWidth - insets.right, top: insets.top, bottom: innerHeight - insets.bottom });
  // 3D 里画着哪几层的人：本层，还有下面那层（attach 接进来）
  const crews = new Map([[HOME, crew]]);
  const inScene = (floor, name) => crews.get(floor)?.byName(name) ?? null;
  // 气泡跟着小人走：横向对准小人中线；平时摆在状态牌上边的上方，翻到下面时摆在脚下
  const locator = (floor, name) => () => {
    const m = inScene(floor, name);
    if (!m || m.inLift || !m.f.root.visible || m.occluded) return null; // 还没上来、在关着门的轿厢里、被楼板挡着：不跟
    m.tag.getWorldPosition(_v);
    const p = project(_v);
    const feet = project(m.f.root.getWorldPosition(_w)); // 头顶上面放不下时，气泡改放到脚下
    if (!p || !feet) return null;
    const r = m.f.badgeEl.getBoundingClientRect();
    return { x: p.x, top: r.height ? r.top : p.y, bottom: feet.y };
  };

  function select(floor, name, rect, { fly = true } = {}) {
    const m = inScene(floor, name);
    bubble.show(floor, name, { debug: !!m && floor === HOME, locate: m ? locator(floor, name) : null, rect });
    panels.setPicked({ floor, name });
    if (m && !m.leaving) {
      if (fly && floor === HOME) focusOn(m.f.root.position); // 别的楼层的人不飞过去（以后点了换到那一层）
      m.f.react();
    }
  }
  function go(floor, name, rect) {
    ask.close();
    select(floor, name, rect);
    notice.hint('原型里还不能切分屏：接上汇总程序后，「切过去」会直接切到它的 Rex 分屏');
  }

  // 「查看」：气泡收起，在中间打开说明页
  function look(floor, name) {
    bubble.hide();
    ask.open(floor, name);
    panels.setPicked({ floor, name });
  }
  // 发回给它：问题清掉，它回到干活（以后由汇总程序送进它的 Rex 分屏）
  function reply(floor, name, text) {
    const mb = board.member(floor, name);
    if (!mb) return;
    const was = mb.ask;
    mb.ask = null;
    if (was?.item !== undefined) board.decide(floor, was.item, text, name);
    const m = floor === HOME ? crew.byName(name) : null; // 别的楼层改看板，那层的小人跟着看板走
    if (m) { m.asking = !!mb.queue?.length; crew.setStatus(m, 'working'); } else board.setStatus(floor, name, 'working');
    board.log({ at: Date.now(), name, floor, status: 'working', text: `收到你的回复：${text.length > 24 ? `${text.slice(0, 24)}…` : text}` });
    board.emit();
    panels.setPicked(null);
    notice.hint(`已发给 ${name}（原型：没有真的送进终端）`);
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
    const m = floor === HOME ? crew.byName(name) : null;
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
      notice.hint(`${f.label} 第 ${i + 1} 项做完了：${it.title}${next ? `　下一项：第 ${n + 1} 项 ${next.title}` : '　总计划全部做完'}`);
    }, ITEM_DONE_MS);
  }

  const ask = setupAsk({ board, bounds, onSend: reply, onGo: (floor, name) => go(floor, name), onClose: () => panels.setPicked(null) });
  const bubble = setupBubble({
    board, bounds,
    onStatus: (floor, name, s) => { const m = crew.byName(name); if (m) crew.setStatus(m, s); },
    onGo: (floor, name) => go(floor, name),
    onLook: look,
    onClose: () => panels.setPicked(null),
    onHover: (floor, name, on) => { const m = inScene(floor, name); if (m) m.hold = on; },
  });
  const notice = setupNotice({ onLook: look, onGo: (f, n) => go(f, n) });
  const panels = setupPanels({
    board,
    onInsets(v) { insets = v; setInsets(v); ask.place(); plan.place(); },
    onSelect: select,
    onGo: go,
    onLook: look,
    onView: (id) => plan.setFloor(id),
  });
  const plan = setupPlan({ board, bounds, onLook: look, onShow: onPlan });
  plan.place();

  // 需要你本人的事刚冒出来：顶上弹提醒（组员等组长审的不弹）
  board.onStatus((floor, m) => {
    if (needsYou(m)) notice.need(floor, m, board.floor(floor).label);
  });

  demoOtherFloors(board, () => crew.demo);

  // 调试控制条：平时收起，点「调试」展开
  const dbg = document.getElementById('btnDebug');
  const controls = document.getElementById('controls');
  dbg.addEventListener('click', () => {
    controls.hidden = !controls.hidden;
    dbg.setAttribute('aria-pressed', String(!controls.hidden));
    document.body.classList.toggle('debug-on', !controls.hidden); // 气泡里换状态的小圆点跟着显示
  });

  return {
    board,
    pick(m, floor = HOME) { select(floor, m.name, null, { fly: false }); },
    attach(floor, c) { crews.set(floor, c); },
    openPlan: () => plan.open(),
    frame() { if (bubble.current) bubble.place(); },
  };
}
