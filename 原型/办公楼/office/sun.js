// 太阳在哪：给一个时刻和经纬度，算太阳的方位和高度，以及当天的日出、正午、日落。
// 公式是常用的天文近似（和 SunCalc 同一套），误差在一两分钟内，不用联网。
//   sunPosition(date, lat, lng) → { azimuth, altitude }：弧度；方位从正南起算、往西为正，高度是离地平线的角度
//   sunTimes(date, lat, lng)    → { sunrise, noon, sunset }：Date；极昼极夜那天日出日落是 null
const PI = Math.PI, rad = PI / 180, DAY = 86400000, J1970 = 2440588, J2000 = 2451545;
const E = rad * 23.4397; // 黄赤交角

const toDays = (date) => date.valueOf() / DAY - 0.5 + J1970 - J2000;
const fromJulian = (j) => new Date((j + 0.5 - J1970) * DAY);
const declination = (l) => Math.asin(Math.sin(E) * Math.sin(l));
const rightAscension = (l) => Math.atan2(Math.sin(l) * Math.cos(E), Math.cos(l));
const meanAnomaly = (d) => rad * (357.5291 + 0.98560028 * d);
function eclipticLongitude(M) {
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  return M + C + rad * 102.9372 + PI;
}

export function sunPosition(date, lat, lng) {
  const lw = -rad * lng, phi = rad * lat, d = toDays(date);
  const L = eclipticLongitude(meanAnomaly(d));
  const dec = declination(L), ra = rightAscension(L);
  const H = rad * (280.16 + 360.9856235 * d) - lw - ra;
  return {
    azimuth: Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)),
    altitude: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)),
  };
}

const J0 = 0.0009;
const transit = (ds, M, L) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
export function sunTimes(date, lat, lng) {
  const lw = -rad * lng, phi = rad * lat, d = toDays(date);
  const n = Math.round(d - J0 - lw / (2 * PI));
  const ds = J0 + lw / (2 * PI) + n;
  const M = meanAnomaly(ds), L = eclipticLongitude(M), dec = declination(L);
  const noon = transit(ds, M, L);
  const h0 = -0.833 * rad; // 太阳上沿碰到地平线（含大气折射）
  const cosW = (Math.sin(h0) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (Math.abs(cosW) > 1) return { sunrise: null, noon: fromJulian(noon), sunset: null };
  const set = transit(J0 + (Math.acos(cosW) + lw) / (2 * PI) + n, M, L);
  return { sunrise: fromJulian(noon - (set - noon)), noon: fromJulian(noon), sunset: fromJulian(set) };
}
