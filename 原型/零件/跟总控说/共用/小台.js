// 一小块台子，上面只站总控一个：会眨眼、眼睛跟着鼠标、忙起来会动。小台(host, 总, { 边, 脚下 }) → { 小人 }
// 边：四周留几成空。脚下：脚前面的地留多远，影子落在上面；画布比小人高的那几个像素就是给它的，留少了影子会被切平
import { setupStage } from '../../进度/M/stage.js';
import { 总控样, 盯着完的 } from './话.js';

export const 照态 = { 连着: 'idle', 闲: 'done', 忙: 'working', 等准: 'waiting', 没开: 'idle', 正在开: 'idle', 断了: 'idle' };
export function 小台(host, 总, { 边 = 0.08, 脚下 = 0.3 } = {}) {
  const 台 = setupStage(host, { fov: 24, eye: [0, 1.7, 9], look: [0, 0.5, 0] }), 小人 = 台.make({ look: 总控样, lead: true });
  const V = (...a) => new 台.THREE.Vector3(...a);
  小人.placeAt(0, 0, 0);
  台.frame([V(-0.72, 0, 0.3), V(0.72, 0, 0.3), V(0, 0, 脚下), V(0, 1.42, 0)], { margin: 边 });
  const 新完的 = 盯着完的();
  let 上回 = null;
  总.变((现) => {
    const { 态 } = 现, 又完了 = 新完的(现);
    if (照态[态] !== 照态[上回]) 小人.setStatus(照态[态], { quiet: 上回 === null || 上回 === '连着' });
    if (又完了 || (上回 === '正在开' && 态 === '闲')) 小人.react(); // 又答完一件，或者刚来
    上回 = 态;
  });
  return { 小人 };
}
