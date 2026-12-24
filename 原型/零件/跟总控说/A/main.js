// A · 坐进早会：总控坐在圈子朝你的那个开口上，就在你手边。说话框在它脚下，回话从它头上冒出来；它提到哪组，那组就蹦一下。
// 点它、点气泡，侧栏换成跟它的对话——和「点哪组看哪组」是同一套。会场和侧栏直接用早会（进度 M）的。
import { mountShell } from '../../进度/M/shell.js';
import { createModel } from '../../进度/M/model.js';
import { createMeeting } from '../../进度/半圆/会议.js';
import { createSide } from '../../进度/M/侧栏.js';
import { refresh } from '../../进度/M/侧栏数据.js';
import { createWaits } from '../../进度/M/在等你.js';
import { createWorkLog } from '../../进度/M/工时.js';
import { esc } from '../../共用/写法.js';
import { 假总控 } from '../共用/假总控.js';
import { 认名, 对话, 步们, 总控样, 态话, 脸 } from '../共用/话.js';
import { 照态 } from '../共用/小台.js';
import { 说话框, 问问看 } from '../共用/说话框.js';
import { 由谁当 } from '../共用/由谁当.js';
import { 示例开关 } from '../共用/示例开关.js';

const 总 = 假总控(), model = createModel();
const { board } = mountShell({ title: 'A · 坐进早会', model, demo: false, onSize: ({ w, h }) => {
  board.dataset.layout = w / h >= 1.25 ? 'lr' : 'tb';
  requestAnimationFrame(() => { meeting.frame(); 气泡.style.setProperty('--bubble', `${Math.min(336, Math.round(选('#people').clientWidth * 0.42))}px`); });
} });
board.innerHTML = `<div id="people"><div class="boss"><button class="bubble" aria-label="看整段对话"></button></div><div class="mouth"></div></div>
  <aside id="content" class="side"></aside>
  <section class="talk" aria-label="跟总控说" hidden>
    <header>${脸(总控样, 40)}<h2>总控</h2><div class="role"></div><button class="back">在岗</button></header>
    <ol class="turns"></ol></section>`;
const 选 = (s) => board.querySelector(s), 气泡 = 选('.bubble'), 段 = 选('.talk .turns');

// —— 会场：多坐一个总控 ——
const meeting = createMeeting(选('#people'), model, { onPick: (id) => (id === '总控' ? 开(true) : 看组(id)), headroom: 0, roof: null, spread: false });
const { stage } = meeting, 小人 = stage.make({ look: 总控样, lead: true });
小人.size = 0.72; 小人.groupId = '总控';
const 前排 = () => Math.max(...meeting.seats.map((s) => s.pos.z));
const 牌们 = () => stage.scene.children.filter((x) => x.isSprite); // 地上写分类名的圆牌
const 坐下 = () => 小人.placeAt(meeting.layout.stage.x, 前排(), 0);

// —— 侧栏：在岗、某一组、跟总控的对话，三样换着放 ——
const views = refresh([], model.groups), log = createWorkLog(); log.sync(views);
const side = createSide(选('#content'), views, { onSelect: (id) => 看组(id), onLook: (id) => 看组(id), onHover: (id) => meeting.eager(id), log });
function 看组(id) { 开(false); meeting.setSpeaker(id || null); side.show(id || null); }
function 开(要) {
  选('.talk').hidden = !要; 选('#content').inert = 要;
  if (要) { meeting.setSpeaker(null); side.show(null); 段.scrollTop = 段.scrollHeight; }
}
选('.back').onclick = () => 开(false);
气泡.onclick = () => 开(选('.talk').hidden);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (选('.talk').hidden) 看组(null); else 开(false); } });

// —— 说和答 ——
const 认 = 认名(model.groups), 框 = 说话框(选('.mouth'), 总);
由谁当(选('.role'), 总); 示例开关(总);
const 气泡话 = ({ 态, 等什么, 件们 }) => {
  if (态 === '没开') return null;
  if (态 === '等准') return `<p class="heed">${esc(等什么)}</p>`;
  const 做 = 件们.find((x) => x.态 === '在做'), 排 = 件们.filter((x) => x.态 === '排着').length;
  if (做) return `<ol class="steps">${步们(做) || '<li data-now>在想</li>'}</ol>${排 ? `<small>后面还排着 ${排} 句</small>` : ''}`;
  const 上 = 件们.filter((x) => x.态 === '做完').at(-1);
  return 上 ? `<small>${esc(上.说)}</small><p>${认(上.答)}</p>` : `<p>有事就跟我说。</p><small>比如「${问问看[0]}」</small>`;
};
let 上回 = null, 蹦过 = 0;
总.变((现) => {
  if (小人.status !== 照态[现.态]) 小人.setStatus(照态[现.态], { quiet: 上回 === null });
  const 话 = 气泡话(现);
  气泡.hidden = !话;
  if (话 && 话 !== 上回) { 气泡.innerHTML = 话; 气泡.getAnimations().forEach((a) => { a.cancel(); a.play(); }); }
  上回 = 话 ?? '';
  段.innerHTML = 对话(现.件们, 认) || `<li class="none">还没说过话。${态话[现.态] === '在听' ? '问它一句试试。' : ''}</li>`;
  段.scrollTop = 段.scrollHeight;
  const 完 = 现.件们.filter((x) => x.态 === '做完');
  if (蹦过 && 完.length > 蹦过) 完.at(-1).提.forEach((id, i) => setTimeout(() => meeting.cheer(id), 300 + i * 260)); // 说到谁，谁就应一声
  蹦过 = 完.length;
});

// —— 气泡跟着它走；碰到地上的圆牌，圆牌先隐去，不半遮半露 ——
const 点 = new stage.THREE.Vector3(), 头高 = 1.12;
stage.onFrame((dt) => {
  坐下();
  点.set(小人.root.position.x, 头高 * 小人.root.scale.y, 小人.root.position.z).project(stage.camera);
  const { clientWidth: 宽, clientHeight: 高 } = 选('#people');
  选('.boss').style.transform = `translate(${Math.round(((点.x + 1) / 2) * 宽)}px, ${Math.round(((1 - 点.y) / 2) * 高)}px)`;
  const 会 = 选('#people').getBoundingClientRect(), 泡 = 气泡.hidden ? null : 气泡.getBoundingClientRect();
  for (const 牌 of 牌们()) {
    点.copy(牌.position).project(stage.camera);
    const x = 会.left + ((点.x + 1) / 2) * 宽, y = 会.top + ((1 - 点.y) / 2) * 高, 半 = 48;
    const 碰 = 泡 && x + 半 > 泡.left && x - 半 < 泡.right && y + 半 > 泡.top && y - 半 < 泡.bottom;
    牌.material.opacity += ((碰 ? 0 : 1) - 牌.material.opacity) * Math.min(1, dt * 10);
  }
});
side.show(null);
createWaits(board, { onOpen: 看组, onNext: 看组 }).sync(model.groups); // 顶上「在等你」那一叠也照早会放着，看压不压
meeting.frame();
window.__总 = { 总, 框, meeting, 开 };
