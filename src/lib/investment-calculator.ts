import {
  InvestmentCalculatorRequest,
  InvestmentCalculatorResult,
  InvestmentDetail,
  InvestmentFrequency,
  NavDataPoint,
} from './investment-types';
import { FundSplitInfo, calculateCumulativeSplitRatio } from './fund-api';

/**
 * 生成投资日期列表
 */
function generateInvestmentDates(
  startDate: string,
  endDate: string,
  frequency: InvestmentFrequency,
  navData: NavDataPoint[],
  weekday?: number,
  monthDay?: number
): string[] {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (frequency === 'daily') {
    // 每日定投：仅在每个交易日执行，跳过周末和节假日
    let current = new Date(startDate);
    while (current <= end) {
      // 跳过周末
      const dayOfWeek = current.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        // 检查是否是交易日（有净值数据）
        const dateStr = current.toISOString().split('T')[0];
        if (navData.some(d => d.date === dateStr)) {
          dates.push(dateStr);
        }
      }
      current.setDate(current.getDate() + 1);
    }
  } else if (frequency === 'weekly') {
    // 每周定投：每周的指定星期几（如周一）
    // 每周都从指定星期几开始，如果那天不是交易日，顺延到下一个交易日
    // 下一周依然从指定星期几开始计算，不要累积顺延

    const targetWeekday = weekday || 1; // 默认周一

    // 计算有多少周
    const daysDiff = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(daysDiff / 7);

    for (let week = 0; week <= weeks; week++) {
      // 计算第周的目标日期
      const targetDate = new Date(start);
      targetDate.setDate(start.getDate() + week * 7);

      // 调整到指定星期几
      const currentWeekday = targetDate.getDay();
      let daysToAdd = (targetWeekday - currentWeekday + 7) % 7;
      targetDate.setDate(targetDate.getDate() + daysToAdd);

      // 检查是否超出结束日期
      if (targetDate > end) {
        break;
      }

      dates.push(targetDate.toISOString().split('T')[0]);
    }
  } else if (frequency === 'monthly') {
    // 每月定投：每月的指定日期（1-28号）
    // 每月都从指定日期开始，如果那天不是交易日，顺延到下一个交易日
    // 下一个月依然从指定日期开始计算，不要累积顺延

    const targetDay = monthDay || 1; // 默认每月1号

    // 计算有多少个月
    const startYear = start.getFullYear();
    const startMonth = start.getMonth();
    const endYear = end.getFullYear();
    const endMonth = end.getMonth();

    const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth);

    for (let monthOffset = 0; monthOffset <= totalMonths; monthOffset++) {
      // 计算该月的目标日期
      const targetYear = startYear + Math.floor((startMonth + monthOffset) / 12);
      const targetMonth = (startMonth + monthOffset) % 12;

      // 获取该月的最大天数
      const maxDayInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();

      // 如果目标日期超过该月的最大天数，取该月的最后一天
      const actualDay = Math.min(targetDay, maxDayInMonth);

      const targetDate = new Date(Date.UTC(targetYear, targetMonth, actualDay));

      // 检查是否超出结束日期
      if (targetDate > end) {
        break;
      }

      dates.push(targetDate.toISOString().split('T')[0]);
    }
  }

  return dates;
}

/**
 * 判断一个日期是否是交易日（非周末且有净值数据）
 */
function isTradingDay(date: Date, navData: NavDataPoint[]): boolean {
  const dayOfWeek = date.getDay();
  // 0 = 周日, 6 = 周六，非交易日
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return false;
  }

  // 检查该日期是否有净值数据
  const dateStr = date.toISOString().split('T')[0];
  return navData.some(d => d.date === dateStr);
}

/**
 * 查找下一个交易日
 */
function findNextTradingDay(date: Date, navData: NavDataPoint[]): Date {
  let nextDate = new Date(date);
  // 最多往后查找10天，避免死循环
  for (let i = 0; i < 10; i++) {
    nextDate.setDate(nextDate.getDate() + 1);
    if (isTradingDay(nextDate, navData)) {
      return nextDate;
    }
  }
  return nextDate;
}

/**
 * 查找最接近指定日期的净值数据
 */
