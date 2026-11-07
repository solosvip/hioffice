// 拍板：两块拼成——选人区（3D 小人排队，点谁谁上舞台）和内容区（舞台上那件事：卡片或查看页）。
// 这里只管把两块接起来、按格子的形状摆放；两块各自只认自己分到的那一格。
//   排布：lr 人左内容右、rl 内容左人右、tb 内容上人下、bt 人上内容下、over 人铺满内容浮在右边；auto 按格子宽窄自动选
import { DecisionQueue } from './queue.js';
import { sample, INCOMING } from './data.js';
import { createPeople } from './选人区.js';
import { createContent } from './内容区.js';
import { polish } from './打磨.js';

const q = new DecisionQueue(sample());
const room = document.getElementById('room');
const board = document.getElementById('board');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false, incoming = [...INCOMING];

const people = createPeople(document.getElementById('people'), q, { onPick: pick });
const content = createContent(document.getElementById('content'), board, { onChoose: choose });
const show = (opts) => content.show(q.current, { left: q.size - 1, ...opts });

// —— 格子和排布 ——
const view = { layout: 'auto', shape: 'full' };
// 格子形状：演示「这一块放进办公室不同的格子里」长什么样；full 就是铺满窗口
const SHAPES = { full: null, wide: 16 / 9, square: 1, tall: 9 / 16, small: 'small' };
function sizeBoard() {
  const W = room.clientWidth, H = room.clientHeight, s = SHAPES[view.shape];
  let w = W, h = H;
  if (s === 'small') { w = Math.min(W, 720); h = Math.min(H, 440); }
  else if (s) { w = Math.min(W, H * s); h = w / s; }
  board.style.width = `${w}px`; board.style.height = `${h}px`;
  board.classList.toggle('boxed', !!s);
  const lay = view.layout === 'auto' ? (w / h >= 1.25 ? 'lr' : 'tb') : view.layout;
  if (board.dataset.layout !== lay) { board.dataset.layout = lay; people.setRoom(lay === 'over' ? 0.56 : 1); }
}
new ResizeObserver(sizeBoard).observe(room);

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2300);
}

// —— 定了：舞台上的人开心地蹦出画面，后面的一个个往前挪 ——
async function choose(i) {
  const d = q.current;
  if (busy || !d || !d.options[i]) return;
  busy = true;
  content.chosen(i);
  toast(`定了：${d.options[i].label}`);
  await wait(220); // 让你看清点中了哪一项
  q.decide(d.id);
  people.leave(d.id, d.options[i].label);
  people.layout();
  show();
  busy = false;
}

// —— 点人：队里的 → 直接上舞台（舞台上的去队首或队尾，规则见 queue.js 的 pick）；舞台上的 → 冲你笑一下 ——
function pick(id) {
  if (busy) return;
  if (q.current?.id === id) return people.react(id);
  const out = q.current.id;
  q.pick(id);
  people.layout({ out });
  show({ keepDetail: true });
}

// —— 新来的：从天上落进队尾 ——
const arriveBtn = document.getElementById('arrive');
async function arrive() {
  const next = incoming.shift();
  arriveBtn.disabled = !incoming.length;
  if (!next) return;
  const wasEmpty = !q.current;
  const it = q.arrive({ ...next, since: Date.now() });
  people.layout();
  if (wasEmpty) show(); else content.setLeft(q.size - 1);
  await people.dropIn(it.id);
  toast(`新来了：${it.who}`);
}
arriveBtn.onclick = arrive;
setTimeout(() => incoming.length === INCOMING.length && arrive(), 25000);

show();
polish({
  layout: (v) => { view.layout = v; sizeBoard(); },
  shape: (v) => { view.shape = v; sizeBoard(); },
  layers: (v) => content.setMode({ layers: +v }),
  open: (v) => content.setMode({ open: v }),
});
sizeBoard();
window.__q = q; window.__figs = people.figs; window.__where = people.where; // 测试脚本用
