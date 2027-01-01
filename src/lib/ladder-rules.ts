// 补仓 / 止盈分档规则（宽基配置的纪律工具）
// 与源项目「量化分档补仓 / 止盈小工具」保持一致

export const CASH = '现金';

export const TYPES = ['美股', '红利', '黄金', CASH] as const;
export type AssetType = (typeof TYPES)[number];
export type InvestType = Exclude<AssetType, typeof CASH>;

export interface LadderStep {
  // 补仓档
  dd?: number; // 回撤阈值
  add?: number; // 本档加仓比例
  // 止盈档
  rise?: number; // 涨幅阈值
  cut?: number | null; // 减仓点数，null 表示清空波段仓
  // 上行减仓档（以本轮低点为基准）
  gain?: number;
}

export interface Profile {
  base: number; // 底仓比例
  cap: number; // 封顶比例
  buy: LadderStep[];
  sell: LadderStep[];
  up: LadderStep[];
}

export const PROFILES: Record<InvestType, Profile> = {
  // 纳指与标普合并，档距取较宽的一套，同时覆盖两个品种
  美股: {
    base: 0.5,
    cap: 0.9,
    buy: [
      { dd: 0.1, add: 0.1 },
      { dd: 0.15, add: 0.15 },
      { dd: 0.2, add: 0.1 },
      { dd: 0.3, add: 0.05 },
    ],
    sell: [
      { rise: 0.0, cut: 0.1 },
      { rise: 0.1, cut: 0.2 },
      { rise: 0.2, cut: null },
    ],
    // 以本轮低点为基准的上行减仓（③），三档合计 = 满仓 − 底仓
    up: [
      { gain: 0.1, cut: 0.1 },
      { gain: 0.2, cut: 0.15 },
      { gain: 0.3, cut: null },
    ],
  },
  // 红利波动低于宽基，档距收窄
  红利: {
    base: 0.5,
    cap: 0.85,
    buy: [
      { dd: 0.08, add: 0.1 },
      { dd: 0.12, add: 0.15 },
      { dd: 0.18, add: 0.1 },
    ],
    sell: [
      { rise: 0.0, cut: 0.1 },
      { rise: 0.08, cut: 0.15 },
      { rise: 0.15, cut: null },
    ],
    up: [
      { gain: 0.08, cut: 0.1 },
      { gain: 0.15, cut: 0.12 },
      { gain: 0.25, cut: null },
    ],
  },
  黄金: {
    base: 0.4,
    cap: 0.7,
    buy: [
      { dd: 0.15, add: 0.1 },
      { dd: 0.25, add: 0.1 },
      { dd: 0.35, add: 0.1 },
    ],
    sell: [
      { rise: 0.0, cut: 0.1 },
      { rise: 0.1, cut: 0.15 },
      { rise: 0.15, cut: null },
    ],
    up: [
      { gain: 0.15, cut: 0.1 },
      { gain: 0.3, cut: 0.1 },
      { gain: 0.45, cut: null },
    ],
  },
};

export const DEFAULT_CODE: Record<InvestType, string> = {
  美股: 'QQQ',
  红利: '510880',
  黄金: '518880',
};

export const DEFAULT_ALLOCATIONS: Record<AssetType, number> = {
  美股: 80,
  红利: 0,
  黄金: 0,
  [CASH]: 20,
};

export const SAMPLE_ASSETS: Array<{
  name: string;
  type: AssetType;
  code: string;
  pool: number;
  actual: number;
  high: number | null;
  highDate: string;
  low: number | null;
  lowDate: string;
  current: number | null;
}> = [
  { name: '纳指ETF', type: '美股', code: 'QQQ', pool: 50, actual: 28, high: 762, highDate: '2026-10-06', low: 600, lowDate: '2026-04-08', current: 678 },
  { name: '红利ETF', type: '红利', code: '510880', pool: 20, actual: 20, high: 1.28, highDate: '2026-10-06', low: 1.05, lowDate: '2026-03-20', current: 1.19 },
  { name: '黄金ETF', type: '黄金', code: '518880', pool: 15, actual: 15, high: 8.0, highDate: '2026-09-01', low: 6.5, lowDate: '2026-02-10', current: 7.7 },
  { name: '现金', type: CASH, code: '', pool: 15, actual: 15, high: null, highDate: '', low: null, lowDate: '', current: null },
];
