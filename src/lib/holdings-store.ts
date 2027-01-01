// 持仓记录（真实持仓快照），本地存储
import { type AssetType } from './ladder-rules';

export interface HoldingRecord {
  id: string;
  time: string; // 如 '2027-01-01 14:30'
  values: Record<AssetType, number>;
}

const KEY = 'qingsuan_holdings';

export function loadHoldings(): HoldingRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as HoldingRecord[];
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
