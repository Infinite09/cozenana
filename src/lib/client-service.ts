/**
 * 浏览器版计算服务：替换原来的 /api/* 路由
 * 在客户端取数 + 复用纯函数计算器完成全部计算
 */

import {
  ComparisonCalculatorRequest,
  ComparisonResult,
  FundCompareRequest,
  FundCompareResult,
  FundCompareSeries,
  InvestmentCalculatorRequest,
  InvestmentCalculatorResult,
  NavDataPoint,
} from '@/lib/investment-types';
import type { FundSplitInfo } from '@/lib/fund-api';
import { convertToNavData } from '@/lib/fund-api';
import { calculateInvestment } from '@/lib/investment-calculator';
import { calculateComparisonInvestment } from '@/lib/comparison-calculator';
import { calculateLumpSumInvestment } from '@/lib/one-time-calculator';
import {
  getFundInfoClient,
  getFundNavDataClient,
  getNavDataForRequest,
} from '@/lib/fund-api-client';

export interface OneTimeInvestmentRequest {
  code: string;
  dataSource: 'primary' | 'secondary';
  startDate: string;
  endDate: string;
  amount: number;
}

export interface OneTimeInvestmentResult {
  fundName: string;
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
  splitRatio: number;
  splits: FundSplitInfo[];
}

function getDaysBeforeDate(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function assertDateRange(startDate: string, endDate: string) {
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new Error('日期格式不正确，请使用 YYYY-MM-DD 格式');
  }

  if (start >= end) {
    throw new Error('开始日期必须早于结束日期');
  }
}

/**
 * 定投计算（原 /api/calculate）
 */
