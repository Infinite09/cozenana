'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fetchAssetQuote, fetchCloseByDate } from '@/lib/quote-fetch';

function fmt(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

interface LookupData {
  high: number;
  highDate: string;
  low: number | null;
  lowDate: string | null;
  price: number;
  priceDate: string;
  exact: boolean;
}

export default function QuoteLookup({ onResult }: { onResult?: (r: { vsHighPct: number; vsLowPct: number | null }) => void }) {
  const [code, setCode] = useState('QQQ');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<LookupData | null>(null);

  const handleQuery = async () => {
    if (!code.trim()) {
      setError('请填产品代码');
      return;
    }
    if (!date) {
      setError('请选查询日期');
      return;
    }
    setLoading(true);
    setError('');
    setData(null);
    try {
      const [q, c] = await Promise.all([fetchAssetQuote(code.trim()), fetchCloseByDate(code.trim(), date)]);
      setData({
        high: q.high,
        highDate: q.highDate,
        low: q.low,
        lowDate: q.lowDate,
        price: c.price,
        priceDate: c.date,
        exact: c.exact,
      });
      onResult?.({
        vsHighPct: ((c.price - q.high) / q.high) * 100,
        vsLowPct: q.low != null ? ((c.price - q.low) / q.low) * 100 : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '查询失败');
    } finally {
      setLoading(false);
    }
  };

  const vsHigh = data ? ((data.price - data.high) / data.high) * 100 : null;
  const vsLow = data && data.low != null ? ((data.price - data.low) / data.low) * 100 : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>行情参考</CardTitle>
        <CardDescription>按代码查最近高低点，选日期看该日价格与涨跌幅（填触发档位时参考）</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
          <div className="space-y-2">
            <Label>产品代码</Label>
            <Input placeholder="如 QQQ" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>查询日期</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button onClick={handleQuery} disabled={loading}>
            {loading ? '查询中...' : '查询'}
          </Button>
        </div>

        {error && <div className="text-sm text-red-600">{error}</div>}

        {data && (
          <div className="space-y-2 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <span className="text-slate-600">
                本轮高点 <b className="text-slate-900">{fmt(data.high)}</b>（{data.highDate}）
              </span>
              <span className="text-slate-600">
                本轮低点 <b className="text-slate-900">{data.low != null ? fmt(data.low) : '—'}</b>（{data.lowDate ?? '—'}）
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="text-slate-600">
                收盘价 <b className="text-slate-900">{fmt(data.price)}</b>（{data.priceDate}
                {!data.exact ? '，最近交易日' : ''}）
              </span>
              {vsHigh != null && (
                <span className={vsHigh >= 0 ? 'font-medium text-red-600' : 'font-medium text-emerald-600'}>
                  相对高点 {vsHigh >= 0 ? '+' : ''}
                  {vsHigh.toFixed(1)}%（{vsHigh >= 0 ? '涨' : '跌'}）
                </span>
              )}
              {vsLow != null && (
                <span className={vsLow >= 0 ? 'font-medium text-red-600' : 'font-medium text-emerald-600'}>
                  相对低点 {vsLow >= 0 ? '+' : ''}
                  {vsLow.toFixed(1)}%（{vsLow >= 0 ? '涨' : '跌'}）
                </span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