function findClosestNavData(date: string, navData: NavDataPoint[]): NavDataPoint | null {
  if (!navData || navData.length === 0) {
    return null;
  }

  // 先尝试精确匹配
  const exactMatch = navData.find(d => d.date === date);
  if (exactMatch) {
    return exactMatch;
  }

  // 没有精确匹配，找最近的
  const targetDate = new Date(date);
  let closest = navData[0];
  let minDiff = Math.abs(new Date(closest.date).getTime() - targetDate.getTime());

  for (let i = 1; i < navData.length; i++) {
    const diff = Math.abs(new Date(navData[i].date).getTime() - targetDate.getTime());
    if (diff < minDiff) {
      minDiff = diff;
      closest = navData[i];
    }
  }

  // 如果日期差距太大（超过7天），认为数据不可用
  if (minDiff > 7 * 24 * 60 * 60 * 1000) {
    return null;
  }

  return closest;
}

/**
 * 查找最接近指定日期的净值（仅返回nav数值）
 */
function findClosestNav(date: string, navData: NavDataPoint[]): number | null {
  const navPoint = findClosestNavData(date, navData);
  return navPoint?.nav || null;
}

/**
 * 计算定投收益
 */
export function calculateInvestment(
  request: InvestmentCalculatorRequest,
  navData: NavDataPoint[],
  fundName?: string,
  splits?: FundSplitInfo[]
): InvestmentCalculatorResult {
  const { code, dataSource, frequency, weekday, monthDay, startDate, endDate, amount } = request;

  // 生成投资日期列表
  const investmentDates = generateInvestmentDates(startDate, endDate, frequency, navData, weekday, monthDay);

  // 获取期末净值（使用最后一个有效日期）
  const endNav = findClosestNav(endDate, navData);
  if (!endNav) {
    throw new Error('无法获取期末净值数据');
  }

  // 计算每一期的投资明细
  const details: InvestmentDetail[] = [];
  let totalPrincipal = 0;
  let premiumRateSum = 0; // 用于计算平均溢价率
  let premiumRateCount = 0; // 溢价率计数

  for (const dateStr of investmentDates) {
    let currentDate = new Date(dateStr);
    let date = dateStr;

    // 对于每周和每月定投，如果当前日期不是交易日，顺延到下一个交易日
    if (frequency !== 'daily' && !isTradingDay(currentDate, navData)) {
      currentDate = findNextTradingDay(currentDate, navData);
      date = currentDate.toISOString().split('T')[0];

      // 检查顺延后的日期是否超出投资周期
      const end = new Date(endDate);
      if (currentDate > end) {
        // 超出投资周期，跳过该期
        continue;
      }
    }

    const navPoint = findClosestNavData(date, navData);
    if (!navPoint) {
      // 如果找不到净值数据，跳过该期
      continue;
    }

    const nav = navPoint.nav;
    const shares = amount / nav;

    // 计算从购买日期到结束日期的累计分拆系数
    const cumulativeSplitRatio = splits && splits.length > 0
      ? calculateCumulativeSplitRatio(splits, date, endDate)
      : 1.0;

    // 应用分拆系数到期末价值
    const adjustedShares = shares * cumulativeSplitRatio;
    const endValue = adjustedShares * endNav;
    const profit = endValue - amount;

    // 构建投资明细，包含溢价率信息（如果有的话）
    const detail: InvestmentDetail = {
      date,
      amount,
      nav,
      shares,
      endNav,
      endValue,
      profit,
    };

    // 如果是二级市场数据，添加溢价率相关信息
    if (dataSource === 'secondary') {
      if (navPoint.primaryNav !== undefined) {
        detail.primaryNav = navPoint.primaryNav;
      }
      if (navPoint.price !== undefined) {
        detail.price = navPoint.price;
      }
      if (navPoint.premiumRate !== undefined) {
        detail.premiumRate = navPoint.premiumRate;
        premiumRateSum += navPoint.premiumRate;
        premiumRateCount++;
      }
    }

    details.push(detail);
    totalPrincipal += amount;
  }

  // 计算汇总数据
  const totalAssets = details.reduce((sum, d) => sum + d.endValue, 0);
  const totalProfit = totalAssets - totalPrincipal;
  const profitRate = totalPrincipal > 0 ? (totalProfit / totalPrincipal) * 100 : 0;

  // 计算平均溢价率
  const averagePremiumRate = premiumRateCount > 0 ? premiumRateSum / premiumRateCount : undefined;

  // 计算投资天数（包含开始和结束日期）
  const start = new Date(startDate);
  const end = new Date(endDate);
  const investmentDuration = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  // 计算年化收益率
  let annualizedReturn = 0;
  if (totalPrincipal > 0 && investmentDuration > 0 && profitRate > 0) {
    // 年化收益率 = (期末总资产 / 总本金)^(365/投资天数) - 1
    const years = investmentDuration / 365;
    annualizedReturn = (Math.pow(totalAssets / totalPrincipal, 1 / years) - 1) * 100;
  } else if (profitRate < 0) {
    // 负收益也需要计算年化
    const years = investmentDuration / 365;
    annualizedReturn = (Math.pow(totalAssets / totalPrincipal, 1 / years) - 1) * 100;
  }

  // 获取基金名称
  const actualFundName = fundName || FUND_REAL_DATA[code]?.name || `基金 ${code}`;

  return {
    fundName: actualFundName,
    dataSource,
    totalPrincipal,
    totalAssets,
    totalProfit,
    annualizedReturn,
    investmentCount: details.length,
    investmentDuration,
    profitRate,
    averagePremiumRate,
    details,
  };
}

