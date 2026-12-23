// 一小块台子，上面只站总控一个：会眨眼、眼睛跟着鼠标、忙起来会动。小台(host, 总, { 边, 脚下 }) → { 小人 }
// 边：四周留几成空。脚下：脚前面的地留多远，影子落在上面；画布比小人高的那几个像素就是给它的，留少了影子会被切平
import { setupStage } from '../../进度/M/stage.js';
import { 总控样 } from './话.js';

export const 照态 = { 闲: 'done', 忙: 'working', 等准: 'waiting', 没开: 'idle' };
export function 小台(host, 总, { 边 = 0.08, 脚下 = 0.3 } = {}) {
  const 台 = setupStage(host, { fov: 24, eye: [0, 1.7, 9], look: [0, 0.5, 0] }), 小人 = 台.make({ look: 总控样, lead: true });
  const V = (...a) => new 台.THREE.Vector3(...a);
  小人.placeAt(0, 0, 0);
  台.frame([V(-0.72, 0, 0.3), V(0.72, 0, 0.3), V(0, 0, 脚下), V(0, 1.42, 0)], { margin: 边 });
  let 上回 = null, 件数 = null;
  总.变(({ 态, 件们 }) => {
    if (态 !== 上回) 小人.setStatus(照态[态], { quiet: 上回 === null });
    const 完 = 件们.filter((x) => x.态 === '做完').length;
    if (件数 !== null && 完 > 件数) 小人.react();
    上回 = 态; 件数 = 完;
  });
  return { 小人 };
}
