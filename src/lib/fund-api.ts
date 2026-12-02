/**
 * 天天基金真实数据接口
 * 注意：在服务器端调用可能会有CORS限制
 * 建议在客户端直接调用或使用代理
 */

import { DataSource, NavDataPoint } from '@/lib/investment-types';

/**
 * 查找上一个交易日的净值（使用 NavDataPoint）
 * @param primaryData 一级市场数据
 * @param targetDate 目标日期
 * @returns 上一个交易日的净值，如果找不到则返回 null
 */
function findPreviousTradingDayNavFromNavDataPoint(
  primaryData: NavDataPoint[],
  targetDate: string
): number | null {
  // 将目标日期转为时间戳
  const targetTimestamp = new Date(targetDate).getTime();

  // 在一级市场数据中找到最接近但早于目标日期的净值
  let previousNav: number | null = null;
  let previousTimestamp: number = -1;

  for (const item of primaryData) {
    const itemTimestamp = new Date(item.date).getTime();

    // 找到早于目标日期的最接近的净值数据
    if (itemTimestamp < targetTimestamp && itemTimestamp > previousTimestamp) {
      previousTimestamp = itemTimestamp;
      previousNav = item.nav;
    }
  }

  return previousNav;
}

export interface FundInfo {
  code: string;
  name: string;
  type: string;
}

export interface EastMoneyNavData {
  date: string;
  nav: number;
  accumulationNav: number;
  dailyGrowthRate: string;
}

// 二级市场交易数据
export interface SecondaryMarketData {
  date: string; // 交易日期
  price: number; // 收盘价
  volume?: number; // 成交量
  amount?: number; // 成交额
}

// 基金份额分拆信息
export interface FundSplitInfo {
  date: string; // 分拆日期
  type: string; // 分拆类型（如：份额分拆）
  ratio: number; // 分拆比例（如：1:2.0000 表示 1份额变成2份额，ratio=2）
}

/**
 * 获取基金历史净值数据（从天天基金接口，支持分页）
 */
export async function getFundNavDataFromEastMoney(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<EastMoneyNavData[]> {
  const baseUrl = 'https://api.fund.eastmoney.com/f10/lsjz';
  const allNavList: any[] = [];
  let currentPage = 1;
  const pageSize = 20; // 该接口每页最多返回 20 条（pageSize 参数无效）

  try {
    console.log(`正在获取基金 ${fundCode} 的净值数据...`);
    console.log(`时间范围: ${startDate} 到 ${endDate}`);

    while (true) {
      const params = new URLSearchParams({
        fundCode,
        pageIndex: currentPage.toString(),
        pageSize: pageSize.toString(),
        startDate,
        endDate,
        _: Date.now().toString(),
      });

      const url = `${baseUrl}?${params.toString()}`;
      console.log(`正在请求第 ${currentPage} 页...`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Referer': `https://fundf10.eastmoney.com/jjjz_${fundCode}.html`,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        cache: 'no-store',
        // @ts-ignore
        signal: AbortSignal.timeout(30000),
      });

      if (!response.ok) {
        throw new Error(`获取净值数据失败: HTTP ${response.status}`);
      }

      const result = await response.json();
      const navList = result?.Data?.LSJZList;

      if (!Array.isArray(navList) || navList.length === 0) {
        console.error('返回数据结构异常或为空');
        break;
      }

      allNavList.push(...navList);
      console.log(`第 ${currentPage} 页获取到 ${navList.length} 条数据，累计 ${allNavList.length} 条`);

      // 该接口每页固定最多返回 20 条，需按 TotalCount 翻页直到取完
      const totalCount: number = result?.TotalCount ?? 0;
      if ((totalCount > 0 && allNavList.length >= totalCount) || navList.length < pageSize) {
        console.log(`已获取所有数据，共 ${allNavList.length} 条`);
        break;
      }

      currentPage++;
      if (currentPage > 1000) {
        console.warn('分页次数超过上限，停止翻页');
        break;
      }
    }

    if (allNavList.length === 0) {
      throw new Error('在指定时间范围内未找到该基金的历史数据');
    }

    console.log(`成功获取 ${allNavList.length} 条净值数据`);

    // 解析净值数据
    const navData: EastMoneyNavData[] = allNavList.map((item: any) => ({
      date: item.FSRQ || item.date || '0',
      nav: parseFloat(item.DWJZ || item.nav || '0'),
      accumulationNav: parseFloat(item.LJJZ || '0'), // 累计净值
      dailyGrowthRate: item.JZZZL || item.rate || item.percent || '0', // 日增长率
    }));

    // 按日期排序（从早到晚）
    return navData.sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('获取基金净值数据失败:', error);
    throw error;
  }
}

