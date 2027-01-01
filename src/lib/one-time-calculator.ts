import type { DataSource, NavDataPoint } from '@/lib/investment-types';
import type { FundSplitInfo } from '@/lib/fund-api';

export interface LumpSumInvestmentRequest {
  code: string;
  dataSource: DataSource;
  startDate: string;
  endDate: string;
  amount: number;
}

export interface LumpSumInvestmentResult {
  fundName: string;
  dataSource: DataSource;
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
  splitRatio: number;
  splits: FundSplitInfo[];
}

/**
 * 统计区间内的交易日数量（用净值数据的天数近似）
 */
function countTradingDays(
  navData: NavDataPoint[],
  startDate: Date,
  endDate: Date
): number {
  return navData.filter((item) => {
    const navDate = new Date(item.date);
    return navDate >= startDate && navDate <= endDate;
  }).length;
}

/**
 * 年化收益率：按每年 245 个交易日折算
 */
function calculateAnnualizedReturn(
  finalAmount: number,
  amount: number,
  tradingDays: number
): number {
  if (tradingDays <= 0 || finalAmount <= 0 || amount <= 0) {
    return 0;
  }

  const TRADING_DAYS_PER_YEAR = 245;
  return (Math.pow(finalAmount / amount, TRADING_DAYS_PER_YEAR / tradingDays) - 1) * 100;
}

export interface LumpSumOptions {
  /**
   * 起点取「开始日期当日或之前」的最后一个净值，而不是「当日或之后」的第一个。
   * 用于环比分析：以上一期期末收盘为基准，使各期首尾衔接、不遗漏跨期跳空。
   */
  startFromPreviousClose?: boolean;
}

/**
 * 找出日期不晚于给定日期的最后一个净值
 */
function findLastOnOrBefore(
  navData: NavDataPoint[],
  date: Date
): NavDataPoint | undefined {
  let best: NavDataPoint | undefined;
  let bestTime = Number.NEGATIVE_INFINITY;

  for (const item of navData) {
    const time = new Date(item.date).getTime();
    if (time <= date.getTime() && time > bestTime) {
      best = item;
      bestTime = time;
    }
  }

  return best;
}

/**
 * 一次性投入收益计算（纯函数）
 *
 * 在开始日期按当日净值买入，持有到结束日期，按结束日期净值估值。
 * 浏览器环境无法读取分红拆分页面，拆分系数固定为 1。
 */
export function calculateLumpSumInvestment(
  request: LumpSumInvestmentRequest,
  navData: NavDataPoint[],
  fundName?: string,
  options?: LumpSumOptions
): LumpSumInvestmentResult {
  const { code, dataSource, startDate, endDate, amount } = request;

  if (navData.length === 0) {
    throw new Error('无法获取净值数据，请检查基金代码和日期范围');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  const startNavData = options?.startFromPreviousClose
    ? findLastOnOrBefore(navData, start) ??
      navData.find((item) => new Date(item.date) >= start)
    : navData.find((item) => new Date(item.date) >= start);

  const endNavData = navData.reduce((prev, curr) => {
    const currDate = new Date(curr.date);
    const prevDate = new Date(prev.date);
    return currDate <= end && currDate >= prevDate ? curr : prev;
  });

  if (!startNavData) {
    throw new Error(`无法找到开始日期 ${startDate} 之后或当天的净值数据，请选择更晚的日期`);
  }

  if (!endNavData) {
    throw new Error(`无法找到结束日期 ${endDate} 之前或当天的净值数据，请选择更早的日期`);
  }

  const startNavDate = new Date(startNavData.date);
  const endNavDate = new Date(endNavData.date);

  if (startNavDate >= endNavDate) {
    throw new Error(
      `净值数据不足：开始日期净值 (${startNavData.date}) 晚于或等于结束日期净值 (${endNavData.date})，请扩大日期范围`
    );
  }

  const startNav = startNavData.nav;
  const endNav = endNavData.nav;
  const shares = amount / startNav;
  const splitRatio = 1;
  const adjustedShares = shares * splitRatio;
  const finalAmount = adjustedShares * endNav;
  const profit = finalAmount - amount;
  const profitRate = (profit / amount) * 100;
  const tradingDays = countTradingDays(navData, startNavDate, endNavDate);

  const oneDay = 24 * 60 * 60 * 1000;
  const investmentDays = Math.floor((endNavDate.getTime() - startNavDate.getTime()) / oneDay);

  return {
    fundName: fundName || `基金 ${code}`,
    dataSource,
    amount,
    startNav,
    endNav,
    startPrice: startNavData.price,
    endPrice: endNavData.price,
    shares,
    adjustedShares,
    finalAmount,
    profit,
    profitRate,
    annualizedReturn: calculateAnnualizedReturn(finalAmount, amount, tradingDays),
    investmentDays,
    tradingDays,
    splitRatio,
    splits: [],
  };
}
