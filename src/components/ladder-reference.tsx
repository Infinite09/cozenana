'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  TYPES,
  CASH,
  DEFAULT_ALLOCATIONS,
  DEFAULT_CODE,
  SAMPLE_ASSETS,
  type AssetType,
  type InvestType,
} from '@/lib/ladder-rules';
import {
  computeLadder,
  fmt,
  pct,
  pts,
  type LadderAssetInput,
  type LadderAssetResult,
  type LadderResult,
} from '@/lib/ladder-calculator';
import { fetchAssetQuote, fetchCloseByDate } from '@/lib/quote-fetch';

const STORAGE_KEY = 'qingsuan_ladder_inputs';

type AssetRow = LadderAssetInput & {
  id: string;
  queryDate: string;
  queryPrice: number | null;
  queryResultDate: string;
  queryExact: boolean;
};

interface LadderInputs {
  totalCapital: string;
  allocations: Record<AssetType, number>;
  assets: AssetRow[];
}

let idSeq = 0;
function newId(): string {
  idSeq += 1;
  return 'r' + Date.now().toString(36) + '_' + idSeq;
}

function blankAsset(type: AssetType = '美股'): AssetRow {
  return {
    id: newId(),
    name: type === CASH ? '' : '纳指',
    type,
    code: type === CASH ? '' : DEFAULT_CODE[type as InvestType] || 'QQQ',
    pool: 0,
    actual: null,
    high: null,
    highDate: '',
    low: null,
    lowDate: '',
    current: null,
    queryDate: '',
    queryPrice: null,
    queryResultDate: '',
    queryExact: false,
  };
}

function loadInputs(): LadderInputs {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<LadderInputs> | null;
    if (saved && Array.isArray(saved.assets) && saved.assets.length) {
      const allocations = { ...DEFAULT_ALLOCATIONS, ...(saved.allocations || {}) };
      const assets = saved.assets.map((a) => ({
        ...a,
        id: a.id || newId(),
        queryDate: a.queryDate ?? '',
        queryPrice: a.queryPrice ?? null,
        queryResultDate: a.queryResultDate ?? '',
        queryExact: a.queryExact ?? false,
      }));
      return {
        totalCapital: saved.totalCapital ?? '100',
        allocations,
        assets: distributePools(assets, allocations),
      };
    }
  } catch {
    // 忽略损坏的本地数据
  }
  return {
    totalCapital: '100',
    allocations: { ...DEFAULT_ALLOCATIONS },
    assets: distributePools([blankAsset('美股')], DEFAULT_ALLOCATIONS),
  };
}

// 按各模块金额把规划资金写入每个标的；同类型多个标的平均分配
function distributePools(assets: AssetRow[], allocations: Record<AssetType, number>): AssetRow[] {
  const groups: Record<string, number[]> = {};
  assets.forEach((a, i) => {
    (groups[a.type] = groups[a.type] || []).push(i);
  });

  return assets.map((a) => {
    const idxs = groups[a.type];
    const total = allocations[a.type] || 0;
    const per = idxs.length ? total / idxs.length : 0;
    return { ...a, pool: per > 0 ? Math.round(per * 100) / 100 : 0 };
  });
}