/**
 * 获取基金基本信息
 */
export async function getFundInfoFromEastMoney(fundCode: string): Promise<FundInfo | null> {
  try {
    const url = `https://fund.eastmoney.com/pic/f10data_fundprofile_${fundCode}.html`;

    console.log(`获取基金信息: ${url}`);

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      console.error(`获取基金信息失败: HTTP ${response.status}`);
      return null;
    }

    const html = await response.text();

    // 提取基金名称（尝试多种格式）
    let nameMatch = html.match(/<title>([^<]+)\s*-\s*基金档案/);
    if (!nameMatch) {
      nameMatch = html.match(/<h1[^>]*title="([^"]+)"[^>]*>/);
    }

    if (!nameMatch) {
      console.error('未找到基金名称');
      return null;
    }

    const name = nameMatch[1].trim();

    // 提取基金类型
    const typeMatch = html.match(/基金类型[：:]\s*([^\s<]+)/);
    const type = typeMatch ? typeMatch[1].trim() : '未知';

    console.log(`基金信息: ${name} (${type})`);

    return {
      code: fundCode,
      name: name.replace(/（[^）]*）/, '').replace(/\([^)]*\)/, '').trim(),
      type,
    };
  } catch (error) {
    console.error('获取基金信息失败:', error);
    return null;
  }
}

/**
 * 获取基金份额分拆信息
 * 从天天基金的分红拆分页面提取分拆信息
 */
export async function getFundSplitInfo(fundCode: string): Promise<FundSplitInfo[]> {
  try {
    const url = `https://fundf10.eastmoney.com/fhsp_${fundCode}.html`;

    console.log(`获取基金分拆信息: ${url}`);

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      console.error(`获取基金分拆信息失败: HTTP ${response.status}`);
      return [];
    }

    const html = await response.text();

    // 使用正则表达式提取表格中的分拆信息
    // 格式：<tr><td>2022年</td><td>2022-03-29</td><td>份额分拆</td><td>1:2.0000</td></tr>
    const splitPattern = /<tr>\s*<td>(\d{4})年<\/td>\s*<td>(\d{4}-\d{2}-\d{2})<\/td>\s*<td>([^<]+)<\/td>\s*<td>1:(\d+\.\d+)<\/td>\s*<\/tr>/g;

    const splits: FundSplitInfo[] = [];
    let match;

    while ((match = splitPattern.exec(html)) !== null) {
      const [, year, date, type, ratioStr] = match;
      splits.push({
        date,
        type: type.trim(),
        ratio: parseFloat(ratioStr),
      });
    }

    console.log(`获取到 ${splits.length} 条分拆信息`);

    return splits;
  } catch (error) {
    console.error('获取基金分拆信息失败:', error);
    return [];
  }
}

/**
 * 计算累计分拆系数
 * 返回从起始日期到结束日期的累计分拆系数
 */
export function calculateCumulativeSplitRatio(
  splits: FundSplitInfo[],
  purchaseDate: string,
  endDate: string
): number {
  let cumulativeRatio = 1.0;

  for (const split of splits) {
    // 如果分拆日期在购买日期之后，且在结束日期之前，则需要应用分拆系数
    if (split.date > purchaseDate && split.date <= endDate) {
      cumulativeRatio *= split.ratio;
    }
  }

  return cumulativeRatio;
}

/**
 * 将东方财富数据转换为标准格式
 */
export function convertToNavData(eastMoneyData: EastMoneyNavData[], dataSource: DataSource = 'primary'): NavDataPoint[] {
  return eastMoneyData.map((item) => ({
    date: item.date,
    nav: item.nav,
    ...(dataSource === 'secondary' ? {
      primaryNav: item.nav,
      price: item.nav,
      premiumRate: 0, // 如果只有一级市场数据，溢价率为0
    } : {}),
  }));
}

/**
 * 获取ETF二级市场交易数据
 * 优先使用 Tushare API，失败则降级使用东方财富接口
 * 注意：仅适用于ETF等在交易所交易的基金
 */
