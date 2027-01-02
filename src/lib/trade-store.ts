// 交易记录：Supabase REST（云端）优先，失败时回退到本机 localStorage
// 表 trades：trade_date / code / name / category / side / price / amount / tier / note
// amount 语义 = 金额（>0），仓位 = 净投入（buy 合计 − sell 合计）

export type TradeSide = 'buy' | 'sell';
export type TradeCategory = '美股' | '红利' | '黄金';

export interface Trade {
  id: number | string;
  trade_date: string;
  code: string;
  name: string;
  category: TradeCategory;
  side: TradeSide;
  price: number;
  amount: number;
  tier?: string;
  rise_from_low?: string;
  note?: string;
  created_at?: string;
}

export interface TradeInput {
  trade_date: string;
  code: string;
  name: string;
  category: TradeCategory;
  side: TradeSide;
  price: number;
  amount: number;
  tier?: string;
  rise_from_low?: string;
  note?: string;
}

const SB_URL = 'https://ioykcfvaqqyjbenfcgus.supabase.co';
const SB_KEY = 'sb_publishable_4G-uvIeHoq79xMX-3NYIhQ_f3xj1KZJ';
const TRADE_LOCAL_KEY = 'qingsuan_trades_local';

function sbHeaders(): Record<string, string> {
  return {
    apikey: SB_KEY,
    Authorization: 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json',
  };
}

function localTrades(): Trade[] {
  try {
    return JSON.parse(localStorage.getItem(TRADE_LOCAL_KEY) || '[]') as Trade[];
  } catch {
    return [];
  }
}

function saveLocalTrades(arr: Trade[]): void {
  try {
    localStorage.setItem(TRADE_LOCAL_KEY, JSON.stringify(arr));
  } catch {
    // 隐私模式忽略
  }
}

export async function listTrades(): Promise<Trade[]> {
  try {
    const res = await fetch(
      SB_URL + '/rest/v1/trades?select=*&order=trade_date.desc,id.desc&limit=2000',
      { headers: sbHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error('读取失败：' + res.status);
    return (await res.json()) as Trade[];
  } catch {
    return localTrades();
  }
}

export async function insertTrade(input: TradeInput): Promise<Trade> {
  try {
    const res = await fetch(SB_URL + '/rest/v1/trades', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'return=representation' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('写入失败：' + res.status);
    const rows = (await res.json()) as Trade[];
    return rows[0];
  } catch {
    const row: Trade = Object.assign({ id: 'local_' + Date.now() }, input);
    const arr = localTrades();
    arr.unshift(row);
    saveLocalTrades(arr);
    return row;
  }
}

export async function deleteTrade(id: number | string): Promise<void> {
  try {
    const res = await fetch(SB_URL + '/rest/v1/trades?id=eq.' + encodeURIComponent(String(id)), {
      method: 'DELETE',
      headers: sbHeaders(),
    });
    if (!res.ok) throw new Error('删除失败：' + res.status);
  } catch {
    saveLocalTrades(localTrades().filter((x) => String(x.id) !== String(id)));
  }
}