function parseNumOrNull(v: string): number | null {
  if (v === '') return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

// 查询价相对基准价的涨跌幅（仅展示用，不参与分档计算）
function changeRate(price: number | null, base: number | null): number | null {
  if (price == null || base == null || base <= 0) return null;
  return (price - base) / base;
}

function signedPct(f: number): string {
  const v = Math.round(f * 100);
  return (v > 0 ? '+' : '') + v + '%';
}

export default function LadderReference() {
  const [inputs, setInputs] = useState<LadderInputs>(() => loadInputs());
  const [result, setResult] = useState<LadderResult | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchMsg, setFetchMsg] = useState('');
  const [queryingId, setQueryingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
    } catch {
      // 隐私模式忽略
    }
  }, [inputs]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  const allocSum = useMemo(
    () => TYPES.reduce((s, t) => s + (inputs.allocations[t] || 0), 0),
    [inputs.allocations],
  );
  const totalNum = useMemo(() => {
    const n = parseFloat(inputs.totalCapital);
    return isNaN(n) ? null : n;
  }, [inputs.totalCapital]);

  const updateAsset = (id: string, patch: Partial<AssetRow>) => {
    setInputs((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const changeType = (id: string, type: AssetType) => {
    setInputs((prev) => {
      const mapped = prev.assets.map((a) => {
        if (a.id !== id) return a;
        if (type === CASH) {
          return { ...a, type, code: '', high: null, highDate: '', low: null, lowDate: '', current: null };
        }
        return { ...a, type, code: a.code || DEFAULT_CODE[type as InvestType] || '' };
      });
      return { ...prev, assets: distributePools(mapped, prev.allocations) };
    });
  };

  const removeAsset = (id: string) => {
    setInputs((prev) => {
      const assets = prev.assets.filter((a) => a.id !== id);
      return { ...prev, assets: distributePools(assets, prev.allocations) };
    });
  };

  const addAsset = () => {
    setInputs((prev) => ({
      ...prev,
      assets: distributePools([...prev.assets, blankAsset('美股')], prev.allocations),
    }));
  };

  const fillSample = () => {
    setInputs(() => {
      const rows: AssetRow[] = SAMPLE_ASSETS.map((s) => ({
        ...s,
        id: newId(),
        queryDate: '',
        queryPrice: null,
        queryResultDate: '',
        queryExact: false,
      }));
      const allocations: Record<AssetType, number> = { 美股: 50, 红利: 20, 黄金: 15, [CASH]: 15 };
      return {
        totalCapital: '100',
        allocations,
        assets: distributePools(rows, allocations),
      };
    });
    setResult(null);
  };

  const handleFetchQuotes = async () => {
    const targets = inputs.assets.filter((a) => a.type !== CASH && a.code);
    if (!targets.length) {
      setToast('没有需要拉取行情的标的');
      return;
    }
    setFetching(true);
    let ok = 0;
    const fails: string[] = [];

    for (let i = 0; i < targets.length; i++) {
      const a = targets[i];
      setFetchMsg(`拉取中… ${i + 1}/${targets.length} ${a.name || a.code}`);
      try {
        const q = await fetchAssetQuote(a.code);
        updateAsset(a.id, {
          high: q.high,
          highDate: q.highDate,
          low: q.low,
          lowDate: q.lowDate || '',
          current: q.current,
        });
        ok++;
      } catch (e) {
        fails.push((a.name || a.code) + '（' + (e instanceof Error ? e.message : '失败') + '）');
      }
      await new Promise((r) => setTimeout(r, 350));
    }

    setFetching(false);
    setFetchMsg('');
    if (fails.length && !ok) setToast('拉取失败：' + fails.join('、'));
    else if (fails.length) setToast('成功 ' + ok + ' 个，失败：' + fails.join('、'));
    else setToast('已刷新 ' + ok + ' 个标的的行情');
  };

  const handleQuery = async (id: string) => {
    const a = inputs.assets.find((x) => x.id === id);
    if (!a || a.type === CASH) return;
    if (!a.code) {
      setToast('请先填代码');
      return;
    }
    if (!a.queryDate) {
      setToast('请先选查询日期');
      return;
    }
    setQueryingId(id);
    try {
      const r = await fetchCloseByDate(a.code, a.queryDate);
      updateAsset(id, {
        queryPrice: r.price,
        queryResultDate: r.date,
        queryExact: r.exact,
      });
      if (!r.exact) setToast('该日期非交易日，已取最近交易日 ' + r.date);
    } catch (e) {
      setToast(e instanceof Error ? e.message : '查询失败');
    } finally {
      setQueryingId(null);
    }
  };

  const handleCalculate = () => {
    if (!inputs.assets.length) {
      setToast('请先添加至少一个标的');
      return;
    }
    const t = parseFloat(inputs.totalCapital);
    setResult(computeLadder(isNaN(t) ? null : t, inputs.assets));
  };

  const allocOver = totalNum != null && allocSum > totalNum;

  return (
    <div className="space-y-6">
      {/* 资金分布 */}
      <Card>
        <CardHeader>
          <CardTitle>资金分布</CardTitle>
          <CardDescription>金额请用同一单位（如都用「万元」），标的规划资金按各模块金额自动同步</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[220px_1fr]">
            <div className="space-y-2">
              <Label htmlFor="totalCapital">总金额</Label>
              <Input
                id="totalCapital"
                type="number"
                min="0"
                step="any"
                placeholder="如 100（万元）"
                value={inputs.totalCapital}
                onChange={(e) => setInputs((prev) => ({ ...prev, totalCapital: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>各模块资金</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TYPES.map((t) => (
                  <div key={t} className="flex items-center gap-2">
                    <Label className="whitespace-nowrap">{t}</Label>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="0"
                      className="text-right"
                      value={inputs.allocations[t] === 0 ? '' : inputs.allocations[t]}
                      onChange={(e) => {
                        const next = {
                          ...inputs.allocations,
                          [t]: parseFloat(e.target.value) || 0,
                        };
                        setInputs((prev) => ({
                          ...prev,
                          allocations: next,
                          assets: distributePools(prev.assets, next),
                        }));
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 pt-1 text-xs text-slate-500">
                <span>
                  合计 <b className={allocOver ? 'text-red-600' : ''}>{fmt(allocSum)}</b>
                </span>
                {totalNum != null && <span>总金额 {fmt(totalNum)}</span>}
                {allocOver && <span className="font-semibold text-red-600">合计超过总金额</span>}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 标的与板块 */}
      <Card>
        <CardHeader>
          <CardTitle>标的与板块</CardTitle>
          <CardDescription>
            「刷新行情」自动填高点、本轮低点、各自日期和当前价（近 3 年日线），也可手工改。类型选「现金」时无需填行情，用于核算补仓弹药。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {inputs.assets.map((a) => {
            const qHigh = changeRate(a.queryPrice, a.high);
            const qLow = changeRate(a.queryPrice, a.low);
            return (
              <div key={a.id} className="rounded-lg border border-slate-200 p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="space-y-2">
                  <Label>标的名称</Label>
                  <Input
                    placeholder="如 纳指ETF"
                    value={a.name}
                    onChange={(e) => updateAsset(a.id, { name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>类型</Label>
                  <Select value={a.type} onValueChange={(v: AssetType) => changeType(a.id, v)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>代码</Label>
                  <Input
                    placeholder="QQQ"
                    disabled={a.type === CASH}
                    value={a.code}
                    onChange={(e) => updateAsset(a.id, { code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>规划资金</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="板块放多少"
                    value={a.pool === 0 ? '' : a.pool}
                    onChange={(e) => updateAsset(a.id, { pool: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>当前实际资金</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="现在真实持有"
                    value={a.actual == null ? '' : a.actual}
                    onChange={(e) => updateAsset(a.id, { actual: parseNumOrNull(e.target.value) })}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full text-red-600"
                    onClick={() => removeAsset(a.id)}
                  >
                    删除
                  </Button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-2">
                  <Label>本轮高点</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="如 762"
                    disabled={a.type === CASH}
                    value={a.high == null ? '' : a.high}
                    onChange={(e) => updateAsset(a.id, { high: parseNumOrNull(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>高点日期</Label>
                  <Input
                    type="date"
                    disabled={a.type === CASH}
                    value={a.highDate}
                    onChange={(e) => updateAsset(a.id, { highDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>本轮低点</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="如 600"
                    disabled={a.type === CASH}
                    value={a.low == null ? '' : a.low}
                    onChange={(e) => updateAsset(a.id, { low: parseNumOrNull(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>低点日期</Label>
                  <Input
                    type="date"
                    disabled={a.type === CASH}
                    value={a.lowDate}
                    onChange={(e) => updateAsset(a.id, { lowDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>当前价(可选)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="填了自动判断"
                    disabled={a.type === CASH}
                    value={a.current == null ? '' : a.current}
                    onChange={(e) => updateAsset(a.id, { current: parseNumOrNull(e.target.value) })}
                  />
                </div>
              </div>

              <div className="mt-3 rounded-md bg-slate-50 p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-2">
                    <Label>查询日期</Label>
                    <Input
                      type="date"
                      disabled={a.type === CASH}
                      value={a.queryDate}
                      onChange={(e) =>
                        updateAsset(a.id, {
                          queryDate: e.target.value,
                          queryPrice: null,
                          queryResultDate: '',
                          queryExact: false,
                        })
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={a.type === CASH || queryingId === a.id}
                    onClick={() => handleQuery(a.id)}
                  >
                    {queryingId === a.id ? '查询中…' : '查询'}
                  </Button>
                </div>

                {a.queryPrice != null && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                    <span className="text-slate-500">
                      {a.queryResultDate && !a.queryExact ? `${a.queryResultDate} 收盘价 ` : '收盘价 '}
                      <b className="text-slate-800">{fmt(a.queryPrice)}</b>
                    </span>
                    <span className="text-slate-500">
                      相对本轮高点{' '}
                      {qHigh == null ? (
                        <span className="text-slate-400">需先填高点</span>
                      ) : (
                        <b className={qHigh >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                          {signedPct(qHigh)}（{qHigh >= 0 ? '涨' : '跌'}）
                        </b>
                      )}
                    </span>
                    <span className="text-slate-500">
                      相对本轮低点{' '}
                      {qLow == null ? (
                        <span className="text-slate-400">需先填低点</span>
                      ) : (
                        <b className={qLow >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                          {signedPct(qLow)}（{qLow >= 0 ? '涨' : '跌'}）
                        </b>
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
            );
          })}

          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={addAsset}>
              + 添加标的
            </Button>
            <Button type="button" variant="outline" onClick={fillSample}>
              填入示例数据
            </Button>
            <Button type="button" onClick={handleFetchQuotes} disabled={fetching}>
              {fetching ? fetchMsg || '拉取中…' : '刷新行情'}
            </Button>
          </div>

          <div className="flex justify-center pt-2">
            <Button type="button" size="lg" onClick={handleCalculate}>
              生成分档表
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && <LadderResultView result={result} />}

      {toast && (
        <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/* ============================== 结果渲染 ============================== */

function LadderResultView({ result }: { result: LadderResult }) {
  const s = result.summary;
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>汇总</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-6 text-sm text-slate-600">
            <span>
              总资金：<b className="text-base">{fmt(s.total ?? s.sumInvest + s.sumCash)}</b>
            </span>
            <span>
              标的规划合计：<b className="text-base">{fmt(s.sumInvest)}</b>
            </span>
            <span>
              现金规划：<b className="text-base">{fmt(s.sumCash)}</b>
            </span>
            <span>
              实盘合计：<b className="text-base">{fmt(s.sumActual)}</b>
            </span>
            {s.total != null && (
              <span>
                未分配：<b className="text-base">{fmt(s.rest)}</b>
              </span>
            )}
            {s.overTotal && <span className="font-semibold text-red-600">规划合计超过总资金</span>}
            {!s.hasCash && <span className="font-semibold text-red-600">未设置现金模块</span>}
          </div>
        </CardContent>
      </Card>

      {result.assets.map((r) => (
        <AssetResultCard key={r.asset.code + r.asset.name} r={r} />
      ))}

      {s.hasCash && <CashCard result={result} />}
    </div>
  );
}

function AssetResultCard({ r }: { r: LadderAssetResult }) {
  const { asset, profile: p } = r;
  const H = asset.high;
  const C = asset.current;
  const L = asset.low;

  const rangePos = useMemo(() => {
    if (H == null || L == null || H <= L || C == null) return null;
    let pos = (C - L) / (H - L);
    pos = Math.max(0, Math.min(1, pos));
    return Math.round(pos * 100);
  }, [H, L, C]);

  const rangeTag = useMemo(() => {
    if (H == null || L == null || H <= L || C == null || rangePos == null) return null;
    if (C > H) return { tag: '已创新高', note: `建议把高点更新为 ${fmt(C)}，重新开始一轮` };
    if (C <= L) return { tag: '已创新低', note: `低点已失效，建议更新为 ${fmt(C)}，并放慢加仓节奏` };
    if (rangePos < 25) return { tag: '贴近下沿', note: '' };
    if (rangePos < 50) return { tag: '中低位', note: '' };
    if (rangePos < 75) return { tag: '中高位', note: '' };
    return { tag: '贴近上沿', note: '' };
  }, [H, L, C, rangePos]);

  const dimBuy = r.mode === 'up' || r.mode === 'frozen';
  const dimSell = r.mode === 'down' || r.mode === 'frozen';

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-base font-semibold">{asset.name || '未命名'}</span>
          <Badge variant="secondary">{asset.type}</Badge>
          <span className="text-xs text-slate-500">
            规划 {fmt(asset.pool)} ｜ 底仓 {fmt(r.baseAmt)} ({pct(p.base)}) ｜ 上限 {fmt(r.capAmt)} ({pct(p.cap)})
          </span>
        </div>

        {(H != null || L != null) && (
          <div className="mt-1 text-xs text-slate-500">
            {H != null && <>本轮高点 {fmt(H)}{asset.highDate ? `（${asset.highDate}）` : ''}</>}
            {H != null && L != null && ' ｜ '}
            {L != null && <>本轮低点 {fmt(L)}{asset.lowDate ? `（${asset.lowDate}）` : ''}</>}
          </div>
        )}

        {/* 状态条 */}
        <StateBar r={r} />

        {/* 区间位置 */}
        {rangePos == null ? (
          <p className="mt-2 text-xs text-slate-400">未填「本轮低点」或「当前价」，无法显示区间位置。</p>
        ) : (
          <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
            <span className="whitespace-nowrap">区间位置</span>
            <div className="relative h-1.5 flex-1 rounded-full bg-slate-200">
              <div
                className="absolute left-0 top-0 h-full rounded-full bg-emerald-600/30"
                style={{ width: rangePos + '%' }}
              />
              <div
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600 shadow"
                style={{ left: rangePos + '%' }}
              />
            </div>
            <span className="font-mono text-slate-700">{rangePos}%</span>
            {rangeTag && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{rangeTag.tag}</span>
            )}
            {rangeTag?.note && <span className="text-amber-700">· {rangeTag.note}</span>}
          </div>
        )}

        {/* ① 补仓阶梯 */}
        <div className={dimBuy ? 'mt-5 opacity-45' : 'mt-5'}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">① 下跌趋势 · 补仓阶梯</span>
            <Badge className="bg-red-50 text-red-700">回撤越深，仓位越重</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {r.mode === 'frozen'
              ? '已跌破前低，本轮补仓暂停 —— 阶梯前提已失效，不要再往下加。'
              : '按「本轮最深回撤」判断仓位：跌到哪一档就锁在哪一档，反弹不自动减仓。'}
          </p>
          <Table className="mt-1">
            <TableHeader>
              <TableRow>
                <TableHead>回撤</TableHead>
                <TableHead className="text-right">触发价</TableHead>
                <TableHead className="text-right">本档加仓</TableHead>
                <TableHead className="text-right">累计仓位</TableHead>
                <TableHead className="text-right">累计金额</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.buyRows.map((b, i) => {
                const next = r.mode === 'down' && r.pos.hit === i;
                const done = r.mode === 'down' && r.pos.hit > i;
                return (
                  <TableRow key={i} className={next ? 'bg-amber-50' : done ? 'text-slate-400' : ''}>
                    <TableCell>
                      -{pct(b.dd)}
                      {next ? ' ◀ 当前锁定' : ''}
                    </TableCell>
                    <TableCell className="text-right">{b.trigger != null ? fmt(b.trigger) : '—'}</TableCell>
                    <TableCell className="text-right">+{pts(b.add)} 点</TableCell>
                    <TableCell className="text-right">{pct(b.cumFrac)}</TableCell>
                    <TableCell className="text-right">{fmt(b.cumAmt)}</TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="text-amber-700">
                <TableCell>超过 -{pct(r.buyRows[r.buyRows.length - 1].dd)}</TableCell>
                <TableCell className="text-right">—</TableCell>
                <TableCell className="text-right">停止加仓</TableCell>
                <TableCell className="text-right">{pct(p.cap)}</TableCell>
                <TableCell className="text-right">{fmt(r.capAmt)} 硬扛</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        {/* ② 止盈阶梯 */}
        <div className={dimSell ? 'mt-5 opacity-45' : 'mt-5'}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">② 上涨趋势 · 止盈阶梯</span>
            <Badge className="bg-emerald-50 text-emerald-700">逐档减仓，底仓不动</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            按「减仓点数」执行，减完不低于底仓 {pct(p.base)}（{fmt(r.baseAmt)}）。右两列以满仓 {pct(p.cap)} 起算。
          </p>
          <Table className="mt-1">
            <TableHeader>
              <TableRow>
                <TableHead>反弹位置</TableHead>
                <TableHead className="text-right">触发价</TableHead>
                <TableHead className="text-right">减仓点数</TableHead>
                <TableHead className="text-right">减后仓位</TableHead>
                <TableHead className="text-right">减后金额</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.sellRows.map((s, i) => {
                const cutTxt = s.cut === null ? '清空波段仓' : '-' + pts(s.cut) + ' 点';
                return (
                  <TableRow key={i} className={s.cut === null ? 'bg-slate-50 text-slate-600' : ''}>
                    <TableCell>{s.label}</TableCell>
                    <TableCell className="text-right">{s.trigger != null ? fmt(s.trigger) : '—'}</TableCell>
                    <TableCell className="text-right">{cutTxt}</TableCell>
                    <TableCell className="text-right">{pct(s.afterFrac)}</TableCell>
                    <TableCell className="text-right">{fmt(s.afterAmt)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* ③ 上行减仓阶梯 */}
        {r.upRows ? (
          <div className={r.inUp ? 'mt-5' : 'mt-5 opacity-45'}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">③ 以本轮低点起算 · 上行减仓阶梯</span>
              <Badge className="bg-emerald-50 text-emerald-700">涨幅基准换成低点</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              基准是本轮低点 {fmt(L)}，不是前高 —— 创新高后涨幅不会失真。
              {r.gainNow != null
                ? `当前距低点 ${r.gainNow >= 0 ? '+' : ''}${pct(r.gainNow)}${r.inUp ? '，已进入减仓区' : '，尚未进入减仓区'}。`
                : ''}
              右两列以满仓 {pct(p.cap)} 起算。
            </p>
            <Table className="mt-1">
              <TableHeader>
                <TableRow>
                  <TableHead>距低点涨幅</TableHead>
                  <TableHead className="text-right">触发价</TableHead>
                  <TableHead className="text-right">减仓点数</TableHead>
                  <TableHead className="text-right">减后仓位</TableHead>
                  <TableHead className="text-right">减后金额</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.upRows.map((u, i) => {
                  const cutTxt = u.cut === null ? '清空波段仓' : '-' + pts(u.cut) + ' 点';
                  const done = r.gainNow != null && r.gainNow >= u.gain;
                  return (
                    <TableRow
                      key={i}
                      className={u.cut === null ? 'bg-slate-50 text-slate-600' : done ? 'text-slate-400' : ''}
                    >
                      <TableCell>+{pct(u.gain)}</TableCell>
                      <TableCell className="text-right">{fmt(u.trigger)}</TableCell>
                      <TableCell className="text-right">{cutTxt}</TableCell>
                      <TableCell className="text-right">{pct(u.afterFrac)}</TableCell>
                      <TableCell className="text-right">{fmt(u.afterAmt)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="mt-5 opacity-45">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">③ 以本轮低点起算 · 上行减仓阶梯</span>
              <Badge variant="secondary">涨幅基准换成低点</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">需要填「本轮低点」才能计算，或低点高于前高（数据可能有误）。</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StateBar({ r }: { r: LadderAssetResult }) {
  const { asset } = r;
  const C = asset.current;

  if (r.mode === 'idle') {
    return (
      <div className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-sm text-slate-600">
        未填当前价 —— 两张表都列出来，按自己的实际情况对照使用。
      </div>
    );
  }

  if (r.mode === 'down') {
    const hitTxt = r.pos.hit >= 0 ? `已加到第 ${r.pos.hit + 1} 档` : '尚未触发任何补仓档，仅持底仓';
    return (
      <div className="mt-3 rounded-lg border-l-4 border-red-400 bg-red-50 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-red-700">{r.isRebound ? '下跌后反弹' : '下跌趋势'}</span>
          <Badge className="bg-red-100 text-red-700">看补仓表</Badge>
          <span className="font-mono text-lg font-bold">{pct(r.pos.cum)}</span>
          <span className="text-xs text-slate-500">仓位锁定</span>
        </div>
        <div className="mt-1 text-xs text-slate-600">
          当前价 {fmt(C)}，距高点 -{pct(r.dd ?? 0)}；本轮最深到过{' '}
          <b>-{pct(r.pos.deepest ?? r.dd ?? 0)}</b>，{hitTxt}。
          {r.isRebound && <b>反弹中不减仓</b>}
          {r.isRebound && '，仓位保持不动 —— 只有回到前高才按止盈表减。'}
        </div>
      </div>
    );
  }

  if (r.mode === 'frozen') {
    return (
      <div className="mt-3 rounded-lg border-l-4 border-amber-400 bg-amber-50 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-amber-700">已跌破前低</span>
          <Badge className="bg-amber-100 text-amber-700">加仓暂停</Badge>
          <span className="font-mono text-lg font-bold">{pct(r.pos.cum)}</span>
          <span className="text-xs text-slate-500">当前仓位</span>
        </div>
        <div className="mt-1 text-xs text-slate-600">
          当前价 {fmt(C)}（距高点 {pct(r.dd ?? 0)}）已跌破本轮低点 {fmt(asset.low)}，低点结构被破坏，补仓阶梯
          <b>冻结</b>。等价格站回 {fmt(asset.low)} 之上再恢复，并把低点更新为这次的新低。
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-lg border-l-4 border-emerald-400 bg-emerald-50 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-emerald-700">上涨趋势</span>
        <Badge className="bg-emerald-100 text-emerald-700">看止盈表</Badge>
        <span className="font-mono text-lg font-bold">{pct(r.profile.cap)}</span>
        <span className="text-xs text-slate-500">封顶仓位</span>
      </div>
      <div className="mt-1 text-xs text-slate-600">
        当前价 {fmt(C)}，已站上前高 +{pct(r.rise ?? 0)}，按止盈表逐档减仓。
      </div>
    </div>
  );
}

function CashCard({ result }: { result: LadderResult }) {
  const s = result.summary;
  const cashRows = result.cashAssets;

  return (
    <div className="space-y-4">
      {cashRows.map((c, idx) => {
        const actualCash = c.actual != null ? c.actual : c.pool;
        const enough = actualCash >= s.needCash;
        return (
          <Card key={idx}>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-base font-semibold">{c.name || '现金'}</span>
                <Badge className="bg-amber-50 text-amber-700">现金</Badge>
                <span className="text-xs text-slate-500">
                  规划现金 {fmt(c.pool)} ｜ 实际现金 {fmt(actualCash)}
                  {s.total != null && s.total > 0 ? ` ｜ 占总资金 ${pct(actualCash / s.total)}` : ''}
                </span>
              </div>

              <div className="mt-3 rounded-lg border-l-4 border-amber-400 bg-amber-50 p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-amber-700">现金储备</span>
                  <span className="font-mono text-lg font-bold">{fmt(actualCash)}</span>
                  <span className="text-xs text-slate-500">可动用的补仓弹药</span>
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  现持底仓合计 {fmt(s.baseTotal)}，全市场跌到封顶后持仓合计 {fmt(s.capTotal)}。
                </div>
              </div>

              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">补仓弹药核算</span>
                  <Badge className="bg-amber-50 text-amber-700">压力测试</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">假设所有标的都跌到各自封顶仓位，需要额外投入多少现金。</p>

                <Table className="mt-1">
                  <TableHeader>
                    <TableRow>
                      <TableHead>标的</TableHead>
                      <TableHead>底仓 → 封顶</TableHead>
                      <TableHead className="text-right">需追加投入</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.assets.map((a) => {
                      const need = (a.profile.cap - a.profile.base) * (a.asset.pool || 0);
                      return (
                        <TableRow key={a.asset.code + a.asset.name}>
                          <TableCell>
                            {a.asset.name || '未命名'}
                            <span className="text-slate-400">（{a.asset.type}）</span>
                          </TableCell>
                          <TableCell>
                            {pct(a.profile.base)} → {pct(a.profile.cap)}
                          </TableCell>
                          <TableCell className="text-right">{fmt(need)}</TableCell>
                        </TableRow>
                      );
                    })}
                    <TableRow className="border-t-2 font-semibold">
                      <TableCell>合计需求</TableCell>
                      <TableCell>—</TableCell>
                      <TableCell className="text-right">{fmt(s.needCash)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-slate-500">可用现金</p>
                    <p className="font-semibold">{fmt(actualCash)}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-slate-500">{enough ? '富余' : '缺口'}</p>
                    <p className={`font-semibold ${enough ? '' : 'text-amber-700'}`}>
                      {fmt(Math.abs(actualCash - s.needCash))}
                    </p>
                  </div>
                </div>

                <div
                  className={`mt-3 rounded-lg border-l-4 p-3 text-sm ${
                    enough ? 'border-emerald-400 bg-emerald-50' : 'border-red-400 bg-red-50'
                  }`}
                >
                  {enough ? (
                    <span className="font-semibold text-emerald-700">
                      现金足以支撑全部标的跌到封顶，每条阶梯都打得出去。
                    </span>
                  ) : (
                    <span className="font-semibold text-red-600">
                      现金缺口 {fmt(s.needCash - actualCash)}，深跌时后面几档补不满，需要下调仓位上限或增加现金储备。
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
