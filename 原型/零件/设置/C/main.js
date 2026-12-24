// 设置 C · 直接在会场里挪：在哪儿看见的就在哪儿改。左边还是那块真会场，抓起小人放到另一片就换了分类；右边翻出一块楼层牌，拖一行换楼。
// 会场那一半在 挪人.js（跑在左边那个框里），这里管右边、记账、把两边对上。
import { 办公室 } from '../共用/办公室.js';
import { 小卡 } from '../共用/小卡.js';
import { 快照 } from '../共用/样例.js';
import { 楼层牌 } from './楼层牌.js';

const { 本, 叶, 左, 会, 发, 冒, 开着, 听开关 } = 办公室({ 快照, 占右边: true, 挪: true });
左.innerHTML = '<p class="hint">抓起小人，放到哪一片就归哪一类；圆牌点一下能改名</p>';

let 从 = '右', 座们 = {}; // 小卡是从哪边点出来的，就跟着哪边的牌子站
const 卡 = 小卡(本, {
  锚: (名) => (从 === '左' ? 座们[名] : 牌.框(名)),
  最右: () => (从 === '左' ? 叶.getBoundingClientRect().left : innerWidth), // 点会场里的人，卡就待在会场这边，不压到玻璃上
});
const 牌 = 楼层牌(叶, 本, { 点(名, el) { 从 = '右'; 卡.开(名, el); }, 指: (名) => 发({ 蹦: 名 }) });

const 告诉 = () => 发({ 整理: 开着(), 局: 本.局 });
本.听(告诉);
听开关((开) => { 告诉(); 左.toggleAttribute('data-out', !开); if (!开) 卡.关(); });
addEventListener('message', ({ source, data }) => {
  if (source !== 会.contentWindow) return;
  const 事 = data?.会场;
  if (事 === '能挪了') 告诉();
  else if (事 === '做') try { 本.做(...data.步); } catch (e) { 冒(e.message); }
  else if (事 === '座') { 座们 = data.座们; if (从 === '左') 卡.摆(); }
  else if (事 === '点') {
    从 = '左';
    卡.开(data.名, data.键 ? { isConnected: true, focus() { 会.focus(); 发({ 回到: data.名 }); } } : 会); // 键盘开的，关了还停在他那儿
  }
  else if (事 === '指着') 牌.亮(data.名, data.去);
});
