// 网页里的 'three' 靠 index.html 的对照表找到，node 里自己接上：规则测试先 import 这一份，再 await import('three') 和会场的代码
import { register } from 'node:module';

const three = new URL('../../办公楼/vendor/three.module.js', import.meta.url).href;
const 找 = `export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : next(s, c));`;
register(`data:text/javascript,${encodeURIComponent(找)}`);
