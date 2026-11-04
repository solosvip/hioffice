// 核对太阳计算：拿几个已知的日子和天文台公布的日出日落、正午高度比
import { sunPosition, sunTimes } from '../office/sun.js';
const fmt = (d, tz) => d.toLocaleTimeString('zh-CN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const cases = [
  // 城市, 纬度, 经度, 时区, 日期, 期望日出, 期望日落, 期望正午高度
  ['上海 夏至', 31.23, 121.47, 'Asia/Shanghai', '2026-06-21T12:00:00+08:00', '04:50', '19:01', 82.2],
  ['上海 冬至', 31.23, 121.47, 'Asia/Shanghai', '2026-12-21T12:00:00+08:00', '06:51', '16:54', 35.3],
  ['伦敦 夏至', 51.507, -0.128, 'Europe/London', '2026-06-21T12:00:00+01:00', '04:43', '21:21', 62.0],
];
let bad = 0;
for (const [name, lat, lng, tz, iso, rise, set, alt] of cases) {
  const t = sunTimes(new Date(iso), lat, lng);
  const a = sunPosition(t.noon, lat, lng).altitude * 180 / Math.PI;
  const dr = mins(fmt(t.sunrise, tz)) - mins(rise), dset = mins(fmt(t.sunset, tz)) - mins(set);
  const ok = Math.abs(dr) <= 3 && Math.abs(dset) <= 3 && Math.abs(a - alt) < 0.5;
  if (!ok) bad++;
  console.log(ok ? '通过' : '不对', name, '日出', fmt(t.sunrise, tz), '日落', fmt(t.sunset, tz), '正午高度', a.toFixed(1));
}
// 方位：上海上午太阳在东边（方位为负），下午在西边（为正）
const am = sunPosition(new Date('2026-11-04T09:00:00+08:00'), 31.23, 121.47).azimuth;
const pm = sunPosition(new Date('2026-11-04T15:00:00+08:00'), 31.23, 121.47).azimuth;
console.log(am < 0 && pm > 0 ? '通过' : '不对', '上午偏东、下午偏西', am.toFixed(2), pm.toFixed(2));
if (!(am < 0 && pm > 0)) bad++;
// 极夜：北极圈内冬至没有日出
const polar = sunTimes(new Date('2026-12-21T12:00:00Z'), 78.2, 15.6);
console.log(polar.sunrise === null ? '通过' : '不对', '极夜那天没有日出');
if (polar.sunrise !== null) bad++;
process.exit(bad ? 1 : 0);
