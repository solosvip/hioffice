// 我的办公室：一墙玻璃卡片，在这里处理问题、看进度。「等你拍板」是主角（小人排队，decide.js），其余每块只讲一件事（widgets.js）。
// 数据只在这里改，改完重画受影响的卡片
import { sample, demoFeed } from './data.js';
import { mountDecide } from './decide.js';
import { drawProblems, drawQuota, drawToday, drawRoutines, drawProgress, drawAccepts, drawFeed } from './widgets.js';
import { hm } from './fmt.js';
import { PALETTE } from '../../../办公楼/figure.js';

const FLOOR_PAGE = '../../../办公楼/office.html'; // 现在只有一个示例楼层，哪组都先进这一页
const ARRIVE_EVERY = 25000;                 // 演示：每隔多久又有人来找你拍板
const s = { ...sample(), now: Date.now(), decidedToday: 3, passedToday: 2 };

// 每个来找你的人长什么样（楼层页里有的人用楼层页的样子）
const LOOK = { 'Claude 3': ['sphere', 'ocean'], 'papyrus-10': ['egg', 'grape'], '主控': ['dango', 'coral'], '馆长': ['marshmallow', 'matcha'],
  'Grok 调研': ['pill', 'lemon'], 'xiaolu-79': ['cube', 'teal'], 'codex-3': ['dango', 'peach'] };
const looks = {};
for (const n of [...s.needs, ...s.arrivals]) {
  const [shape, color] = LOOK[n.who] ?? ['dango', 'cloud'];
  looks[n.id] = { shape, color, hex: '#' + PALETTE[color].hex.toString(16).padStart(6, '0') };
}

const card = (k) => document.querySelector(`[data-sec="${k}"]`);
const DRAW = { problems: drawProblems, quota: drawQuota, today: drawToday, routines: drawRoutines, progress: drawProgress, accepts: drawAccepts, feed: drawFeed };
function draw(...keys) { for (const k of keys.length ? keys : Object.keys(DRAW)) DRAW[k](card(k), s); top(); }
function top() {
  const d = new Date(s.now), h = d.getHours();
  const hi = h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  document.getElementById('hello').textContent = `${hi} · ${d.getMonth() + 1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]} ${hm(s.now)}`;
  const working = s.floors.flatMap((f) => f.members).filter((m) => m.status === 'working').length;
  document.getElementById('sub').textContent = `${s.floors.length} 个组 · ${working} 个 AI 在干活`;
}
const feed = (e) => { s.feed.unshift({ at: Date.now(), fresh: true, ...e }); draw('feed'); };
const go = (floor) => { if (floor) location.href = `${FLOOR_PAGE}?from=office&floor=${encodeURIComponent(floor)}`; };

// 等你拍板
const decide = mountDecide(card('decide'), {
  floors: s.floors, needs: s.needs, looks, onGo: go,
  onDecided(n, opt) {
    s.decidedToday++;
    feed({ floor: n.floor, who: '你', me: true, status: 'done', text: `定了「${n.title}」→ ${opt}` });
    draw('today');
  },
});
let next = 0;
setInterval(() => { if (next < s.arrivals.length) decide.arrive(s.arrivals[next++]); }, ARRIVE_EVERY);

// 其余卡片上的按钮：按建议办、验收通过、去某组
const leave = (el) => new Promise((ok) => { if (!el) return ok(); el.classList.add('gone'); setTimeout(ok, 400); });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.closest('[data-sec="decide"]')) return;
  const { act, id, floor } = b.dataset;
  if (act === 'fix') {
    const p = s.problems.find((x) => x.id === id);
    await leave(b.closest('.pb'));
    s.problems = s.problems.filter((x) => x !== p);
    feed({ floor: p.floor, who: '总控', status: 'working', text: `按建议办：${p.fix}` });
    draw('problems');
  } else if (act === 'pass') {
    const a = s.accepts.find((x) => x.id === id);
    await leave(b.closest('.ac'));
    s.accepts = s.accepts.filter((x) => x !== a);
    s.passedToday++; s.week[s.week.length - 1]++;
    feed({ floor: a.floor, who: '你', me: true, status: 'done', text: `验收通过：${a.title}` });
    draw('accepts', 'today');
  } else if (act === 'go') go(floor);
});

// 跟总控说一句
document.getElementById('askBoss').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('askInput'), text = input.value.trim();
  if (!text) return;
  input.value = '';
  feed({ floor: null, who: '你', me: true, status: 'done', text: `对总控说：${text}` });
  setTimeout(() => feed({ floor: null, who: '总控', status: 'working', text: '收到，我来安排，有结果放进「等你验收」' }), 1200);
});

draw();
demoFeed(feed);
setInterval(() => { s.now = Date.now(); draw('problems', 'routines', 'accepts'); top(); }, 30000);
window.__room = { s, decide, draw };
