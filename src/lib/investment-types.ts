// 数据源类型：一级市场净值 vs 二级市场交易价格
export type DataSource = 'primary' | 'secondary';

// 定投频率类型
export type InvestmentFrequency = 'daily' | 'weekly' | 'monthly';

// 星期几类型
export type Weekday = 1 | 2 | 3 | 4 | 5; // 1=周一, 2=周二, 3=周三, 4=周四, 5=周五

// 每月定投日期类型
export type MonthDay = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28; // 1-28号

// 历史净值数据点
export interface NavDataPoint {
  date: string; // YYYY-MM-DD 格式
  nav: number; // 净值或交易价格
  primaryNav?: number; // 一级市场净值（仅当数据源为二级市场时有值）
  price?: number; // 二级市场交易价格（仅当数据源为二级市场时有值）
  premiumRate?: number; // 溢价率（二级市场数据时计算，百分比）
}

// 基金/股票信息
export interface FundInfo {
  code: string; // 代码
  name: string; // 名称
  type: 'stock' | 'fund'; // 类型
}

// 定投计算请求参数
export interface InvestmentCalculatorRequest {
  code: string; // 股票/基金代码
  dataSource: DataSource; // 数据源：一级市场净值 或 二级市场交易价格
  frequency: InvestmentFrequency; // 定投频率
  weekday?: Weekday; // 每周定投的星期几（仅当 frequency 为 weekly 时有效）
  monthDay?: MonthDay; // 每月定投的日期（仅当 frequency 为 monthly 时有效）
  startDate: string; // 开始日期 YYYY-MM-DD
  endDate: string; // 结束日期 YYYY-MM-DD
  amount: number; // 每期投入金额
}

// 每日溢价率数据点（二级市场数据时）
export interface PremiumRatePoint {
  date: string; // 交易日期 YYYY-MM-DD
  premiumRate: number; // 溢价率（百分比）
  price?: number; // 二级市场交易价格
  primaryNav?: number; // 当日一级市场净值
}

// 定投计算结果
export interface InvestmentCalculatorResult {
  fundName?: string; // 基金名称
  dataSource: DataSource; // 数据源
  totalPrincipal: number; // 投入总本金
  totalAssets: number; // 期末总资产
  totalProfit: number; // 定投总收益
  annualizedReturn: number; // 年化收益率
  investmentCount: number; // 投资期数
  investmentDuration: number; // 投资天数
  profitRate: number; // 收益率
  averagePremiumRate?: number; // 平均溢价率（二级市场数据时）
  premiumRateSeries?: PremiumRatePoint[]; // 每日溢价率序列（二级市场数据时）
  details: InvestmentDetail[]; // 投资明细
}

// 投资明细
export interface InvestmentDetail {
  date: string; // 投资日期
  amount: number; // 投入金额
  nav: number; // 当日净值（或交易价格）
  primaryNav?: number; // 一级市场净值（二级市场数据时）
  price?: number; // 二级市场交易价格（二级市场数据时）
  shares: number; // 获得份额
  endNav: number; // 期末净值
  endValue: number; // 期末价值
  profit: number; // 收益
  premiumRate?: number; // 当日溢价率（二级市场数据时，百分比）
}

// 投资历史记录
export interface InvestmentHistory {
  id: string; // 唯一标识
  fundName?: string; // 基金名称
  code: string; // 基金代码
  frequency: InvestmentFrequency; // 定投频率
  weekday?: Weekday; // 每周定投的星期几
  monthDay?: MonthDay; // 每月定投的日期
  startDate: string; // 开始日期
  endDate: string; // 结束日期
  amount: number; // 每期投入金额
  totalPrincipal: number; // 投入总本金
  totalAssets: number; // 期末总资产
  totalProfit: number; // 定投总收益
  profitRate: number; // 收益率
  annualizedReturn: number; // 年化收益率
  investmentCount: number; // 投资期数
  investmentDuration: number; // 投资天数
  queryTime: string; // 查询时间
}

// 环比计算类型
export type ComparisonType = 'weekly' | 'monthly' | 'yearly';

// 环比分析的投入方式：每日定投 或 每期一次性投入
export type ComparisonInvestmentMode = 'recurring' | 'lumpSum';

// 双基金净值对比请求参数
export interface FundCompareRequest {
  codes: [string, string]; // 两个基金代码
  startDate: string;
  endDate: string;
}

// 单只基金的净值序列
export interface FundCompareSeries {
  code: string;
  name: string;
  points: NavDataPoint[];
}

// 双基金净值对比结果
export interface FundCompareResult {
  startDate: string;
  endDate: string;
  funds: [FundCompareSeries, FundCompareSeries];
}

// 环比计算请求参数
export interface ComparisonCalculatorRequest {
  code: string; // 基金代码
  dataSource: DataSource; // 数据源：一级市场净值 或 二级市场交易价格
  frequency: InvestmentFrequency; // 定投频率（固定为 daily）
  startDate: string; // 开始日期 YYYY-MM-DD
  endDate: string; // 结束日期 YYYY-MM-DD
  amount: number; // 每期投入金额（一次性模式下为每期期初投入金额）
  comparisonType: ComparisonType; // 环比类型：weekly 或 monthly
  investmentMode?: ComparisonInvestmentMode; // 投入方式，默认 recurring（每日定投）
  weekday?: Weekday; // 每周定投的星期几（仅当 frequency 为 weekly 时有效）
  monthDay?: MonthDay; // 每月定投的日期（仅当 frequency 为 monthly 时有效）
}

// 环比计算结果
export interface ComparisonResult {
  fundName?: string; // 基金名称
  code: string; // 基金代码
  dataSource: DataSource; // 数据源
  frequency: InvestmentFrequency; // 定投方式
  investmentMode: ComparisonInvestmentMode; // 投入方式
  startDate: string; // 整体开始日期
  endDate: string; // 整体结束日期
  amount: number; // 每期金额
  comparisonType: ComparisonType; // 环比类型
  periods: ComparisonPeriodResult[]; // 各周期结果
}

// 单个周期结果
export interface ComparisonPeriodResult {
  fundName?: string; // 基金名称
  code: string; // 基金代码
  dataSource: DataSource; // 数据源
  frequency: InvestmentFrequency; // 定投方式
  investmentMode: ComparisonInvestmentMode; // 投入方式
  periodStartDate: string; // 本周期开始日期
  periodEndDate: string; // 本周期结束日期
  amount: number; // 每期金额
  totalPrincipal: number; // 总本金
  totalProfit: number; // 总收益
  profitRate: number; // 收益率(%)
  annualizedReturn: number; // 年化收益率(%)
  investmentCount: number; // 投资期数
  investmentDuration: number; // 投资天数
  averagePremiumRate?: number; // 平均溢价率（二级市场数据时）
}

// 一次性投入历史记录
export interface OneTimeInvestmentHistory {
  id: string; // 唯一标识
  fundName?: string; // 基金名称
  code: string; // 基金代码
  dataSource: DataSource; // 数据源
  startDate: string; // 开始日期
  endDate: string; // 结束日期
  amount: number; // 投入金额
  startNav: number; // 开始日期净值
  endNav: number; // 结束日期净值
  startPrice?: number; // 开始日期价格（二级市场）
  endPrice?: number; // 结束日期价格（二级市场）
  shares: number; // 购买份额
  finalAmount: number; // 最终金额
  profit: number; // 收益
  profitRate: number; // 收益率（%）
  annualizedReturn: number; // 年化收益率（%）
  investmentDays: number; // 自然日历天数
  tradingDays: number; // 交易日天数
  queryTime: string; // 查询时间
}
