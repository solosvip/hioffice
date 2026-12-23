// 单独打开看：看板服务发的网页走真数据，别处打开用示例，底下能换 3 组、6 组、10 组。网址带 ?几=10 直接看哪种，带 ?bare 不放底下那几颗按钮（?bare=84 底下空 84，当有话筒）
import { live, subscribe } from '../../../办公楼/office/feed.js';
import { createLiveModel } from '../../进度/M/真数据.js';
import { 清单 } from './清单.js';
import { 示例 } from './示例.js';

const 问 = new URLSearchParams(location.search), model = createLiveModel();
if (!live) model.load(示例(Number(问.get('几')) || 6));
const 左 = document.getElementById('left'), 底下空 = live ? 0 : 问.has('bare') ? Number(问.get('bare')) : 76;
if (底下空) 左.style.setProperty('--foot', `${底下空 - 8}px`); // 整页里是 shell.js 记的
const 单 = 清单(左, model, {
  onPick: (id) => 单.setSpeaker(id === 单.speaker ? null : id),
  onLook: (号) => console.log('查看', 号),
});
const 收 = (快照) => {
  const { raised, cheered } = model.load(快照);
  单.syncRoster();
  raised.forEach(单.raise); cheered.forEach(单.cheer);
};
if (live) subscribe(收);
else if (!问.has('bare')) {
  const 换 = document.createElement('nav');
  换.className = 'how';
  换.innerHTML = [3, 6, 10].map((n) => `<button data-n="${n}" aria-pressed="${n === (Number(问.get('几')) || 6)}">${n} 组</button>`).join('');
  换.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of 换.children) x.setAttribute('aria-pressed', String(x === b));
    收(示例(Number(b.dataset.n)));
  });
  document.body.append(换);
}
setInterval(() => 单.syncAll(), 30000); // 「几分钟前」随时间走
window.__清单 = { 单, model, 收, 示例 }; // 测试用
