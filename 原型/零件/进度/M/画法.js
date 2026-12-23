// 会场那块画什么：标准是一屋子小人（会议.js）；极简不放小人，换成图和字（零件/极简/）。几种对外一个样，写在 会议.js 开头。
// 这里管装哪种、当场换：新的淡进来，旧的淡出去再收摊。用到才装：极简时 3D 那一套不转，省电。
// await 画板(host, model, { 画法, 给 }) → 那几样照原样转给现在这种，另外：
//   换(画法)    当场换；还在装时又换了一次，只认最后那次。真换过去的那一刻回 true（正在淡），外面要跟着换的等到这时
//   画法、现    现在是哪种、那一种自己（现 只给测试用）
const 几种 = {
  会场: () => import('./会议.js').then((m) => m.createMeeting),
  清单: () => import('../../极简/项目清单/清单.js').then((m) => m.清单),
  长河: () => import('../../极简/长河铺开/铺开.js').then((m) => m.铺开),
};
const 淡 = 280; // 毫秒
const 转给 = ['setSpeaker', 'eager', 'frame', 'syncRoster', 'syncAll', 'raise', 'cheer'];

// 给：{ onPick(组 id), onLook(事号) } 几种都给；{ 会场: { … } } 只给那一种
export async function 画板(host, model, { 画法, 给 }) {
  let 现 = null, 层 = null, 名 = '', 次 = 0;
  async function 换(要) {
    if (要 === 名 || !几种[要]) return;
    const 这次 = ++次;
    名 = 要;
    const 造 = await 几种[要]();
    if (这次 !== 次) return;
    const 旧 = 现, 旧层 = 层;
    层 = document.createElement('div');
    层.className = 'look-layer';
    host.append(层);
    现 = 造(层, model, { ...给, ...给[要], drop: !!旧 }); // 换回小人时，他们从天上一个个落回座位
    if (旧) 收(旧, 旧层);
    return true;
  }
  async function 收(旧, 旧层) {
    if (旧.speaker) 现.setSpeaker(旧.speaker);
    旧层.inert = true;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      层.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 淡, easing: 'ease-out' });
      await 旧层.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 淡, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    }
    旧.dispose();
    旧层.remove();
  }
  await 换(画法);
  return {
    换, get 画法() { return 名; }, get 现() { return 现; }, get speaker() { return 现.speaker; },
    ...Object.fromEntries(转给.map((x) => [x, (...参) => 现[x]?.(...参)])),
  };
}
