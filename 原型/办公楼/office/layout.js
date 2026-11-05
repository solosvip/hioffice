// 一层楼的平面图：尺寸和每块区域的位置都在这里，其他文件只按这里的数摆东西。
// 单位约等于“一个小人的身高”。俯视：x 向右，z 向镜头（前），背面 z<0 是落地玻璃，左面 x<0 是核心筒（电梯、茶水）。
export const FLOOR = {
  w: 17, d: 10,        // 楼板内净尺寸
  h: 3.0,              // 地面到吊顶
  slab: 0.42,          // 楼板厚度
  bay: 17 / 11,        // 幕墙分格宽度：正好把整面墙分成 11 格
  core: 0.32,          // 核心筒墙厚
};
export const X0 = -FLOOR.w / 2, X1 = FLOOR.w / 2, Z0 = -FLOOR.d / 2, Z1 = FLOOR.d / 2;

// 各区域中心与朝向（ry：绕竖轴转多少，0 表示正面朝镜头 +z）
export const ZONES = {
  table: { x: -1.0, z: 0.3, len: 5.8, wid: 1.9 },        // 员工长桌
  lead: { x: 5.2, z: -2.2 },                                // 组长独立桌
  report: { x: 5.2, z: -0.2 },                              // 汇报位（组长桌前）
  lounge: { x: 5.2, z: 3.0 },                               // 休息区：和组长桌左右居中对齐
  pantry: { z0: Z0 + 0.35, z1: -2.2 },                      // 茶水台（沿核心筒）
  fridge: { z: -1.75 },
  feature: { z0: -1.22, z1: 0.98 },                         // 木格栅标识墙
  lifts: [2.0, 3.85],                                      // 两部电梯门中心的 z
  bigScreen: { x: -4.9, z: 0.3, ry: Math.PI / 2 },              // 智慧大屏（原来白板的位置）
  // 站立小圆桌：靠楼板前沿，三张凳子（两张在前、一张在后）。凳子离桌心 r：最胖的小人（半径约 0.44）坐上去不碰桌边；
  // 后面那张凳子上的人也不挡前面过道
  stand: { x: -4.6, z: 4.1, top: 0.38, r: 0.87, angles: [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2] },
  // 窗边观景吧台：贴着落地窗，四张高脚凳面朝窗外；seatZ 是凳子的位置，离台面前沿留出一个小人的身子
  bar: { x0: -2.0, x1: 1.7, z0: Z0 + 0.15, z1: Z0 + 0.6, seats: [-1.55, -0.6, 0.35, 1.3], seatZ: Z0 + 1.1 },
  // 两个电话间：靠后玻璃，门朝屋里；xs 是两间的中心，h 是亭子高度（顶上里面装一盏灯）
  booths: { xs: [-5.55, -4.2], z: Z0 + 0.95, h: 2.15 },
  lobby: { w: 1.9 },                                        // 核心筒前的石材地面宽度
};

// 电梯：玻璃外挂电梯，两部并排贴在核心筒墙外面（楼体左边），门开在墙上（两部门中心的 z 见 ZONES.lifts）。
// 轿厢从墙外皮往外到 back，按四个最胖的小人站得下来定尺寸；电梯井的玻璃外皮在 SHAFT_OUT
export const LIFT = { door: 0.95, doorH: 2.25, width: 1.75, back: X0 - 2.05, carH: 2.45 };
export const SHAFT_OUT = X0 - 2.15;

// 工位：长桌两边各三个；小人以后直接坐到这些点上（y 是坐垫面高度）
const T = ZONES.table;
export const SEAT_H = 0.34;
const SEAT_TOP = 0.38;   // 椅子坐垫顶面高度，小人坐在这上面
export const DESK_H = 0.64;
export const STOOL_TOP = 0.7; // 高脚凳坐垫顶面高度（站立圆桌和窗边吧台共用）
// 地毯顶面高度：长桌、组长桌、休息区三块地毯的上层都铺到这么高；站在地毯上的椅子、沙发和坐上去的小人都抬高这么多
export const RUG_TOP = 0.036;
const step = 1.85;
export const SEATS = [];
for (const side of [-1, 1]) {
  for (let i = 0; i < 3; i++) {
    // 椅子离桌子中线 1.3：小人坐下后身子正好不碰桌沿
    SEATS.push({ x: T.x + (i - 1) * step, y: SEAT_TOP + RUG_TOP, z: T.z + side * 1.3, ry: side < 0 ? 0 : Math.PI });
  }
}
export const LEAD_SEAT = { x: ZONES.lead.x, y: 0.44 + RUG_TOP, z: ZONES.lead.z - 0.98, ry: 0 };
// 员工来汇报时站的位置：组长桌正前方
export const REPORT_SPOT = { x: ZONES.report.x, y: RUG_TOP, z: -0.1, ry: Math.PI };
