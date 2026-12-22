// Chạy: npm run sim [-- --floors 50 --engage 0.5 --hitRate 0.6 --safeRatio 0.7 --json]
// Mô hình và giả định ở scripts/balanceModel.js.

import { simulateRun, DEFAULT_OPTIONS } from './balanceModel.js';

function parseArgs(argv) {
  const out = {};
  let json = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') { json = true; continue; }
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const value = argv[i + 1];
    i += 1;
    if (key === 'alloc') {
      out.alloc = Object.fromEntries(value.split(',').map((pair) => {
        const [k, v] = pair.split('=');
        return [k, Number(v)];
      }));
    } else if (key in DEFAULT_OPTIONS) {
      out[key] = Number(value);
    } else {
      throw new Error(`Tùy chọn không biết: --${key}`);
    }
  }
  return { options: out, json };
}

const fmtTime = (s) => (s >= 3600 ? `${(s / 3600).toFixed(1)}h` : `${(s / 60).toFixed(1)}m`);

const { options, json } = parseArgs(process.argv.slice(2));
const result = simulateRun(options);

if (json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('Tầng  Boss              Cấp(trước>sau)  ATK  DEF   HP   Mất máu  Hạ(s)  Cày(lần)  Tổng giờ chơi');
  for (const r of result.rows) {
    const flag = r.stuck ? '  << KẸT' : r.farmRuns >= 20 ? '  << TƯỜNG' : '';
    console.log([
      String(r.floor).padStart(4),
      (r.boss ?? '-').padEnd(17),
      `${r.levelBefore}>${r.levelAfter}`.padStart(13),
      String(r.atk).padStart(5),
      String(r.def).padStart(4),
      String(r.maxHp).padStart(5),
      `${Math.round(r.ratio * 100)}%`.padStart(7),
      r.clearTime.toFixed(0).padStart(6),
      String(r.farmRuns).padStart(8),
      fmtTime(r.clock).padStart(12),
    ].join('  ') + flag);
  }
  console.log(`\nCấp cuối: ${result.finalLevel}  |  Tổng thời gian: ${fmtTime(result.totalSeconds)}`
    + (result.stuckAt ? `  |  KẸT ở tầng ${result.stuckAt}` : ''));
  const o = result.options;
  console.log(`Giả định: engage=${o.engage} hitRate=${o.hitRate} safeRatio=${o.safeRatio} maxFarm=${o.maxFarm} `
    + `branch=${o.branch} upgrade=${o.upgrade} alloc=${Object.entries(o.alloc).map(([k, v]) => `${k}:${v}`).join(',')} (bỏ qua quân bóng)`);
}