/**
 * 基金真实数据映射（用于演示）
 * 这些参数基于基金的历史特征设置，使模拟数据更接近真实表现
 */
const FUND_REAL_DATA: Record<string, { startNav: number; trend: number; volatility: number; avgNav: number; name: string }> = {
  '159501': { startNav: 1.2, trend: 0.0003, volatility: 0.015, avgNav: 1.25, name: '深证红利ETF' },
  '000001': { startNav: 1.0, trend: 0.0002, volatility: 0.018, avgNav: 1.1, name: '华夏成长' },
  '110022': { startNav: 1.1, trend: 0.00025, volatility: 0.016, avgNav: 1.18, name: '易方达消费' },
  '510300': { startNav: 0.8, trend: 0.00015, volatility: 0.02, avgNav: 0.9, name: '沪深300ETF' },
  '510500': { startNav: 0.7, trend: 0.00018, volatility: 0.022, avgNav: 0.75, name: '中证500ETF' },
  '159915': { startNav: 1.5, trend: 0.00035, volatility: 0.014, avgNav: 1.6, name: '创业板ETF' },
  '000961': { startNav: 2.0, trend: 0.0004, volatility: 0.019, avgNav: 2.2, name: '天弘沪深300' },
  '161725': { startNav: 1.3, trend: 0.00028, volatility: 0.021, avgNav: 1.35, name: '招商中证白酒' },
};

/**
 * 生成更真实的模拟历史净值数据
 */
export function generateMockNavData(
  startDate: string,
  endDate: string,
  code: string = ''
): NavDataPoint[] {
  const navData: NavDataPoint[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  // 根据基金代码获取参数，如果没有则使用默认值
  const fundParams = FUND_REAL_DATA[code] || {
    startNav: 1.0,
    trend: 0.0002,
    volatility: 0.017,
    avgNav: 1.1
  };

  let currentNav = fundParams.startNav;
  let currentDate = new Date(start);

  // 使用布朗运动模型生成更平滑的净值曲线
  let momentum = 0; // 动量因子，模拟市场惯性

  while (currentDate <= end) {
    // 基础趋势（长期上涨/下跌）
    const trendComponent = fundParams.trend;

    // 随机波动（日间波动）
    const randomComponent = (Math.random() - 0.5) * fundParams.volatility;

    // 动量因子（前几天的涨跌会影响当天）
    momentum = momentum * 0.7 + randomComponent * 0.3;

    // 均值回归（净值会在平均值附近波动）
    const meanReversion = (fundParams.avgNav - currentNav) * 0.001;

    // 综合变化率
    const totalChange = trendComponent + randomComponent + momentum + meanReversion;

    // 更新净值
    currentNav = currentNav * (1 + totalChange);

    // 确保净值在合理范围内（0.3 - 5.0）
    currentNav = Math.max(0.3, Math.min(5.0, currentNav));

    navData.push({
      date: currentDate.toISOString().split('T')[0],
      nav: Math.round(currentNav * 1000) / 1000, // 保留3位小数
    });

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return navData;
}
