// B · 随身话筒：底下铺着整页，看它翻到哪一块都在。话筒自己在 话筒.js
import { 接住 } from '../../共用/捎话.js';
import { 假总控 } from '../共用/假总控.js';
import { 示例开关 } from '../共用/示例开关.js';
import { 铺底 } from '../共用/底.js';
import { 话筒 } from './话筒.js';

const 总 = 假总控();
接住(); // 焦点在底下那几块里时，按斜杠照样点得开
铺底(document.getElementById('back'));
const 筒 = 话筒(总);
示例开关(总);
window.__总 = { 总, ...筒 };
