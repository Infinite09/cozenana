// 行情数据源：腾讯（主）+ 东方财富（备）
// 近 3 年日线：窗口内最高价 = 本轮高点，高点之后的最低价 = 本轮低点，末条收盘 = 当前价

export interface Bar {
  date: string;
  close: number;
  high: number;
  low: number;
}

export interface AssetQuote {
  high: number;
  highDate: string;
  low: number | null;
  lowDate: string | null;
  current: number;
  lastDate: string;
}

const TENCENT_URL = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get';
const TENCENT_COUNT = 780; // 约 3 年交易日

const EM_HOSTS = [
  'https://push2his.eastmoney.com/api/qt/stock/kline/get',
  'https://push2.eastmoney.com/api/qt/stock/kline/get',
];
const EM_UT = 'fa5fd1943c7be3880fc48f9b4e65a4b1';
const LOOKBACK_YEARS = 3;

// 6 位数字 → sh/sz 前缀；字母代码 → us + 代码 + 市场后缀
function tencentSymbols(code: string): string[] {
  const c = (code || '').trim().toUpperCase();
  if (!c) return [];
  if (/^\d{6}$/.test(c)) return [/^[56]/.test(c) ? 'sh' + c : 'sz' + c];
  return ['us' + c + '.OQ', 'us' + c + '.N', 'us' + c + '.AM']; // 纳指 / 纽交所 / NYSE Arca
}

async function fetchTencent(code: string): Promise<Bar[]> {
  const syms = tencentSymbols(code);
  if (!syms.length) throw new Error('未填代码');

  for (const sym of syms) {
    const url = TENCENT_URL + '?param=' + sym + ',day,,,' + TENCENT_COUNT + ',qfq';
    let json: { data?: Record<string, { qfqday?: unknown[]; day?: unknown[] }> };
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      json = await res.json();
    } catch {
      continue;
    }

    const obj = json && json.data && json.data[sym];
    if (!obj) continue;
    const rows = (obj.qfqday || obj.day) as unknown[];
    if (Array.isArray(rows) && rows.length > 5) {
      // [日期, 开, 收, 高, 低, 量]
      return rows
        .map((r) => {
          const a = r as Array<string | number>;
          return {
            date: String(a[0]),
            close: Number(a[2]),
            high: Number(a[3]),
            low: Number(a[4]),
          };
        })
        .filter((b) => b.date && isFinite(b.close));
    }
  }
  throw new Error('无数据');
}

function candidateSecids(code: string): string[] {
  const c = (code || '').trim().toUpperCase();
  if (!c) return [];
  if (/^\d{6}$/.test(c)) return ['1.' + c, '0.' + c];
  return ['105.' + c, '106.' + c, '107.' + c];
}

function begDateStr(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - LOOKBACK_YEARS);
  const p = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
}

async function fetchEastmoney(code: string): Promise<Bar[]> {
  const qsTail =
    '&fields1=f1,f2,f3,f4,f5,f6' +
    '&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61' +
    '&klt=101&fqt=1&beg=' +
    begDateStr() +
    '&end=20500101&ut=' +
    EM_UT +
    '&_=' +
    Date.now();

  for (const secid of candidateSecids(code)) {
    for (const host of EM_HOSTS) {
      try {
        const res = await fetch(host + '?secid=' + encodeURIComponent(secid) + qsTail, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = (await res.json()) as { data?: { klines?: string[] } };
        const d = json && json.data;
        if (!d || !Array.isArray(d.klines) || !d.klines.length) continue;
        return d.klines
          .map((line) => {
            const a = line.split(',');
            return { date: a[0], close: +a[2], high: +a[3], low: +a[4] };
          })
          .filter((b) => b.date && isFinite(b.close));
      } catch {
        // 换下一个
      }
    }
  }
  throw new Error('无数据');
}

export function analyzeBars(bars: Bar[]): AssetQuote {
  if (!bars.length) throw new Error('无数据');

  let hi = bars[0];
  for (const b of bars) {
    if (b.high > hi.high) hi = b;
  }

  let lo: Bar | null = null;
  for (const b of bars) {
    if (b.date > hi.date && (lo === null || b.low < lo.low)) lo = b;
  }

  const last = bars[bars.length - 1];
  return {
    high: hi.high,
    highDate: hi.date,
    low: lo ? lo.low : null,
    lowDate: lo ? lo.date : null,
    current: last.close,
    lastDate: last.date,
  };
}

export async function fetchAssetQuote(code: string): Promise<AssetQuote> {
  if (!code) throw new Error('未填代码');
  try {
    return analyzeBars(await fetchTencent(code));
  } catch {
    try {
      return analyzeBars(await fetchEastmoney(code));
    } catch {
      throw new Error('两个数据源都取不到');
    }
  }
}

export interface CloseByDateResult {
  price: number;
  date: string;
  exact: boolean;
}

// 按代码查某日期的收盘价；若当天非交易日，退回最近的一个交易日
export async function fetchCloseByDate(code: string, dateStr: string): Promise<CloseByDateResult> {
  if (!code) throw new Error('未填代码');

  let bars: Bar[];
  try {
    bars = await fetchTencent(code);
  } catch {
    try {
      bars = await fetchEastmoney(code);
    } catch {
      throw new Error('两个数据源都取不到');
    }
  }

  const sorted = bars.slice().sort((a, b) => a.date.localeCompare(b.date));
  let best: Bar | null = null;
  let exact = false;
  for (const b of sorted) {
    if (b.date === dateStr) {
      best = b;
      exact = true;
      break;
    }
    if (b.date < dateStr) {
      best = b;
    } else {
      break;
    }
  }
  if (!best) throw new Error('该日期早于可查询区间（近 3 年）');
  return { price: best.close, date: best.date, exact };
}
