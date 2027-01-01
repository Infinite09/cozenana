// 持仓记录：每次快照 = 若干「产品名称 + 金额」条目 + 一个记录时间，本地存储

export interface HoldingEntry {
  name: string;
  amount: number;
}

export interface HoldingRecord {
  id: string;
  time: string; // 如 '2027-01-01 14:30'
  entries: HoldingEntry[];
}

const KEY = 'qingsuan_holdings_v2';

export function loadHoldings(): HoldingRecord[] {
  try {
    const arr = JSON.parse(localStorage.getItem(KEY) || '[]') as HoldingRecord[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveHoldings(records: HoldingRecord[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // 隐私模式忽略
  }
}
