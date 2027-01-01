// 补仓 / 止盈参考计算（纯函数，不依赖 React）
import { PROFILES, CASH, type AssetType, type InvestType, type Profile } from './ladder-rules';

export interface LadderAssetInput {
  name: string;
  type: AssetType;
  code: string;
  pool: number;
  actual: number | null;
  high: number | null;
  highDate: string;
  low: number | null;
  lowDate: string;
  current: number | null;
}

export type LadderMode = 'idle' | 'down' | 'frozen' | 'up';

export interface PositionResult {
  cum: number; // 锁定仓位比例
  hit: number; // 已触发到第几档（0 起）
  deepest: number | null; // 本轮最深回撤
}

export interface BuyRow {
  dd: number;
  trigger: number | null;
  add: number;
  cumFrac: number;
  cumAmt: number;
}

export interface SellRow {
  label: string;
  rise: number;
  trigger: number | null;
  cut: number | null;
  beforeFrac: number;
  afterFrac: number;
  afterAmt: number;
}

export interface UpRow {
  gain: number;
  trigger: number;
  cut: number | null;
  beforeFrac: number;
  afterFrac: number;
  afterAmt: number;
}

export interface LadderAssetResult {
  asset: LadderAssetInput;
  profile: Profile;
  mode: LadderMode;
  baseAmt: number;
  capAmt: number;
  actualPct: number | null;
  pos: PositionResult;
  dd: number | null; // 当前距高点回撤
  rise: number | null; // 当前相对前高涨幅
  isRebound: boolean;
  buyRows: BuyRow[];
  sellRows: SellRow[];
  upRows: UpRow[] | null; // 需填本轮低点，否则为 null
  gainNow: number | null; // 当前距本轮低点涨幅
  inUp: boolean;
}

export interface LadderSummary {
  total: number | null;
  sumInvest: number;
  sumCash: number;
  sumActual: number;
  rest: number | null;
  overTotal: boolean;
  hasCash: boolean;
  baseTotal: number;
  capTotal: number;
  needCash: number;
}

export interface LadderResult {
  summary: LadderSummary;
  assets: LadderAssetResult[];
  cashAssets: LadderAssetInput[];
}

// 仓位是「棘轮」：看本轮最深回撤，而不是当前回撤。
// 跌到 -20% 加到 85% 后反弹到 -10%，仓位仍是 85%，不会倒推回 60%。
export function inferPosition(p: Profile, H: number | null, C: number | null, L: number | null): PositionResult {
  if (H == null) return { cum: p.base, hit: -1, deepest: null };

  let deepest: number | null = null;
  if (C != null) deepest = (H - C) / H;
  if (L != null && L > 0 && L < H) {
    const lowDd = (H - L) / H;
    deepest = deepest == null ? lowDd : Math.max(deepest, lowDd);
  }
  if (deepest != null && deepest < 0) deepest = 0;

  let cum = p.base;
  let hit = -1;
  p.buy.forEach((b, i) => {
    if (deepest != null && deepest >= (b.dd ?? 0) - 1e-9) {
      cum += b.add ?? 0;
      hit = i;
    }
  });
  return { cum, hit, deepest };
}

function buildBuyRows(p: Profile, P: number, H: number | null): BuyRow[] {
  let cum = p.base;
  return p.buy.map((b) => {
    cum += b.add ?? 0;
    return {
      trigger: H != null ? H * (1 - (b.dd ?? 0)) : null,
      dd: b.dd ?? 0,
      add: b.add ?? 0,
      cumFrac: cum,
      cumAmt: cum * P,
    };
  });
}

function buildSellRows(p: Profile, P: number, H: number | null): SellRow[] {
  let cur = p.cap;
  return p.sell.map((s) => {
    const cut = s.cut ?? null;
    const before = cur;
    cur = cut === null ? p.base : Math.max(p.base, cur - cut);
    return {
      trigger: H != null ? H * (1 + (s.rise ?? 0)) : null,
      rise: s.rise ?? 0,
      cut,
      label: s.rise === 0 ? '回到前高' : '前高+' + pct(s.rise ?? 0),
      beforeFrac: before,
      afterFrac: cur,
      afterAmt: cur * P,
    };
  });
}

