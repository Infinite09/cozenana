import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type PositionDirection = 'add' | 'reduce';

export interface PositionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  direction: PositionDirection; // 加仓 / 减仓
  fundCode: string;
  price: number; // 成交价格
  amount: number; // 金额（加仓为投入金额，减仓为赎回金额）
  shares: number; // 份额
  note?: string;
}

export interface PositionSummary {
  totalShares: number; // 当前持仓份额
  totalCost: number; // 累计净投入
  avgCost: number; // 平均成本
  addCount: number;
  reduceCount: number;
}

const POSITION_KEY = 'position_records';

/**
 * 保存一条加仓/减仓记录
 */
export function savePositionRecord(record: Omit<PositionRecord, 'id'>): PositionRecord {
  const full: PositionRecord = {
    ...record,
    id: `${Date.now().toString()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  const records = [full, ...getPositionRecords()];
  if (typeof window !== 'undefined') {
    localStorage.setItem(POSITION_KEY, JSON.stringify(records));
  }
  return full;
}

/**
 * 获取全部加仓/减仓记录（按录入时间倒序）
 */
export function getPositionRecords(): PositionRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const json = localStorage.getItem(POSITION_KEY);
    if (!json) {
      return [];
    }
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('读取加仓记录失败:', error);
    return [];
  }
}

/**
 * 删除单条记录
 */
export function deletePositionRecord(id: string): void {
  const records = getPositionRecords().filter((r) => r.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(POSITION_KEY, JSON.stringify(records));
  }
}

/**
 * 清空全部记录
 */
export function clearPositionRecords(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(POSITION_KEY);
  }
}

/**
 * 计算当前仓位汇总
 */
export function computePositionSummary(records: PositionRecord[]): PositionSummary {
  let addShares = 0;
  let addAmount = 0;
  let addCount = 0;
  let reduceShares = 0;
  let reduceAmount = 0;
  let reduceCount = 0;

  for (const r of records) {
    if (r.direction === 'add') {
      addShares += r.shares;
      addAmount += r.amount;
      addCount += 1;
    } else {
      reduceShares += r.shares;
      reduceAmount += r.amount;
      reduceCount += 1;
    }
  }

  const totalShares = addShares - reduceShares;
  const totalCost = addAmount - reduceAmount;
  const avgCost = totalShares > 0 ? totalCost / totalShares : 0;

  return { totalShares, totalCost, avgCost, addCount, reduceCount };
}

/**
 * 导出加仓记录为 JSON 文件
 * - 网页端：下载文件
 * - 原生端（Android）：写入缓存目录后调起系统分享
 */
export async function exportPositionRecords(): Promise<void> {
  const content = JSON.stringify(
    { exportedAt: new Date().toISOString(), records: getPositionRecords() },
    null,
    2
  );
  const fileName = `轻算-加仓记录-${new Date().toISOString().split('T')[0]}.json`;

  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: fileName,
      url: uri,
      dialogTitle: '导出加仓记录',
    });
    return;
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 从 JSON 文件导入加仓记录（追加，按 id 去重），返回新增条数
 */
export function importPositionRecords(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        const incoming: PositionRecord[] = parsed.records ?? parsed;
        if (!Array.isArray(incoming)) {
          throw new Error('文件内容不是有效的记录数组');
        }

        const existing = getPositionRecords();
        const existingIds = new Set(existing.map((r) => r.id));
        const toAdd = incoming.filter(
          (r) => r && typeof r.id === 'string' && !existingIds.has(r.id)
        );

        const merged = [...toAdd, ...existing];
        if (typeof window !== 'undefined') {
          localStorage.setItem(POSITION_KEY, JSON.stringify(merged));
        }
        resolve(toAdd.length);
      } catch (error) {
        reject(error instanceof Error ? error : new Error('导入失败'));
      }
    };
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsText(file);
  });
}
