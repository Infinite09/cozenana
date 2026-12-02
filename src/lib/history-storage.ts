import {
  InvestmentHistory,
  InvestmentCalculatorResult,
  InvestmentCalculatorRequest,
  OneTimeInvestmentHistory,
} from './investment-types';

const HISTORY_KEY = 'investment_history';
const MAX_HISTORY_COUNT = 20; // 最多保存20条历史记录

/**
 * 保存历史记录
 */
export function saveHistory(
  request: InvestmentCalculatorRequest,
  result: InvestmentCalculatorResult
): void {
  const history: InvestmentHistory = {
    id: Date.now().toString(),
    fundName: result.fundName,
    code: request.code,
    frequency: request.frequency,
    weekday: request.weekday,
    monthDay: request.monthDay,
    startDate: request.startDate,
    endDate: request.endDate,
    amount: request.amount,
    totalPrincipal: result.totalPrincipal,
    totalAssets: result.totalAssets,
    totalProfit: result.totalProfit,
    profitRate: result.profitRate,
    annualizedReturn: result.annualizedReturn,
    investmentCount: result.investmentCount,
    investmentDuration: result.investmentDuration,
    queryTime: new Date().toISOString(),
  };

  // 获取现有历史记录
  const existingHistory = getHistory();

  // 添加新记录到开头
  const newHistory = [history, ...existingHistory];

  // 限制历史记录数量
  const limitedHistory = newHistory.slice(0, MAX_HISTORY_COUNT);

  // 保存到 localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(limitedHistory));
  }
}

/**
 * 获取历史记录
 */
export function getHistory(): InvestmentHistory[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const historyJson = localStorage.getItem(HISTORY_KEY);
    if (!historyJson) {
      return [];
    }
    return JSON.parse(historyJson);
  } catch (error) {
    console.error('读取历史记录失败:', error);
    return [];
  }
}

/**
 * 清除历史记录
 */
export function clearHistory(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(HISTORY_KEY);
  }
}

/**
 * 删除单条历史记录
 */
export function deleteHistory(id: string): void {
  const history = getHistory();
  const newHistory = history.filter(item => item.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  }
}

/**
 * 格式化定投参数
 */
export function formatFrequencyParams(
  frequency: InvestmentHistory['frequency'],
  weekday?: InvestmentHistory['weekday'],
  monthDay?: InvestmentHistory['monthDay']
): string {
  if (frequency === 'daily') {
    return '每日定投';
  } else if (frequency === 'weekly' && weekday) {
    const weekdays = { 1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五' };
    return `每周定投（${weekdays[weekday]}）`;
  } else if (frequency === 'monthly' && monthDay) {
    return `每月定投（${monthDay}号）`;
  }
  return '未知';
}

/**
 * 格式化查询时间
 */
export function formatQueryTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ==================== 一次性投入历史记录 ====================

const ONE_TIME_HISTORY_KEY = 'one_time_investment_history';
const ONE_TIME_MAX_HISTORY_COUNT = 20; // 最多保存20条历史记录

/**
 * 保存一次性投入历史记录
 */
export function saveOneTimeInvestmentHistory(
  request: { code: string; dataSource: 'primary' | 'secondary'; startDate: string; endDate: string; amount: number },
  result: {
    fundName?: string;
    dataSource: 'primary' | 'secondary';
    amount: number;
    startNav: number;
    endNav: number;
    startPrice?: number;
    endPrice?: number;
    shares: number;
    adjustedShares: number;
    finalAmount: number;
    profit: number;
    profitRate: number;
    annualizedReturn: number;
    investmentDays: number;
    tradingDays: number;
  }
): void {
  const history: OneTimeInvestmentHistory = {
    id: Date.now().toString(),
    fundName: result.fundName,
    code: request.code,
    dataSource: request.dataSource,
    startDate: request.startDate,
    endDate: request.endDate,
    amount: request.amount,
    startNav: result.startNav,
    endNav: result.endNav,
    startPrice: result.startPrice,
    endPrice: result.endPrice,
    shares: result.shares,
    finalAmount: result.finalAmount,
    profit: result.profit,
    profitRate: result.profitRate,
    annualizedReturn: result.annualizedReturn,
    investmentDays: result.investmentDays,
    tradingDays: result.tradingDays,
    queryTime: new Date().toISOString(),
  };

  // 获取现有历史记录
  const existingHistory = getOneTimeInvestmentHistory();

  // 添加新记录到开头
  const newHistory = [history, ...existingHistory];

  // 限制历史记录数量
  const limitedHistory = newHistory.slice(0, ONE_TIME_MAX_HISTORY_COUNT);

  // 保存到 localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(ONE_TIME_HISTORY_KEY, JSON.stringify(limitedHistory));
  }
}

/**
 * 获取一次性投入历史记录
 */
export function getOneTimeInvestmentHistory(): OneTimeInvestmentHistory[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const historyJson = localStorage.getItem(ONE_TIME_HISTORY_KEY);
    if (!historyJson) {
      return [];
    }
    return JSON.parse(historyJson);
  } catch (error) {
    console.error('读取一次性投入历史记录失败:', error);
    return [];
  }
}

/**
 * 清除一次性投入历史记录
 */
export function clearOneTimeInvestmentHistory(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ONE_TIME_HISTORY_KEY);
  }
}

/**
 * 删除单条一次性投入历史记录
 */
export function deleteOneTimeInvestmentHistory(id: string): void {
  const history = getOneTimeInvestmentHistory();
  const newHistory = history.filter(item => item.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(ONE_TIME_HISTORY_KEY, JSON.stringify(newHistory));
  }
}

/**
 * 格式化数据源
 */
export function formatDataSource(dataSource: 'primary' | 'secondary'): string {
  return dataSource === 'primary' ? '一级市场净值' : '二级市场价格';
}
