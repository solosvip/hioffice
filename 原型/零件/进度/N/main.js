// N · 一类一块往下摞：会场是 会场.js（应用里用的就是它，由 M/画法.js 装），这一页喂它一份编的快照（样例.js），单独看它、试它。
// 右边侧栏、顶上「在等你」一叠是 M 的真数据那一套。右上角「调一调」里换：几类在岗、有几件事在等你。
import { 怎么排 } from '../M/版式.js';
import { mountShell } from '../M/shell.js';
import { createLiveModel } from '../M/真数据.js';
import { createLiveSide } from '../M/真数据侧栏.js';
import { createWaits } from '../M/在等你.js';
import { 指着说 } from '../M/找他.js';
import { mountPolish } from '../../调一调.js';
import { 假总控 } from '../../跟总控说/共用/假总控.js';
import { 话筒 } from '../../跟总控说/B/话筒.js';
import { createMeeting } from './会场.js';
import { 快照, 类名们 } from './样例.js';

const model = createLiveModel(), qs = new URLSearchParams(location.search);
let 几类 = Number(qs.get('类') ?? 3), 等你 = Number(qs.get('等') ?? 0); // 网址带 ?类=4、?等=2 直接看那一种；?站好 不走出场
model.load(快照(几类, 等你));

let meeting = null;
const 左右排 = () => board.dataset.layout === 'lr'; // 窗口窄了，侧栏到会场底下去，话筒就不站在会场里了（这一页先收起来）
const shell = mountShell({ title: '进度 N', model, onSize: layout, demo: false }), { board } = shell;
board.innerHTML = '<div id="people"></div><aside id="content" class="side" aria-live="polite"></aside><button class="open-side">概况</button>';
board.dataset.draw = '会场';
const people = board.querySelector('#people'), jumps = { going: () => false, failed: () => '' };
const waits = createWaits(board, {
  onOpen: (no) => look(no), onNext: (no) => { waits.front(no); look(no); }, going: () => false,
  items: () => model.waits.map(({ id, who, since, floor, name, q, urgent, risk, far, to }) => (
    { key: id, id, who, since, sub: `${floor} ${name} · ${q}`, urgent, risk, far, to })),
});
waits.sync(model.groups);
meeting = createMeeting(people, model, {
  onPick: (id) => open(id), say: (id, 名) => 指着说(model.byId(id), 名, () => false),
  顶: 100, foot: () => (左右排() ? 76 : 0), drop: !qs.has('站好'), // 和应用里让开的一样多（M/真数据页.js、M/shell.js）
});
const side = createLiveSide(board.querySelector('#content'), model, {
  onSelect: (id) => (id ? open(id) : close()), onLook: (no) => look(no), onHover: (id) => meeting.eager(id), onGo() {}, jumps,
});
side.render();

function layout({ w, h, side: own, lay }) {
  board.dataset.layout = 怎么排({ w, h, side: own, lay });
  document.body.classList.toggle('narrow', !左右排());
  meeting?.frame();
  // 话筒站在会场底下正中（和应用里一样）
  requestAnimationFrame(() => {
    const r = people.getBoundingClientRect();
    document.documentElement.style.setProperty('--mic-x', `${r.left + r.width / 2}px`);
  });
}
board.querySelector('.open-side').onclick = () => board.classList.toggle('side-open');
function open(id) { meeting.setSpeaker(id); side.show(id); board.classList.add('side-open'); }
function close() { meeting.setSpeaker(null); side.show(null); }
function look(no) { const w = model.waits.find((x) => x.id === no); if (w) { open(w.group); shell.toast('这一页不接回答：只看他怎么上台'); } }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && meeting.speaker) { e.preventDefault(); close(); } });

function 换快照() {
  const { roster } = model.load(快照(几类, 等你));
  waits.sync(model.groups);
  if (side.current && !model.byId(side.current)) side.show(null);
  if (roster) meeting.syncRoster(); else meeting.syncAll();
  side.render();
}
话筒(假总控());
mountPolish('进度N', [{
  key: '几类', title: '现在有几类在岗', note: '看一类一类怎么往下摞', value: String(几类),
  choices: 类名们.map((_, i) => ({ v: String(i + 1), label: `${i + 1} 类` })), apply(v) { 几类 = Number(v); 换快照(); },
}, {
  key: '等你', title: '有几件事在等你', note: '看顶上那一叠出来时压不压着人', value: String(等你),
  choices: ['0', '2'].map((v) => ({ v, label: `${v} 件` })), apply(v) { 等你 = Number(v); 换快照(); },
}]);
window.__n = { model, meeting, side, open, close, waits };