export async function calculateInvestmentClient(
  request: InvestmentCalculatorRequest
): Promise<InvestmentCalculatorResult> {
  const { code, dataSource, frequency, startDate, endDate, amount } = request;

  if (!code || !frequency || !startDate || !endDate || !amount) {
    throw new Error('缺少必要参数: code, frequency, startDate, endDate, amount');
  }

  assertDateRange(startDate, endDate);

  if (!['daily', 'weekly', 'monthly'].includes(frequency)) {
    throw new Error('定投频率必须是 daily, weekly 或 monthly');
  }

  if (amount <= 0) {
    throw new Error('每期投入金额必须大于0');
  }

  const body: InvestmentCalculatorRequest = { ...request, dataSource: dataSource || 'primary' };
  let navData: NavDataPoint[] = [];
  let fundName: string | undefined;

  try {
    const fundInfo = await getFundInfoClient(code);
    if (fundInfo) {
      fundName = fundInfo.name;
    }

    const result = await getNavDataForRequest(
      code,
      body.dataSource,
      startDate,
      endDate,
      getDaysBeforeDate(startDate, 30)
    );
    navData = result.navData;

    if (navData.length === 0) {
      throw new Error('该基金在指定时间范围内没有净值数据');
    }
  } catch (error) {
    // 二级市场数据获取失败时降级到一级市场
    if (body.dataSource === 'secondary') {
      try {
        const primaryData = await getFundNavDataClient(code, startDate, endDate);
        navData = convertToNavData(primaryData, 'primary');
        body.dataSource = 'primary';
      } catch {
        throw new Error(`获取基金数据失败: ${(error as Error).message}`);
      }
    } else {
      throw new Error(`获取基金数据失败: ${(error as Error).message}`);
    }
  }

  const result = calculateInvestment(body, navData, fundName, []);

  if (result.dataSource === 'secondary') {
    result.premiumRateSeries = navData
      .filter((point) => point.premiumRate !== undefined)
      .map((point) => ({
        date: point.date,
        premiumRate: point.premiumRate as number,
        price: point.price,
        primaryNav: point.primaryNav,
      }))
      .filter((point) => point.date >= startDate && point.date <= endDate)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  return result;
}

/**
 * 一次性投入收益计算（原 /api/one-time-investment）
 */
export async function calculateOneTimeClient(
  request: OneTimeInvestmentRequest
): Promise<OneTimeInvestmentResult> {
  const { code, dataSource, startDate, endDate, amount } = request;

  if (!code || !startDate || !endDate || !amount) {
    throw new Error('缺少必要参数: code, startDate, endDate, amount');
  }

  assertDateRange(startDate, endDate);

  if (amount <= 0) {
    throw new Error('投入金额必须大于 0');
  }

  const fundInfo = await getFundInfoClient(code);
  const fundName = fundInfo?.name || `基金 ${code}`;

  let navData: NavDataPoint[] = [];
  let actualDataSource: 'primary' | 'secondary' = dataSource;

  if (dataSource === 'secondary') {
    try {
      const result = await getNavDataForRequest(code, 'secondary', startDate, endDate);
      navData = result.navData;
      if (navData.length > 0 && navData[0].price !== undefined) {
        actualDataSource = 'secondary';
      }
    } catch {
      const primaryData = await getFundNavDataClient(code, startDate, endDate);
      navData = convertToNavData(primaryData, 'primary');
      actualDataSource = 'primary';
    }
  } else {
    const primaryData = await getFundNavDataClient(code, startDate, endDate);
    navData = convertToNavData(primaryData, 'primary');
  }

  if (navData.length === 0) {
    throw new Error('无法获取净值数据，请检查基金代码和日期范围');
  }

  return calculateLumpSumInvestment(
    { code, dataSource: actualDataSource, startDate, endDate, amount },
    navData,
    fundName
  );
}

/**
 * 环比分析（原 /api/comparison）
 */
export async function calculateComparisonClient(
  request: ComparisonCalculatorRequest
): Promise<ComparisonResult> {
  const { code, dataSource, frequency, startDate, endDate, amount, comparisonType } = request;

  if (!code || !frequency || !startDate || !endDate || !amount || !comparisonType) {
    throw new Error(
      '缺少必要参数: code, frequency, startDate, endDate, amount, comparisonType'
    );
  }

  assertDateRange(startDate, endDate);

  if (!['daily', 'weekly', 'monthly'].includes(frequency)) {
    throw new Error('定投频率必须是 daily, weekly 或 monthly');
  }

  if (!['weekly', 'monthly', 'yearly'].includes(comparisonType)) {
    throw new Error('环比类型必须是 weekly, monthly 或 yearly');
  }

  if (amount <= 0) {
    throw new Error('每期投入金额必须大于0');
  }

  const body: ComparisonCalculatorRequest = {
    ...request,
    dataSource: dataSource || 'primary',
  };
  let navData: NavDataPoint[] = [];
  let fundName: string | undefined;

  try {
    const fundInfo = await getFundInfoClient(code);
    if (fundInfo) {
      fundName = fundInfo.name;
    }

    // 一次性投入以「上一期期末收盘」为基准，取数范围需向前多取一段时间
    const fetchStartDate = getDaysBeforeDate(startDate, 30);

    const result = await getNavDataForRequest(
      code,
      body.dataSource,
      fetchStartDate,
      endDate
    );
    navData = result.navData;

    if (navData.length === 0) {
      throw new Error('该基金在指定时间范围内没有净值数据');
    }
  } catch (error) {
    if (body.dataSource === 'secondary') {
      try {
        const primaryData = await getFundNavDataClient(
          code,
          getDaysBeforeDate(startDate, 30),
          endDate
        );
        navData = convertToNavData(primaryData, 'primary');
        body.dataSource = 'primary';
      } catch {
        throw new Error(`获取基金数据失败: ${(error as Error).message}`);
      }
    } else {
      throw new Error(`获取基金数据失败: ${(error as Error).message}`);
    }
  }

  return calculateComparisonInvestment(body, navData, fundName);
}

/**
 * 双基金净值对比（原 /api/fund-compare）
 */
export async function compareFundsClient(
  request: FundCompareRequest
): Promise<FundCompareResult> {
  const { codes, startDate, endDate } = request;

  if (!Array.isArray(codes) || codes.length !== 2) {
    throw new Error('请提供 2 个基金代码');
  }

  const [codeA, codeB] = codes;

  if (!/^\d{6}$/.test(codeA) || !/^\d{6}$/.test(codeB)) {
    throw new Error('基金代码必须为 6 位数字');
  }

  if (codeA === codeB) {
    throw new Error('两个基金代码不能相同');
  }

  if (!startDate || !endDate) {
    throw new Error('缺少必要参数: startDate, endDate');
  }

  assertDateRange(startDate, endDate);

  const getSeries = async (code: string): Promise<FundCompareSeries> => {
    const [fundInfo, navData] = await Promise.all([
      getFundInfoClient(code),
      getFundNavDataClient(code, startDate, endDate),
    ]);

    return {
      code,
      name: fundInfo?.name || code,
      points: convertToNavData(navData, 'primary').map((point) => ({
        date: point.date,
        nav: point.nav,
      })),
    };
  };

  const [seriesA, seriesB] = await Promise.all([getSeries(codeA), getSeries(codeB)]);

  return {
    startDate,
    endDate,
    funds: [seriesA, seriesB],
  };
}
