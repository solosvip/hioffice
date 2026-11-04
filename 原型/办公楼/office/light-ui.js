// 调试栏里的「光照」：实时 / 拖动看一天里任意时刻 / 固定白天；快进一天；选地点和窗户朝向。
// 地点和朝向记在这台浏览器里（记不住也没关系，回到默认：跟着系统、朝南）
import { sunTimes } from './sun.js';
import { FACINGS } from './daylight.js';
import { PLACES, systemPlace, localMinutes, hhmm } from './places.js';

const KEY = 'hioffice.light';
const load = () => { try { return { place: 'auto', facing: '南', ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { place: 'auto', facing: '南' }; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 无痕窗口等存不了，忽略 */ } };
const DAY_SECONDS = 30; // 快进一天用多少秒

export function setupLightUI({ daylight }) {
  const $ = (id) => document.getElementById(id);
  const seg = $('segLight'), range = $('lightTime'), clock = $('lightClock'), btnDay = $('btnDay');
  const selPlace = $('lightPlace'), selFacing = $('lightFacing'), info = $('lightInfo');
  const prefs = load();
  let mode = 'live', scrub = 0, playing = false;

  const sys = systemPlace();
  selPlace.innerHTML = `<option value="auto">跟着系统（${sys.name}）</option>` + PLACES.map((p) => `<option>${p.name}</option>`).join('');
  selPlace.value = PLACES.some((p) => p.name === prefs.place) ? prefs.place : 'auto';
  selFacing.innerHTML = Object.keys(FACINGS).map((k) => `<option>${k}</option>`).join('');
  selFacing.value = FACINGS[prefs.facing] !== undefined ? prefs.facing : '南';

  const place = () => (selPlace.value === 'auto' ? sys : PLACES.find((p) => p.name === selPlace.value));
  function moment() {
    const now = new Date();
    if (mode !== 'scrub') return now;
    return new Date(now.getTime() + (scrub - localMinutes(now, place().tz)) * 60000);
  }

  function render() {
    const p = place(), date = moment();
    const r = daylight.apply(mode === 'fixed' ? { fixed: true } : { date, lat: p.lat, lng: p.lng, facing: selFacing.value });
    // 页面背景跟着天色渐变（颜色在 daylight.js 里算）
    ['--sky-top', '--sky-mid', '--sky-bot'].forEach((k, i) => document.body.style.setProperty(k, r.page[i]));
    document.documentElement.style.setProperty('--day', r.day.toFixed(3)); // 玻璃面板的底色跟着白天/夜里渐变（base.css）
    const min = localMinutes(date, p.tz);
    if (mode !== 'scrub') range.value = String(min);
    clock.textContent = mode === 'fixed' ? '固定' : hhmm(mode === 'scrub' ? scrub : min);
    const t = sunTimes(date, p.lat, p.lng);
    const at = (d) => (d ? hhmm(localMinutes(d, p.tz)) : '—');
    const note = mode === 'fixed' ? '固定白天' : r.alt < -6 ? '夜里' : r.direct < 0.05 && r.alt > 0 ? '太阳在楼背后，只有天光' : `太阳高 ${Math.round(r.alt)}°`;
    info.textContent = `${p.name} · 日出 ${at(t.sunrise)} · 日落 ${at(t.sunset)} · ${note}`;
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === mode)));
    btnDay.textContent = playing ? '停' : '快进一天';
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    if (b.dataset.v === 'scrub' && mode !== 'scrub') scrub = Number(range.value);
    mode = b.dataset.v; stop(); render();
  });
  range.addEventListener('input', () => { mode = 'scrub'; stop(); scrub = Number(range.value); render(); });
  for (const s of [selPlace, selFacing]) s.addEventListener('change', () => { save({ place: selPlace.value, facing: selFacing.value }); render(); });

  // 快进按真实经过的时间推进（不靠逐帧回调，画面卡的时候也走得准）
  let timer = null, prev = 0;
  function stop() { playing = false; clearInterval(timer); timer = null; }
  btnDay.addEventListener('click', () => {
    if (playing) { stop(); render(); return; }
    playing = true; mode = 'scrub';
    if (scrub >= 1435) scrub = 0;
    prev = performance.now();
    timer = setInterval(() => {
      const now = performance.now();
      scrub += ((now - prev) / 1000) * (1440 / DAY_SECONDS);
      prev = now;
      if (scrub >= 1439) { scrub = 1439; stop(); }
      range.value = String(Math.floor(scrub));
      render();
    }, 100);
    render();
  });

  setInterval(() => { if (mode === 'live') render(); }, 30000);
  render();
  return { render };
}
