/**
 * 浏览器版基金数据接口
 *
 * 与原服务端 fund-api.ts 的区别：
 * - 净值数据优先通过 <script> 加载天天基金 pingzhongdata（一次拿全量历史，不受 CORS 限制）
 * - 失败时回退到 JSONP 方式调用 f10/lsjz 接口
 * - 二级市场 K 线接口支持 CORS，可直接 fetch
 * - 基金档案/分红拆分页面无法跨域读取，拆分信息固定返回空数组
 */

import type { DataSource, NavDataPoint } from '@/lib/investment-types';
import type { EastMoneyNavData, SecondaryMarketData } from '@/lib/fund-api';
import { convertToNavData } from '@/lib/fund-api';

export interface ClientFundInfo {
  code: string;
  name: string;
  type: string;
}

interface FundHistory {
  name: string;
  data: EastMoneyNavData[];
}

const historyCache = new Map<string, Promise<FundHistory>>();

// pingzhongdata 使用全局变量，多个 <script> 并发加载会互相覆盖，这里串行执行
let scriptQueue: Promise<void> = Promise.resolve();

/**
 * 时间戳转北京时间日期字符串（pingzhongdata 的 x 为北京时间当日 0 点的时间戳）
 */
function toBeijingDate(timestamp: number): string {
  const beijing = new Date(timestamp + 8 * 60 * 60 * 1000);
  return beijing.toISOString().slice(0, 10);
}

/**
 * 通过 script 标签加载 pingzhongdata，拿到基金名称和全量净值历史
 */
function loadPingzhongdata(code: string): Promise<FundHistory> {
  const task = scriptQueue.then(
    () =>
      new Promise<FundHistory>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `https://fund.eastmoney.com/pingzhongdata/${code}.js`;
        script.async = true;

        const cleanup = () => {
          script.remove();
          clearTimeout(timer);
        };

        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error('加载基金数据超时'));
        }, 20000);

        script.onload = () => {
          const win = window as unknown as {
            fS_name?: string;
            Data_netWorthTrend?: Array<{ x: number; y: number; equityReturn?: number }>;
          };
          const trend = win.Data_netWorthTrend;
          const name = win.fS_name;

          if (!Array.isArray(trend) || trend.length === 0) {
            cleanup();
            reject(new Error('基金数据格式异常'));
            return;
          }

          const data: EastMoneyNavData[] = trend
            .filter((item) => item && typeof item.x === 'number' && typeof item.y === 'number')
            .map((item) => ({
              date: toBeijingDate(item.x),
              nav: item.y,
              accumulationNav: item.y,
              dailyGrowthRate: String(item.equityReturn ?? 0),
            }))
            .sort((a, b) => a.date.localeCompare(b.date));

          cleanup();
          resolve({ name: name || code, data });
        };

        script.onerror = () => {
          cleanup();
          reject(new Error('加载基金数据失败'));
        };

        document.head.appendChild(script);
      })
  );

  scriptQueue = task.then(
    () => undefined,
    () => undefined
  );

  return task;
}

/**
 * 获取基金全量历史（带缓存）
 */
export function getFundHistory(code: string): Promise<FundHistory> {
  const cached = historyCache.get(code);
  if (cached) {
    return cached;
  }

  const task = loadPingzhongdata(code);
  historyCache.set(code, task);
  task.catch(() => {
    historyCache.delete(code);
  });

  return task;
}

/**
 * JSONP 请求封装
 */
let jsonpCounter = 0;

