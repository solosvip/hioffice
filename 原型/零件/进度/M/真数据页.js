// 真数据下的早会：打开就是现在真有动静的项目。快照从 办公楼/office/feed.js 来，翻成 model（真数据.js），会场、「在等你」一叠照旧用；
// 会场那块画小人还是画字和图由 画法.js 换（标准 / 极简），这里只当它是会场，不管画的是什么。
// 右边换成 真数据侧栏.js；「查看」用 办公楼/office/answer.js，「切过去」用 办公楼/office/jumps.js。没有演示按钮、没有「调一调」。约定见 .scratch/看板第一版/真数据接口.md。
import { 怎么排 } from './版式.js';
import { subscribe } from '../../../办公楼/office/feed.js';
import { createLiveModel } from './真数据.js';
import { mountShell } from './shell.js';
import { 画板 } from './画法.js';
import { createWaits } from './在等你.js';
import { createLiveSide } from './真数据侧栏.js';
import { setupJumps } from '../../../办公楼/office/jumps.js';
import { 找他, 指着说 } from './找他.js';

for (const href of ['../../../办公楼/answer.css', './真数据.css']) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${href}">`);

const model = createLiveModel();
let meeting = null, answer = null; // 会场、答题面板在下面装；版式回调可能比它们早，先按没有处理
const shell = mountShell({ title: '早会', model, onSize: layout, demo: false }), { board } = shell;
board.innerHTML = `<div id="people"></div><aside id="content" class="side" aria-live="polite"></aside><button class="open-side">概况</button>
  <p class="link-banner" role="status" hidden><i aria-hidden="true"></i><span></span></p>
  <div class="empty-card" hidden><b>现在没有人在岗</b><span>有窗口登记在岗，或者有事在等你时，就会出现在这里</span></div>`;
const people = board.querySelector('#people'), sideEl = board.querySelector('#content');
const banner = board.querySelector('.link-banner'), empty = board.querySelector('.empty-card');
const BANNER = { wait: '正在接上看板…', down: '连不上问答台', lost: '和看板断开了，正在重连' };

let 歇着 = false, 停下来 = 0; // 外面开着设置（见下面的 歇）；会场装好之前就可能知道了
meeting = await 画板(people, model, {
  画法: shell.look, 给: {
    onPick: (id, 名) => (名 ? pickPerson(id, 名) : open(id)), onLook: (no) => look(no),
    会场: { headroom: 64, roof: { bottom: 92, wide: 520 }, spread: true, foot: () => shell.foot, say: (id, 名) => 指着说(model.byId(id), 名, jumps.going) },
  },
  换了(画法) { board.dataset.draw = 画法; answer?.place(); }, // 顶上那一叠、侧栏、开着的答题面板跟着换
});
meeting.停住(歇着);
// 「切过去」没切成时说一句：从右边「谁在做」那一行点的，写在那一行底下；点小人、点那一叠、点通知来的，用飘字说，比平常的多留几秒
const fromRow = new Set();
const jumps = setupJumps({
  changed() { side.render(); waits.sync(model.groups); },
  open: (名) => fromRow.has(名) && !!model.byId(side.current)?.people.some((p) => p.name === 名),
  say: (话) => shell.toast(话, 6),
});
function go(名, { row = false } = {}) {
  fromRow[row ? 'add' : 'delete'](名);
  jumps.to(名);
}
const side = createLiveSide(sideEl, model, {
  onSelect: pick, onLook: (no) => look(no), onHover: (id) => meeting.eager(id), onGo: (名) => go(名, { row: true }), jumps,
});
const waits = createWaits(board, {
  onOpen: (no) => look(no), onNext: (no) => look(no), going: jumps.going,
  items: () => model.waits.map((w) => ({
    key: w.id, id: w.id, who: w.who, since: w.since, sub: `${w.floor} ${w.name} · ${w.q}`, urgent: w.urgent, risk: w.risk, far: w.far, to: w.to,
  })),
});

function layout({ w, h, side: own, lay, look, rest }) {
  board.dataset.layout = 怎么排({ w, h, side: own, lay });
  歇(rest);
  meeting?.换(look);
  // 版式定下来之后会场那块才是新的大小：镜头重新取景，开着的答题面板跟着挪
  requestAnimationFrame(() => { meeting?.frame(); answer?.place(); });
}
// 外面开着设置：左边那一块淡掉（真数据.css），开着的题收起来（填到一半的字它自己留着），淡完了小人停住不画；回来先画好一帧再淡进来
function 歇(要) {
  if (要 === 歇着) return;
  歇着 = 要;
  clearTimeout(停下来);
  if (!要) return meeting?.停住(false);
  if (answer?.current) { answer.close(); waits.opened(null); }
  停下来 = setTimeout(() => meeting?.停住(true), 280);
}
board.querySelector('.open-side').onclick = () => board.classList.toggle('side-open');

