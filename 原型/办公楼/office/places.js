// 能选的城市：名字、纬度、经度、时区。「跟着系统」时按电脑的时区挑一个同时区的城市
export const PLACES = [
  ['上海', 31.23, 121.47, 'Asia/Shanghai'], ['北京', 39.9, 116.4, 'Asia/Shanghai'], ['广州', 23.13, 113.26, 'Asia/Shanghai'],
  ['深圳', 22.54, 114.06, 'Asia/Shanghai'], ['杭州', 30.27, 120.15, 'Asia/Shanghai'], ['成都', 30.57, 104.07, 'Asia/Shanghai'],
  ['武汉', 30.59, 114.31, 'Asia/Shanghai'], ['西安', 34.34, 108.94, 'Asia/Shanghai'], ['乌鲁木齐', 43.83, 87.62, 'Asia/Urumqi'],
  ['香港', 22.32, 114.17, 'Asia/Hong_Kong'], ['台北', 25.03, 121.57, 'Asia/Taipei'], ['东京', 35.68, 139.69, 'Asia/Tokyo'],
  ['首尔', 37.57, 126.98, 'Asia/Seoul'], ['新加坡', 1.35, 103.82, 'Asia/Singapore'], ['曼谷', 13.76, 100.5, 'Asia/Bangkok'],
  ['迪拜', 25.2, 55.27, 'Asia/Dubai'], ['伦敦', 51.51, -0.13, 'Europe/London'], ['巴黎', 48.86, 2.35, 'Europe/Paris'],
  ['柏林', 52.52, 13.4, 'Europe/Berlin'], ['纽约', 40.71, -74.01, 'America/New_York'], ['芝加哥', 41.88, -87.63, 'America/Chicago'],
  ['洛杉矶', 34.05, -118.24, 'America/Los_Angeles'], ['旧金山', 37.77, -122.42, 'America/Los_Angeles'], ['温哥华', 49.28, -123.12, 'America/Vancouver'],
  ['悉尼', -33.87, 151.21, 'Australia/Sydney'], ['墨尔本', -37.81, 144.96, 'Australia/Melbourne'],
].map(([name, lat, lng, tz]) => ({ name, lat, lng, tz }));

// 按电脑时区找城市；找不到同名时区的，按当前和 UTC 的时差找一个最近的
export function systemPlace() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const hit = PLACES.find((p) => p.tz === tz);
  if (hit) return hit;
  const off = -new Date().getTimezoneOffset();
  return PLACES.reduce((best, p) => (Math.abs(offsetOf(p.tz) - off) < Math.abs(offsetOf(best.tz) - off) ? p : best), PLACES[0]);
}

// 某个时区此刻是几点几分（一天里的第几分钟）
export function localMinutes(date, tz) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (t) => Number(parts.find((x) => x.type === t).value);
  return get('hour') * 60 + get('minute');
}
function offsetOf(tz) {
  const now = new Date();
  const d = localMinutes(now, tz) - (now.getUTCHours() * 60 + now.getUTCMinutes());
  return ((d + 720 + 1440) % 1440) - 720;
}
export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`;
