import {
  ComparisonCalculatorRequest,
  ComparisonResult,
  ComparisonPeriodResult,
  InvestmentCalculatorRequest,
  InvestmentCalculatorResult,
  NavDataPoint,
} from './investment-types';
import { calculateInvestment } from './investment-calculator';
import { calculateLumpSumInvestment } from './one-time-calculator';

/**
 * 将时间范围按照指定的周期类型划分为多个时间段
 */
function divideTimeRange(
  startDate: string,
  endDate: string,
  comparisonType: 'weekly' | 'monthly' | 'yearly'
): Array<{ startDate: string; endDate: string }> {
  const periods: Array<{ startDate: string; endDate: string }> = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (comparisonType === 'yearly') {
    // 按自然年划分：从开始年份的1月1日开始，每个自然年为一个周期
    const startYear = start.getFullYear();
    const endYear = end.getFullYear();

    for (let year = startYear; year <= endYear; year++) {
      const periodStartStr = `${year}-01-01`;
      const periodEndStr = `${year}-12-31`;

      // 确保不超过整体时间范围
      const actualStart = periodStartStr < startDate ? startDate : periodStartStr;
      const actualEnd = periodEndStr > endDate ? endDate : periodEndStr;

      periods.push({
        startDate: actualStart,
        endDate: actualEnd,
      });
    }
  } else if (comparisonType === 'weekly') {
    // 按周划分：从开始日期开始，每7天为一个周期（包含开始和结束日期）
    let currentStart = new Date(start);
    while (currentStart < end) {
      const currentEnd = new Date(currentStart);
      currentEnd.setDate(currentEnd.getDate() + 6);

      // 确保不超过结束日期
      const actualEnd = currentEnd > end ? new Date(end) : currentEnd;

      periods.push({
        startDate: currentStart.toISOString().split('T')[0],
        endDate: actualEnd.toISOString().split('T')[0],
      });

      // 移动到下一个周期的开始日期（上一个周期的结束日期+1天）
      const nextStart = new Date(actualEnd);
      nextStart.setDate(nextStart.getDate() + 1);
      currentStart = nextStart;
    }
  } else {
    // 按月划分：从开始日期开始，每个月为一个周期
    let currentStart = new Date(start);
    while (currentStart < end) {
      const currentEnd = new Date(currentStart);
      // 设置为同一天的下一个月
      currentEnd.setMonth(currentEnd.getMonth() + 1);
      currentEnd.setDate(currentEnd.getDate() - 1);

      // 确保不超过结束日期
      const actualEnd = currentEnd > end ? new Date(end) : currentEnd;

      periods.push({
        startDate: currentStart.toISOString().split('T')[0],
        endDate: actualEnd.toISOString().split('T')[0],
      });

      // 移动到下一个周期的开始日期（上一个周期的结束日期+1天）
      const nextStart = new Date(actualEnd);
      nextStart.setDate(nextStart.getDate() + 1);
      currentStart = nextStart;
    }
  }

  return periods;
}

/**
 * 计算环比定投收益
 */
export function calculateComparisonInvestment(
  request: ComparisonCalculatorRequest,
  navData: NavDataPoint[],
  fundName?: string
): ComparisonResult {
  const { code, dataSource, frequency, weekday, monthDay, startDate, endDate, amount, comparisonType } = request;
  const investmentMode = request.investmentMode ?? 'recurring';

  // 将时间范围按照周期类型划分
  const timePeriods = divideTimeRange(startDate, endDate, comparisonType);

  // 对每个时间段分别计算收益
  const periods: ComparisonPeriodResult[] = [];

  for (const period of timePeriods) {
    try {
      // 一次性投入：每期期初买入一笔，持有到该期结束
      if (investmentMode === 'lumpSum') {
        const lumpSum = calculateLumpSumInvestment(
          {
            code,
            dataSource,
            startDate: period.startDate,
            endDate: period.endDate,
            amount,
          },
          navData,
          fundName,
          { startFromPreviousClose: true }
        );

        periods.push({
          fundName: lumpSum.fundName,
          code,
          dataSource,
          frequency,
          investmentMode,
          periodStartDate: period.startDate,
          periodEndDate: period.endDate,
          amount,
          totalPrincipal: lumpSum.amount,
          totalProfit: lumpSum.profit,
          profitRate: lumpSum.profitRate,
          annualizedReturn: lumpSum.annualizedReturn,
          investmentCount: 1,
          investmentDuration: lumpSum.investmentDays + 1,
        });
        continue;
      }

      // 构建单个周期的计算请求
      const periodRequest: InvestmentCalculatorRequest = {
        code,
        dataSource,
        frequency,
        weekday,
        monthDay,
        startDate: period.startDate,
        endDate: period.endDate,
        amount,
      };

      // 计算该周期的定投收益
      const result: InvestmentCalculatorResult = calculateInvestment(periodRequest, navData, fundName);

      // 转换为环比结果格式
      periods.push({
        fundName: result.fundName,
        code,
        dataSource,
        frequency,
        investmentMode,
        periodStartDate: period.startDate,
        periodEndDate: period.endDate,
        amount,
        totalPrincipal: result.totalPrincipal,
        totalProfit: result.totalProfit,
        profitRate: result.profitRate,
        annualizedReturn: result.annualizedReturn,
        investmentCount: result.investmentCount,
        investmentDuration: result.investmentDuration,
        averagePremiumRate: result.averagePremiumRate,
      });
    } catch (error) {
      // 如果某个周期计算失败（例如没有净值数据），跳过该周期
      console.error(`计算周期 ${period.startDate} - ${period.endDate} 失败:`, error);
    }
  }

  // 返回整体结果
  return {
    fundName: fundName || periods[0]?.fundName,
    code,
    dataSource,
    frequency,
    investmentMode,
    startDate,
    endDate,
    amount,
    comparisonType,
    periods,
  };
}