// —— 点哪组看哪组 ——
// 嵌在「我的办公室」里时，三件事告诉外面那一页（别处打开就没人听）：要看哪组了，右边翻着别的就翻回来；答掉一件了，标签上的件数跟着减；
// 答题面板开着没有，开着时底下的话筒让开，不压着「提交给 AI」那一排
const tellOuter = (msg) => { if (window.self !== window.top) window.parent.postMessage(msg, '*'); };
function show(id) { // 换了一组：上一组里写着的「没切成」不留到下回
  if (id !== side.current) for (const 名 of fromRow) jumps.forget(名);
  side.show(id);
}
function open(id) {
  meeting.setSpeaker(id);
  show(id);
  board.classList.add('side-open');
  tellOuter({ 早会: '看组' });
}
function close() {
  meeting.setSpeaker(null);
  show(null);
}
// 点侧栏里的一组：极简时没有人走上台，左边空着，在等你的就直接把那件打开。只是看看这一组，不翻到终端去
function pick(id) {
  if (!id) return close();
  const w = meeting.画法 !== '会场' && model.waits.find((x) => x.group === id && !x.far);
  if (w) look(w.id); else open(id);
}
// 点一个小人：照旧请他那组上台，再去找他（找他.js）。点名字牌的只看这一组
function pickPerson(id, 名) {
  const 到 = 找他(model.byId(id), 名);
  open(id);
  if (到.看) look(到.看); else if (到.去) go(到.去);
}
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || answer?.current || !shell.ownEsc) return; // 答题面板开着：Esc 归它；外面右边翻着别的页：先归外面
  if (meeting.speaker) { e.preventDefault(); close(); } else board.classList.remove('side-open');
});

// —— 「查看」：面板摆在会场那块里、那一叠的下面；没有那一叠（极简）就让开窗口顶上 28 高、拖窗口的那条 ——
function bounds() {
  const r = people.getBoundingClientRect(), w = waits.el.getBoundingClientRect();
  const 有叠 = board.dataset.draw === '会场' && w.height;
  return { left: r.left, right: r.right, top: (有叠 ? w.bottom : r.top + 28) + 8, bottom: r.bottom - 12 };
}
answer = await import('../../../办公楼/office/answer.js')
  .then(({ setupAnswer }) => setupAnswer({ bounds, onSent, onClose: () => waits.opened(null), onShow: (开) => tellOuter({ 早会: '答题', 开 }) }))
  .catch(() => null);
function look(no) {
  const w = model.waits.find((x) => x.id === no);
  if (!w) return;
  if (歇着) tellOuter({ 早会: '看组' }); // 开着设置时点通知进来：请外面关上设置，题才看得见
  waits.front(no);
  if (meeting.speaker !== w.group) open(w.group);
  if (w.far) { if (w.to) go(w.to); return; } // 停在终端里等你点头：这里答不了，翻到他那一格去
  answer?.open(no, { 项目: w.name, 楼: w.楼, 窗口: w.who });
  waits.opened(no);
}
// 交了一件：先从画面上拿掉（快照要几秒才跟上）。用户还停在这件上，才接着开下一件、没有了就关掉；
// 带大图时要交几秒，这期间可能已经点开别的或关了面板——眼前的不能动
function onSent(no) {
  const w = model.waits.find((x) => x.id === no);
  if (w) { apply(model.sent(w.key)); tellOuter({ 早会: '答掉', 件: w.key }); }
  if (answer.current !== no) return;
  const next = waits.order.find((k) => !model.waits.find((x) => x.id === k)?.far); // 要去终端里点头的，不替你翻过去
  if (next) return look(next);
  answer.close();
  waits.opened(null);
}

// —— 快照变了：只动变了的地方 ——
function apply({ roster, raised, cheered }) {
  if (roster) meeting.syncRoster(); else meeting.syncAll();
  if (side.current && !model.byId(side.current)) show(null); // 正看着的那组不在了
  for (const id of raised) if (meeting.speaker !== id) meeting.raise(id); // 冒出新的要你定的事：组长跳一下
  for (const id of cheered) meeting.cheer(id); // 刚做完一项：一组人都跳一下
  waits.sync(model.groups);
  side.render();
  status();
}
function status() {
  const link = model.link;
  board.dataset.link = link;
  banner.hidden = link === 'ok';
  banner.querySelector('span').textContent = BANNER[link] ?? '';
  empty.hidden = !(link === 'ok' && !model.groups.length);
}

// —— 从系统通知点进来：最外层网页的 #查看=<事号>（网页已经开着时只改 #） ——
const outer = (() => { try { return window.top.location.href && window.top; } catch { return window; } })();
let wanted = null, deadline = 0;
function readHash() {
  const m = /^#查看=(.+)$/.exec(decodeURIComponent(outer.location.hash));
  if (!m) return;
  [wanted, deadline] = [m[1], 0];
  outer.history.replaceState(null, '', outer.location.pathname + outer.location.search);
  openWanted();
}
function openWanted() {
  if (!wanted || model.link !== 'ok') return; // 快照还没到、连不上：先记着
  if (model.waits.some((w) => w.id === wanted)) { look(wanted); wanted = null; return; }
  deadline ||= Date.now() + 5000; // 刚叫过你的事，快照可能晚几秒；等一会儿还没有就是已经没了
  if (Date.now() > deadline) wanted = null;
}
outer.addEventListener('hashchange', readHash);
addEventListener('pagehide', () => outer.removeEventListener('hashchange', readHash));

status();
side.render();
meeting.换(shell.look); // 上面几样还在装的时候就拨过开关了
readHash();
subscribe((快照) => { apply(model.load(快照)); openWanted(); });
setInterval(() => { waits.sync(model.groups); side.render(); openWanted(); }, 5000); // 「几分钟前」和时钟随时间走

// 测试脚本用
window.__m = { model, get meeting() { return meeting.现; }, 画板: meeting, side, open, close, waits, answer, look };
