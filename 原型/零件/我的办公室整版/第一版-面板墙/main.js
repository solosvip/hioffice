// 我的办公室：把示例数据画成一屏，接上沙盘，处理点了什么（拍板、按建议办、验收通过、去某层、跟总控说话）
// 数据只在这里改，改完重画受影响的卡片；卡片怎么画在 cards.js / strip.js，3D 在 sandbox.js
import { sample, demoFeed } from './data.js';
import { drawNeeds, drawProblems, drawAccepts, drawLines } from './cards.js';
import { drawTop, drawRoutines, drawFeed, drawDiary } from './strip.js';
import { createSandbox } from './sandbox.js';

const FLOOR_PAGE = '../../../办公楼/office.html'; // 现在只有一个示例楼层，哪层都先进这一页
const s = { ...sample(), now: Date.now(), doneToday: 12 };
let seq = 0;
for (const k of ['needs', 'problems', 'accepts']) for (const it of s[k]) it.id = `${k}-${++seq}`;
s.diary.seen = s.diary.decided.length;

const card = (sec) => document.querySelector(`[data-sec="${sec}"]`);
const DRAW = { needs: drawNeeds, problems: drawProblems, accepts: drawAccepts, lines: drawLines, routines: drawRoutines, feed: drawFeed, diary: drawDiary };
function draw(...secs) {
  for (const k of secs.length ? secs : Object.keys(DRAW)) DRAW[k](card(k), s);
  drawTop(s);
  sandbox.tags(s);
}

// —— 改数据 ——
const member = (floor, who) => {
  const f = s.floors.find((x) => x.id === floor);
  const i = f?.members.findIndex((m) => m.name === who) ?? -1;
  return i < 0 ? null : { m: f.members[i], i };
};
function setStatus(floor, who, status) {
  const hit = member(floor, who);
  if (!hit) return;
  hit.m.status = status;
  sandbox.setStatus(floor, hit.i, status);
}
function feed(e) { s.feed.unshift({ at: Date.now(), fresh: true, ...e }); }
const take = (list, id) => { const i = s[list].findIndex((x) => x.id === id); return i < 0 ? null : s[list].splice(i, 1)[0]; };
const leave = (id) => new Promise((ok) => {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return ok();
  el.classList.add('gone'); setTimeout(ok, 400); // 不等 animationend：页面在后台或忙时它可能不来，这条就永远不消失
});

const ACT = {
  async decide(b) {
    const n = s.needs.find((x) => x.id === b.dataset.id);
    if (!n) return;
    const opt = n.options[+b.dataset.o];
    await leave(n.id); take('needs', n.id);
    s.diary.decided.push(`${n.title.replace(/[？?]$/, '')}：${opt}`);
    feed({ floor: n.floor, who: '你', me: true, status: 'done', text: `定了「${n.title}」→ ${opt}` });
    setStatus(n.floor, n.who, 'working');
    feed({ floor: n.floor, who: n.who, status: 'working', text: '收到，回去接着干' });
    draw('needs', 'feed', 'diary');
  },
  async fix(b) {
    const p = s.problems.find((x) => x.id === b.dataset.id);
    if (!p) return;
    await leave(p.id); take('problems', p.id);
    feed({ floor: p.floor, who: '总控', status: 'working', text: `按建议办：${p.fix.replace(/^总控建议：/, '')}` });
    setStatus(p.floor, p.who, 'working');
    draw('problems', 'feed');
  },
  async pass(b) {
    const a = s.accepts.find((x) => x.id === b.dataset.id);
    if (!a) return;
    await leave(a.id); take('accepts', a.id);
    s.doneToday++;
    feed({ floor: a.floor, who: '你', me: true, status: 'done', text: `验收通过：${a.title}` });
    setStatus(a.floor, a.who, 'idle');
    draw('accepts', 'feed');
  },
  go(b) { enter(b.dataset.floor); },
};

// 去某层：镜头飞进去，纸色盖上，再跳页（跳页时浏览器再淡一下）
let leaving = false;
async function enter(id) {
  if (leaving || !id) return;
  if (id === 'me') { sandbox.highlight('me'); return; } // 就在这儿
  leaving = true;
  await sandbox.flyInto(id);
  document.getElementById('veil').classList.add('on');
  setTimeout(() => { location.href = `${FLOOR_PAGE}?from=office&floor=${encodeURIComponent(id)}`; }, 320);
}

const sandbox = createSandbox(document.getElementById('stage'), s.floors, {
  onPick: enter,
  // 鼠标放在沙盘某层上：两边卡片里属于这层的行也亮一下
  onHover: (id) => document.querySelectorAll('.room [data-floor]').forEach((el) => el.classList.toggle('row-hl', !!id && el.dataset.floor === id && !el.classList.contains('tagf'))),
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b);
});
document.addEventListener('keydown', (e) => {
  const b = e.target.closest?.('.ln[data-act]');
  if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.go(b); }
});
// 鼠标放在卡片里某行上：沙盘里那层滑出来
let over = null;
document.querySelector('.room').addEventListener('pointerover', (e) => {
  if (e.target.closest('.sand')) return;
  const id = e.target.closest('[data-floor]')?.dataset.floor ?? null;
  if (id !== over) { over = id; sandbox.highlight(id); }
});

// 跟总控说一句
document.getElementById('askBoss').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('askInput'), text = input.value.trim();
  if (!text) return;
  input.value = '';
  feed({ floor: 'me', who: '你', me: true, status: 'done', text: `对总控说：${text}` });
  draw('feed');
  setTimeout(() => { feed({ floor: 'me', who: '总控', status: 'working', text: '收到，我来安排，有结果放进「等你验收」' }); draw('feed'); }, 1200);
});

draw();
demoFeed((e) => { feed(e); draw('feed'); });
setInterval(() => { s.now = Date.now(); draw('needs', 'problems', 'accepts', 'routines'); }, 30000);

// 从楼层页回来：镜头从那层飞出来
const from = new URLSearchParams(location.search).get('from');
if (from) {
  const veil = document.getElementById('veil');
  veil.style.transition = 'none'; veil.classList.add('on');
  requestAnimationFrame(() => { veil.style.transition = ''; veil.classList.remove('on'); });
  sandbox.arriveFrom(from);
}

window.__room = { s, sandbox, enter, draw };