function jsonp<T>(url: string, timeout = 30000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const callbackName = `__emJsonp_${Date.now()}_${jsonpCounter++}`;
    const script = document.createElement('script');

    const cleanup = () => {
      delete (window as unknown as Record<string, unknown>)[callbackName];
      script.remove();
      clearTimeout(timer);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('请求超时'));
    }, timeout);

    (window as unknown as Record<string, unknown>)[callbackName] = (data: T) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('网络请求失败'));
    };

    script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${callbackName}`;
    document.head.appendChild(script);
  });
}

interface LsjzResponse {
  TotalCount?: number;
  Data?: {
    LSJZList?: Array<{
      FSRQ?: string;
      DWJZ?: string;
      LJJZ?: string;
      JZZZL?: string;
    }>;
  };
}

/**
 * 回退方案：JSONP 分页获取净值
 */
async function fetchLsjzRange(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<EastMoneyNavData[]> {
  const baseUrl = 'https://api.fund.eastmoney.com/f10/lsjz';
  const pageSize = 20;
  const all: EastMoneyNavData[] = [];
  let pageIndex = 1;

  while (pageIndex <= 500) {
    const params = new URLSearchParams({
      fundCode,
      pageIndex: String(pageIndex),
      pageSize: String(pageSize),
      startDate,
      endDate,
      _: String(Date.now()),
    });

    const result = await jsonp<LsjzResponse>(`${baseUrl}?${params.toString()}`);
    const list = result?.Data?.LSJZList;

    if (!Array.isArray(list) || list.length === 0) {
      break;
    }

    for (const item of list) {
      all.push({
        date: item.FSRQ || '',
        nav: parseFloat(item.DWJZ || '0'),
        accumulationNav: parseFloat(item.LJJZ || '0'),
        dailyGrowthRate: item.JZZZL || '0',
      });
    }

    const totalCount = result?.TotalCount ?? 0;
    if ((totalCount > 0 && all.length >= totalCount) || list.length < pageSize) {
      break;
    }

    pageIndex++;
  }

  if (all.length === 0) {
    throw new Error('在指定时间范围内未找到该基金的历史数据');
  }

  return all.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 获取基金历史净值（浏览器版）
 */
export async function getFundNavDataClient(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<EastMoneyNavData[]> {
  try {
    const history = await getFundHistory(fundCode);
    const inRange = history.data.filter(
      (item) => item.date >= startDate && item.date <= endDate
    );

    if (inRange.length > 0) {
      return inRange;
    }

    // 区间内没有数据时，用 lsjz 接口再确认一次（例如 pingzhongdata 未及时更新）
    return await fetchLsjzRange(fundCode, startDate, endDate);
  } catch {
    return await fetchLsjzRange(fundCode, startDate, endDate);
  }
}

/**
 * 获取基金基本信息（浏览器版）
 */
export async function getFundInfoClient(fundCode: string): Promise<ClientFundInfo | null> {
  try {
    const history = await getFundHistory(fundCode);
    return {
      code: fundCode,
      name: history.name.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim(),
      type: '未知',
    };
  } catch {
    return null;
  }
}

/**
 * 获取 ETF 二级市场交易数据（东方财富 K 线接口，支持跨域）
 */
export async function getSecondaryMarketDataClient(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<SecondaryMarketData[]> {
  const baseUrl = 'https://push2his.eastmoney.com/api/qt/stock/kline/get';
  const market = fundCode.startsWith('51') || fundCode.startsWith('56') ? '1' : '0';

  const params = new URLSearchParams({
    secid: `${market}.${fundCode}`,
    fields1: 'f1,f2,f3,f4,f5,f6',
    fields2: 'f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61',
    klt: '101',
    fqt: '1',
    beg: startDate.replace(/-/g, ''),
    end: endDate.replace(/-/g, ''),
    ut: 'fa5fd1943c7be3880fc48f9b4e65a4b1',
    _: String(Date.now()),
  });

  const response = await fetch(`${baseUrl}?${params.toString()}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`获取二级市场数据失败: HTTP ${response.status}`);
  }

  const result = await response.json();
  const klines = result?.data?.klines;

  if (!Array.isArray(klines) || klines.length === 0) {
    throw new Error('二级市场数据格式异常');
  }

  const secondaryData: SecondaryMarketData[] = klines.map((line: string) => {
    const parts = line.split(',');
    return {
      date: parts[0],
      price: parseFloat(parts[2]),
      volume: parseFloat(parts[5]) || 0,
      amount: parseFloat(parts[6]) || 0,
    };
  });

  return secondaryData.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 浏览器版数据源组装：与 /api/calculate 中的取数逻辑保持一致
 */
export async function getNavDataForRequest(
  code: string,
  dataSource: DataSource,
  startDate: string,
  endDate: string,
  primaryStartDate = startDate
): Promise<{ navData: NavDataPoint[]; actualDataSource: DataSource }> {
  if (dataSource === 'secondary') {
    const primaryData = await getFundNavDataClient(code, primaryStartDate, endDate);
    const secondaryData = await getSecondaryMarketDataClient(code, startDate, endDate);
    return {
      navData: mergePrimaryAndSecondary(convertToNavData(primaryData, 'primary'), secondaryData),
      actualDataSource: 'secondary',
    };
  }

  const primaryData = await getFundNavDataClient(code, startDate, endDate);
  return {
    navData: convertToNavData(primaryData, 'primary'),
    actualDataSource: 'primary',
  };
}

/**
 * 合并一级市场净值与二级市场价格并计算溢价率
 */
export function mergePrimaryAndSecondary(
  primaryData: NavDataPoint[],
  secondaryData: SecondaryMarketData[]
): NavDataPoint[] {
  const merged: NavDataPoint[] = [];

  for (const item of secondaryData) {
    const targetTimestamp = new Date(item.date).getTime();
    let previousNav: number | null = null;
    let previousTimestamp = -1;

    for (const primary of primaryData) {
      const timestamp = new Date(primary.date).getTime();
      if (timestamp < targetTimestamp && timestamp > previousTimestamp) {
        previousTimestamp = timestamp;
        previousNav = primary.nav;
      }
    }

    if (previousNav === null) {
      continue;
    }

    merged.push({
      date: item.date,
      nav: item.price,
      primaryNav: previousNav,
      price: item.price,
      premiumRate:
        previousNav > 0 ? ((item.price / previousNav) - 1) * 100 : 0,
    });
  }

  return merged.sort((a, b) => a.date.localeCompare(b.date));
}
