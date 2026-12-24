// 左边画什么：标准是一屋子小人（进度/N/会场.js）；极简不放小人，铺上长河（零件/极简/长河铺开）。两种对外一个样，写在 会场.js 开头。
// 这里管装哪种、当场换：新的先在底下搭好、画出来了，才一出一进，左边一刻也不空着。用到才装：极简时 3D 那一套不转，省电。
// await 画板(host, model, { 画法, 给, 换了 }) → 那几样照原样转给现在这种，另外：
//   换(画法)    当场换；还没换过去又换了一次，只认最后那次。搭小人要小半秒，真换过去的那一刻才叫 换了(画法)：外面要跟着换的等到这时，
//               早换了会压在旧的上面。头一回摆出来也叫
//   画法、现    最后要的是哪种、正摆着的那一种自己（现 只给测试用）
//   停住(要)    左边让出去了（开着设置）：小人停住不画，回来先画好一帧。长河不是 3D，没有这一项
const 几种 = {
  会场: () => import('../N/会场.js').then((m) => m.createMeeting),
  长河: () => import('../../极简/长河铺开/铺开.js').then((m) => m.铺开),
};
const 从哪来 = { 会场: 'none', 长河: 'translateX(24px)' }; // 长河从右边进来、往右边退：它就是右边那张「动态」，搬到左边来了
const 淡 = 280, 最多等 = 2000; // 毫秒；看板没接上时长河画不出来，等到头就换，它自己会说在等什么
const 转给 = ['setSpeaker', 'eager', 'frame', 'syncRoster', 'syncAll', 'raise', 'cheer'];
const 歇 = (毫秒) => new Promise((好) => setTimeout(好, 毫秒));
const 画一帧 = () => Promise.race([new Promise((好) => requestAnimationFrame(() => setTimeout(好))), 歇(100)]); // 窗口藏着时不画，别死等

// 给：{ onPick(组 id), onLook(事号) } 几种都给；{ 会场: { … } } 只给那一种
export async function 画板(host, model, { 画法, 给, 换了 }) {
  let 现 = null, 要的 = null, 搭着 = null, 停 = false; // 现：正摆着的 { 名, 层, 件 }；搭着：在底下搭、还没露出来的那个件
  async function 搭(名) {
    const 造 = await 几种[名]();
    if (现) await 画一帧(); // 搭小人要卡一下：先让点下去的那个开关动起来
    if (名 !== 要的) return null;
    const 层 = document.createElement('div');
    层.className = 'look-layer';
    if (现) { 层.style.opacity = 0; 层.inert = true; }
    host.append(层);
    const 件 = 造(层, model, { ...给, ...给[名], drop: !!现 }); // 换回小人时，他们一个个从自己座位的门里冒出来
    件.停住?.(停);
    if (现) {
      搭着 = 件;
      跟上(件);
      await Promise.race([件.好了 ?? 画一帧().then(画一帧), 歇(最多等)]);
    }
    return { 名, 层, 件 };
  }
  const 跟上 = (件) => { const 谁 = 现.件.speaker; if (谁 && 件.speaker !== 谁) 件.setSpeaker(谁); }; // 正看着哪组，换过来还看哪组
  const 收 = ({ 件, 层 }) => { 件.dispose(); 层.remove(); };
  async function 换(要) {
    if (要 === 要的 || !几种[要]) return;
    要的 = 要;
    if (现?.名 === 要) return; // 还没换过去就又拨回来了：左边本来就是它
    const 新 = await 搭(要), 旧 = 现;
    if (!新) return;
    if (搭着 === 新.件) 搭着 = null;
    if (要 !== 要的 || 旧?.名 === 要) { 收(新); return; }
    if (旧) 跟上(新.件);
    现 = 新;
    换了(要);
    if (旧) 一出一进(旧, 新);
  }
  async function 一出一进(旧, 新) {
    旧.层.inert = true; 新.层.inert = false;
    新.层.style.opacity = '';
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const 走 = (层, 样, 还有) => 层.animate(样, { duration: 淡, easing: 'ease-out', ...还有 });
      走(新.层, [{ opacity: 0, transform: 从哪来[新.名] }, { opacity: 1, transform: 'none' }]);
      await 走(旧.层, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 从哪来[旧.名] }], { fill: 'forwards' }).finished.catch(() => {});
    }
    收(旧);
  }
  await 换(画法);
  return {
    换, get 画法() { return 要的; }, get 现() { return 现.件; }, get speaker() { return 现.件.speaker; },
    停住(要) { 停 = 要; 现.件.停住?.(要); 搭着?.停住?.(要); },
    ...Object.fromEntries(转给.map((x) => [x, (...参) => { 搭着?.[x]?.(...参); return 现.件[x]?.(...参); }])), // 搭着的也要告诉它，不然露出来时是旧的
  };
}