function buildUpRows(p: Profile, P: number, L: number): UpRow[] {
  let cur2 = p.cap;
  return p.up.map((s) => {
    const cut = s.cut ?? null;
    const before = cur2;
    cur2 = cut === null ? p.base : Math.max(p.base, cur2 - cut);
    return {
      trigger: L * (1 + (s.gain ?? 0)),
      gain: s.gain ?? 0,
      cut,
      beforeFrac: before,
      afterFrac: cur2,
      afterAmt: cur2 * P,
    };
  });
}

export function computeAsset(asset: LadderAssetInput): LadderAssetResult {
  const p = PROFILES[asset.type as InvestType];
  const P = asset.pool || 0;
  const H = asset.high;
  const C = asset.current;
  const L = asset.low;

  const baseAmt = p.base * P;
  const capAmt = p.cap * P;
  const actualAmt = asset.actual;
  const actualPct = actualAmt != null && P > 0 ? actualAmt / P : null;

  let mode: LadderMode = 'idle';
  if (H != null && C != null) {
    if (C >= H) mode = 'up';
    else if (L != null && L < H && C <= L) mode = 'frozen';
    else mode = 'down';
  }

  const pos = inferPosition(p, H, C, L);

  const dd = H != null && C != null ? (H - C) / H : null;
  const rise = H != null && C != null ? (C - H) / H : null;
  const isRebound = pos.deepest != null && dd != null && pos.deepest - dd > 0.005;

  const buyRows = buildBuyRows(p, P, H);
  const sellRows = buildSellRows(p, P, H);

  let upRows: UpRow[] | null = null;
  let gainNow: number | null = null;
  let inUp = false;
  if (L != null && L > 0 && (H == null || L < H)) {
    gainNow = C != null ? (C - L) / L : null;
    upRows = buildUpRows(p, P, L);
    inUp = gainNow != null && gainNow >= (p.up[0].gain ?? 0);
  }

  return {
    asset,
    profile: p,
    mode,
    baseAmt,
    capAmt,
    actualPct,
    pos,
    dd,
    rise,
    isRebound,
    buyRows,
    sellRows,
    upRows,
    gainNow,
    inUp,
  };
}

export function computeLadder(totalInput: number | null, assets: LadderAssetInput[]): LadderResult {
  const investAssets = assets.filter((a) => a.type !== CASH);
  const cashAssets = assets.filter((a) => a.type === CASH);

  const sumInvest = investAssets.reduce((s, a) => s + (a.pool || 0), 0);
  const sumCash = cashAssets.reduce((s, a) => s + (a.pool || 0), 0);
  const sumActual = assets.reduce((s, a) => s + (a.actual || 0), 0);

  const baseTotal = investAssets.reduce((s, a) => s + PROFILES[a.type as InvestType].base * (a.pool || 0), 0);
  const capTotal = investAssets.reduce((s, a) => s + PROFILES[a.type as InvestType].cap * (a.pool || 0), 0);
  const needCash = capTotal - baseTotal;

  const total = totalInput != null && !Number.isNaN(totalInput) ? totalInput : null;
  const rest = total != null ? total - sumInvest - sumCash : null;

  return {
    summary: {
      total,
      sumInvest,
      sumCash,
      sumActual,
      rest,
      overTotal: total != null && sumInvest + sumCash > total,
      hasCash: cashAssets.length > 0,
      baseTotal,
      capTotal,
      needCash,
    },
    assets: investAssets.map(computeAsset),
    cashAssets,
  };
}

// ---- 格式化工具 ----
export function fmt(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

export function pct(f: number): string {
  return Math.round(f * 100) + '%';
}

export function pts(f: number): number {
  return Math.round(f * 100);
}
