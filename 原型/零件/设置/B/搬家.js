// 抓起一个小人换一扇窗：搬到那一层、归到那一类；那一层住着别家，两家就对调；松在那条缝里就新开一类。松在楼外面、按 Esc 都回原处。
// 搬家(场, 牌) → { 拖着, 再看() }   场：一栋楼.js 里大家共用的那一包；牌：招牌.js（新开的那一类当场等着起名字）
import { esc } from '../../共用/写法.js';
import { 造 } from '../../共用/造.js';
import { 能拖 } from '../共用/拖.js';
import { 起个名 } from '../共用/改名框.js';
import { 两头空, 在楼, 没分类 } from '../共用/楼类.js';
import { 指哪, 板 } from './格.js';

export function 搬家(场, 牌) {
  const { 本, 左, 院, 楼, 几个, 试, 放好, 缝里, 亮楼, 楼里, 卡 } = 场, 圈 = 左.querySelector('.spot');
  let 手 = null, 上层 = null, 让着 = null; // 手：{ 名, 挂 } 拎着谁、他脚下挂的那块牌子
  const 谁 = (名) => 本.局.楼们.find((x) => x.名 === 名);
  function 让字(格) { // 拎着的人飘在哪间上头，那间的字先收起来，不和他叠在一起
    const 名 = 格?.楼 && 本.局.楼们.find((y) => y.楼 === 格.楼 && (y.类 || 没分类) === 格.类)?.名;
    if (名 === 让着) return;
    几个.get(`字${让着}`)?.removeAttribute('data-under'); 几个.get(`字${名}`)?.setAttribute('data-under', '');
    让着 = 名;
  }
  function 圈住(格) {
    圈.toggleAttribute('data-on', !!格);
    if (!格) return;
    const { 列, 行, 顶, 堂 } = 场.法, 半 = 板 / 2;
    if (格.加) return void 放好(圈, 缝里(场.法), [顶 + 半, 堂[1] - 半]);
    const [a, b] = 列.get(格.类), [c, d] = 行.get(格.楼);
    放好(圈, [a + 半, b - 半], [c + 半, d - 半]);
  }
  function 收手(名) {
    几个.get(`字${名}`)?.removeAttribute('data-away');
    楼.指(null); 楼.放下(名); 圈住(null); 让字(null); 亮楼(null);
    手 = null; 上层 = null;
  }

  const 拖 = 能拖(院, {
    选: '.room', 滚: 院,
    拿(el, 点) {
      const x = 谁(el.dataset.name);
      if (!x) return null;
      卡.关();
      手 = { 名: x.名, 挂: 造(`<div class="hang"><b>${x.楼}F</b><span>${esc(x.名)}</span><small></small></div>`) };
      document.body.append(手.挂);
      const 宽 = 手.挂.offsetWidth;
      几个.get(`字${x.名}`).setAttribute('data-away', '');
      return { 影: 手.挂, 框: { left: 点.x - 宽 / 2, top: 点.y + 34, width: 宽, height: 36 } };
    },
    移(点) {
      const x = 谁(手.名);
      if (!x) return 拖.算了(); // 拖着的时候，这个项目在别处被收掉了
      const [px, py] = 楼里(点), 格 = 指哪(场.法, px, py), 他 = 格?.楼 && 在楼(本.局, 格.楼), 层 = 格?.楼 ?? x.楼;
      楼.拎(x.名, px, py); 楼.指(格); 圈住(格); 让字(格); 亮楼(层, 格?.类); 楼.电梯(层);
      手.挂.firstElementChild.textContent = `${层}F`;
      手.挂.lastElementChild.textContent = 格?.加 ? '新开一类' : 他 && 他 !== x ? `和${两头空(他.名)}对调` : 格?.类 ?? '';
      手.挂.style.width = 'max-content';
      if (他 && 他 !== x && 上层 !== 层) 楼.蹦(他.名);
      上层 = 层;
    },
    async 放(点) {
      const { 名 } = 手, 格 = 指哪(场.法, ...楼里(点)), 新 = 格?.加 && 起个名(本.局);
      const 成 = !!格 && await (新 ? 试(['加类', 新], ['归类', 名, 新]) : 试(['换楼', 名, 格.楼], ['归类', 名, 格.类]));
      收手(名);
      if (新 && 成) 牌.改名(新);
      const r = 几个.get(`字${名}`)?.getBoundingClientRect();
      return r && { left: r.left - 40, top: r.top + r.height / 2 - 18 };
    },
    完() { if (手) 收手(手.名); },
  });
  return { get 拖着() { return 拖.拖着; }, 再看: 拖.再看 };
}
