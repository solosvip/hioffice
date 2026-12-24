// 把信息面板、气泡、提醒条和 3D 小人接在一起：
//   点某个 AI（面板里、提醒条里、3D 里）→ 镜头飞过去、小人跳一下、冒气泡（别的楼层的人只冒气泡）
//   「查看」→ 打开一页说清它在问什么
//   「切过去」→ Rex 翻到它那一格（jumps.js）。点 3D 里的小人直接切；点名单里的一行只冒气泡
// 数据从哪来、小人怎么跟着数据走分两套：示例数据（sample-source.js）、真数据（real-source.js），这里只管两套共用的接线
import * as THREE from 'three';
import { needsYou } from './board.js';
import { live } from './feed.js';
import { setupPlan } from './plan.js';
import { setupPanels } from './panels.js';
import { setupBubble } from './bubble.js';
import { setupNotice } from './notice.js';
import { setupJumps } from './jumps.js';
import { sampleSource } from './sample-source.js';
import { realSource } from './real-source.js';

const _v = new THREE.Vector3();

export function setupHud({ people, focusOn, setInsets, project, onPlan }) {
  const crew = people.crew;
  const source = (live ? realSource : sampleSource)({ people });
  const { board } = source;

  let insets = { top: 0, bottom: 0, left: 0, right: 0 };
  // 中间这块给弹层用：上沿和两栏齐（3D 取景仍按顶栏底边算，见 setInsets）
  const bounds = () => ({ left: insets.left, right: innerWidth - insets.right, top: insets.panelTop ?? insets.top, bottom: innerHeight - insets.bottom });
  // 气泡另外还得让开底下那条总计划（它没显示时不算）
  const bubbleBounds = () => {
    const B = bounds(), bar = document.querySelector('.plan-bar')?.getBoundingClientRect();
    return bar?.height ? { ...B, bottom: Math.min(B.bottom, bar.top) } : B;
  };
  const inScene = (floor, name) => (floor === board.current ? crew.byName(name) : null);
  // 气泡跟着小人走：横向对准小人中线；平时摆在状态牌上边的上方，翻到下面时摆在脚下
  const locator = (name) => () => {
    const m = crew.byName(name);
    if (!m || m.inLift || !m.f.root.visible) return null; // 还没上来、在关着门的轿厢里：不跟
    m.tag.getWorldPosition(_v);
    const p = project(_v);
    const feet = project(m.f.root.position); // 头顶上面放不下时，气泡改放到脚下
    if (!p || !feet) return null;
    const r = m.f.badgeEl.getBoundingClientRect();
    return { x: p.x, top: r.height ? r.top : p.y, bottom: feet.y };
  };

  const jumps = setupJumps({
    changed: () => { bubble.render(); panels.redraw(); },
    open: (name) => bubble.current?.name === name,
    say: (text) => notice.hint(text),
  });
  const isReal = (floor, name) => board.member(floor, name)?.live; // 示例数据里的人切不了

  function select(floor, name, rect, { fly = true, keys = false } = {}) {
    const was = bubble.current?.name;
    if (was && was !== name) jumps.forget(was);
    const m = inScene(floor, name);
    bubble.show(floor, name, { debug: !!m, locate: m ? locator(name) : null, rect });
    panels.setPicked({ floor, name });
    if (m && !m.leaving) {
      if (fly) focusOn(m.f.root.position);
      m.f.react();
    }
    if (keys) bubble.focus();
  }
  // 名单外头点的「切过去」（「在等你」、提醒条）：冒出气泡，同时切。示例数据里切不了，顶上说一句
  function go(floor, name, rect, opts) {
    source.ask.close();
    select(floor, name, rect, opts);
    if (isReal(floor, name)) jumps.to(name); else notice.hint(source.goHint);
  }

  // 「查看」：气泡收起，在中间打开说明页
  function look(floor, name) {
    bubble.hide();
    source.ask.open(floor, name);
    panels.setPicked({ floor, name });
  }

  const bubble = setupBubble({
    board, jumps, bounds: bubbleBounds,
    onStatus: (floor, name, s) => { const m = crew.byName(name); if (m) crew.setStatus(m, s); },
    onGo: (floor, name) => (isReal(floor, name) ? jumps.to(name) : go(floor, name)), // 气泡已经开着，不用重新冒一遍
    onLook: look,
    onClose: (was) => { jumps.forget(was.name); panels.setPicked(null); },
    onHover: (floor, name, on) => { const m = inScene(floor, name); if (m) m.hold = on; },
  });
  const notice = setupNotice({ onLook: look, onGo: (f, n) => go(f, n) });
  const panels = setupPanels({
    board, jumps,
    onInsets(v) { insets = v; setInsets(v); source.ask.place(); plan.place(); source.place?.(); },
    onSelect: select,
    onGo: go,
    onLook: look,
    onView: (id) => source.view(id),
  });
  const plan = setupPlan({ board, bounds, onLook: look, onShow: onPlan });
  plan.place();

  // 只有你能处理的事刚冒出来：顶上弹提醒（组员等组长审的不弹）
  board.onStatus((floor, m) => {
    if (needsYou(m)) notice.need(floor, m, board.floor(floor).label);
  });

  source.start({ bounds, notice, panels, plan, bubble, inScene, go });

  return {
    board,
    // 点 3D 里的小人：气泡照旧冒出来，同时直接切过去。问答台上有事等你的不切（要的是答题），切不过去的也不切
    pick(m) {
      select(board.current, m.name, null, { fly: false });
      const who = board.member(board.current, m.name);
      if (who?.live && who.canGo && !(who.ask && !who.ask.去)) jumps.to(m.name);
    },
    openPlan: () => plan.open(),
    frame() { if (bubble.current) bubble.place(); },
  };
}
