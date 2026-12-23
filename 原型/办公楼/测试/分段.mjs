// 一份走查拆成几段，在一台机器上同时走，一份的时间就从「加起来」变成「最久的那一段」。
// 段和段互不相干：各开各的页（一间 newContext），要改样例、要停服务的，服务也各起各的；不许靠别的段先走到哪一步。
//   await 分段走({ 打开: async (t) => { t.check(对不对, '查的是什么', '量到的数'); }, 答题: async (t) => { … } });
//   t.check(对不对, 条, 附)  记一条，回对不对；t.说(…) 只写进日志
// 一段说的话攒着，走完一起印，几段的不会搅在一起。一段里抛了错，只算这一段没走完，别的照走。
// 最后印「全部 N 条通过」并退出；有没过的、没走完的、一条都没查的，退出码是 1。
// 命令行：--段=打开,答题 只走这几段；--第=1/2 这份走查分给两台机器，这一台走第 1 份（照写的先后轮着分，所以久的段写在前面）。
import { availableParallelism } from 'node:os';

export function 挑段(名们, 只走, 第几份) {
  if (只走) {
    const 要 = 只走.split(','), 没有 = 要.filter((x) => !名们.includes(x));
    if (没有.length) throw new Error(`没有这几段：${没有.join('、')}。有的是：${名们.join('、')}`);
    return 要;
  }
  if (!第几份) return 名们;
  const [几, 共] = 第几份.split('/').map(Number);
  if (!(几 >= 1 && 几 <= 共)) throw new Error(`--第=${第几份} 看不懂，要写成 1/2 这样`);
  return 名们.filter((_, i) => i % 共 === 几 - 1);
}

const 命令里的 = (名) => process.argv.find((x) => x.startsWith(`--${名}=`))?.slice(名.length + 3);
const 秒 = (从) => ((performance.now() - 从) / 1000).toFixed(1);

export async function 分段走(段们, { 同时 = availableParallelism() } = {}) {
  const 排着 = 挑段(Object.keys(段们), 命令里的('段'), 命令里的('第')), 起 = performance.now();
  let 过了 = 0, 没过 = 0;
  const 走一段 = async (名) => {
    const 话 = [], 从 = performance.now();
    let 查了 = 0;
    const 记 = (对, 条, 附 = '') => {
      查了 += 1;
      if (对) 过了 += 1; else 没过 += 1;
      话.push(`${对 ? '✓' : '✗'} ${条}${附 === '' ? '' : `  · ${附}`}`);
      return !!对;
    };
    try {
      await 段们[名]({ check: 记, 说: (...x) => 话.push(x.join(' ')) });
      if (!查了) 记(false, '这一段一条都没查');
    } catch (e) { 记(false, '这一段没走完', e.stack); }
    console.log(`—— ${名}（${秒(从)} 秒）\n${话.join('\n')}`);
  };
  await Promise.all(Array.from({ length: Math.min(同时, 排着.length) }, async () => { while (排着.length) await 走一段(排着.shift()); }));
  console.log(没过 ? `${没过} 条没通过，${过了} 条通过（${秒(起)} 秒）` : `全部 ${过了} 条通过（${秒(起)} 秒）`);
  process.exit(没过 ? 1 : 0); // 浏览器、样例服务跟着一起收
}