export async function getSecondaryMarketData(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<SecondaryMarketData[]> {
  // 优先尝试使用 Python 服务（基于 AkShare）
  try {
    console.log('优先尝试使用 Python 服务（AkShare）获取二级市场数据...');
    return await getSecondaryMarketDataFromPythonService(fundCode, startDate, endDate);
  } catch (pythonError) {
    console.warn(`Python 服务调用失败: ${(pythonError as Error).message}`);
    console.log('降级使用东方财富接口获取二级市场数据...');
  }

  // 降级使用东方财富股票历史数据接口
  const baseUrl = 'https://push2his.eastmoney.com/api/qt/stock/kline/get';

  try {
    console.log(`正在获取ETF ${fundCode} 的二级市场交易数据...`);
    console.log(`时间范围: ${startDate} 到 ${endDate}`);

    // 确定市场类型（深交所或上交所）
    // ETF代码规则：15/16开头为深交所，51/56开头为上交所
    let market = '0'; // 默认深交所
    if (fundCode.startsWith('51') || fundCode.startsWith('56')) {
      market = '1'; // 上交所
    }

    const params = new URLSearchParams({
      secid: `${market}.${fundCode}`, // 市场代码.股票代码
      fields1: 'f1,f2,f3,f4,f5,f6',
      fields2: 'f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61',
      klt: '101', // 日K线
      fqt: '1', // 前复权
      beg: startDate.replace(/-/g, ''),
      end: endDate.replace(/-/g, ''),
      ut: 'fa5fd1943c7be3880fc48f9b4e65a4b1',
      // @ts-ignore
      _: Date.now().toString(),
    });

    const url = `${baseUrl}?${params.toString()}`;
    console.log(`正在请求二级市场数据: ${url}`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': '*/*',
        'Referer': 'https://quote.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      cache: 'no-store',
      // @ts-ignore
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      throw new Error(`获取二级市场数据失败: HTTP ${response.status}`);
    }

    const text = await response.text();
    const data = JSON.parse(text);

    if (!data || !data.data || !data.data.klines || !Array.isArray(data.data.klines)) {
      throw new Error('二级市场数据格式异常');
    }

    const klines = data.data.klines;
    console.log(`获取到 ${klines.length} 条二级市场交易数据`);

    // 解析K线数据
    // 格式：日期,开盘价,收盘价,最高价,最低价,成交量,成交额,振幅,涨跌幅,涨跌额,换手率
    const secondaryData: SecondaryMarketData[] = klines.map((line: string) => {
      const parts = line.split(',');
      return {
        date: parts[0].replace(/\//g, '-'), // 将 2024/01/01 转换为 2024-01-01
        price: parseFloat(parts[2]), // 收盘价
        volume: parseFloat(parts[5]) || 0, // 成交量
        amount: parseFloat(parts[6]) || 0, // 成交额
      };
    });

    // 按日期排序（从早到晚）
    return secondaryData.sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('获取二级市场交易数据失败:', error);
    throw new Error(`获取二级市场数据失败: ${(error as Error).message}`);
  }
}

/**
 * 从 Python 服务获取 ETF 二级市场交易数据
 * Python 服务使用 AkShare 获取数据
 */
export async function getSecondaryMarketDataFromPythonService(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<SecondaryMarketData[]> {
  try {
    console.log(`正在从 Python 服务获取 ETF ${fundCode} 的二级市场交易数据...`);
    console.log(`时间范围: ${startDate} 到 ${endDate}`);

    const url = `http://localhost:9001/api/etf/secondary-market?fund_code=${fundCode}&start_date=${startDate}&end_date=${endDate}`;

    console.log(`正在请求: ${url}`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      // @ts-ignore
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Python 服务请求失败: HTTP ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Python 服务返回数据格式异常');
    }

    console.log(`从 Python 服务获取到 ${data.length} 条二级市场交易数据`);

    // 转换为标准格式
    const secondaryData: SecondaryMarketData[] = data.map((item: any) => ({
      date: item.date,
      price: item.price,
      volume: item.volume || 0,
      amount: item.amount || 0,
    }));

    // 按日期排序（从早到晚）
    return secondaryData.sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('从 Python 服务获取二级市场数据失败:', error);
    throw new Error(`Python 服务获取失败: ${(error as Error).message}`);
  }
}

/**
 * 查找给定日期的上一个交易日的净值
 * QDII 基金净值的更新是 T+1 制度，所以需要找到上一个交易日公布的净值
 */
function findPreviousTradingDayNav(
  primaryData: EastMoneyNavData[],
  targetDate: string
): number | null {
  // 将目标日期转为时间戳
  const targetTimestamp = new Date(targetDate).getTime();

  // 在一级市场数据中找到最接近但早于目标日期的净值
  let previousNav: number | null = null;
  let previousTimestamp: number = -1;

  for (const item of primaryData) {
    const itemTimestamp = new Date(item.date).getTime();

    // 找到早于目标日期的最接近的净值数据
    if (itemTimestamp < targetTimestamp && itemTimestamp > previousTimestamp) {
      previousTimestamp = itemTimestamp;
      previousNav = item.nav;
    }
  }

  return previousNav;
}

/**
 * 合并一级市场净值和二级市场交易数据
 * 计算溢价率：(二级市场价格 / 上一个交易日的一级市场净值 - 1) * 100%
 *
 * 注意：QDII 基金净值的更新是 T+1 制度
 * - 2026-2-2 公布的净值实际上是 2026-1-30 的净值
 * - 2026-2-2 的二级市场价格是实时价格
 * - 因此应该用 2026-1-30 的净值与 2026-2-2 的价格计算溢价率
 */
export function mergePrimaryAndSecondaryData(
  primaryData: NavDataPoint[],
  secondaryData: SecondaryMarketData[]
): NavDataPoint[] {
  const mergedData: NavDataPoint[] = [];

  // 遍历二级市场数据，找到对应的上一个交易日净值
  secondaryData.forEach(secondaryItem => {
    const date = secondaryItem.date;

    // 查找上一个交易日的净值
    const previousNav = findPreviousTradingDayNavFromNavDataPoint(primaryData, date);

    if (previousNav !== null) {
      // 计算溢价率（使用上一个交易日的净值）
      const premiumRate = previousNav > 0
        ? ((secondaryItem.price / previousNav) - 1) * 100
        : 0;

      mergedData.push({
        date,
        nav: secondaryItem.price, // 使用二级市场价格作为计算依据
        primaryNav: previousNav, // 上一个交易日的一级市场净值
        price: secondaryItem.price, // 二级市场价格
        premiumRate: premiumRate, // 溢价率（百分比）
      });
    } else {
      // 没有找到上一个交易日的净值，无法计算溢价率
      console.warn(`无法找到 ${date} 的上一个交易日净值，跳过该日数据`);
    }
  });

  // 按日期排序（从早到晚）
  return mergedData.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 从 Tushare 获取 ETF 二级市场交易数据
 * 使用 Tushare Pro 的 fund_daily 接口
 * 需要配置环境变量 TUSHARE_TOKEN
 */
export async function getSecondaryMarketDataFromTushare(
  fundCode: string,
  startDate: string,
  endDate: string
): Promise<SecondaryMarketData[]> {
  const token = process.env.TUSHARE_TOKEN || '';

  if (!token) {
    console.warn('未配置 Tushare Token，跳过 Tushare API 调用');
    throw new Error('未配置 Tushare Token');
  }

  try {
    console.log(`正在从 Tushare 获取 ETF ${fundCode} 的二级市场交易数据...`);
    console.log(`时间范围: ${startDate} 到 ${endDate}`);

    // 确定市场代码
    const market = fundCode.startsWith('51') || fundCode.startsWith('56')
      ? 'SH'
      : 'SZ';
    const tsCode = `${fundCode}.${market}`;

    const response = await fetch('https://api.tushare.pro', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_name: 'fund_daily',
        token,
        params: {
          ts_code: tsCode,
          start_date: startDate.replace(/-/g, ''),
          end_date: endDate.replace(/-/g, ''),
        },
        fields: 'trade_date,open,high,low,close,vol,amount',
      }),
      // @ts-ignore
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      throw new Error(`Tushare API 请求失败: HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.code !== 0) {
      throw new Error(`Tushare API 错误: ${data.msg || '未知错误'}`);
    }

    if (!data.data || !data.data.items || !Array.isArray(data.data.items)) {
      throw new Error('Tushare API 返回数据格式异常');
    }

    const items = data.data.items;
    console.log(`从 Tushare 获取到 ${items.length} 条二级市场交易数据`);

    // 解析返回数据
    // fields: trade_date,open,high,low,close,vol,amount
    const secondaryData: SecondaryMarketData[] = items.map((item: any[]) => {
      const tradeDate = item[0]; // trade_date
      const close = parseFloat(item[4]); // close
      const vol = parseFloat(item[5]) || 0; // vol
      const amount = parseFloat(item[6]) || 0; // amount

      return {
        date: `${tradeDate.substring(0, 4)}-${tradeDate.substring(4, 6)}-${tradeDate.substring(6, 8)}`,
        price: close,
        volume: vol,
        amount: amount,
      };
    });

    // 按日期排序（从早到晚）
    return secondaryData.sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('从 Tushare 获取二级市场数据失败:', error);
    throw new Error(`Tushare API 获取失败: ${(error as Error).message}`);
  }
}
