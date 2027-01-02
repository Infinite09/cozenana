'use client';

import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchAssetQuote } from '@/lib/quote-fetch';
import type { Trade } from '@/lib/trade-store';

interface Level {
  price: number;
  amount: number;
  count: number;
}

interface Latest {
  price: number;
  date: string;
}

function fmt(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function compact(n: number): string {
  return n >= 10000 ? (n / 10000).toFixed(n % 10000 === 0 ? 0 : 1) + '万' : String(n);
}

// 同一成交价的记录合并成一个价位
function aggregate(list: Trade[]): Level[] {
  const map = new Map<number, Level>();
  for (const r of list) {
    const p = Number(r.price);
    const a = Number(r.amount) || 0;
    if (!isFinite(p) || !isFinite(a)) continue;
    const lv = map.get(p);
    if (lv) {
      lv.amount += a;
      lv.count += 1;
    } else {
      map.set(p, { price: p, amount: a, count: 1 });
    }
  }
  return Array.from(map.values()).sort((x, y) => x.price - y.price);
}

export default function TradeAnalysis({ rows }: { rows: Trade[] }) {
  const buys = useMemo(() => rows.filter((r) => r.side === 'buy'), [rows]);
  const skipped = rows.length - buys.length;

  const byCode = useMemo(() => {
    const map = new Map<string, Trade[]>();
    for (const r of buys) {
      const arr = map.get(r.code);
      if (arr) arr.push(r);
      else map.set(r.code, [r]);
    }
    return map;
  }, [buys]);
  const codeKey = Array.from(byCode.keys()).join(',');
  const codes = codeKey ? codeKey.split(',') : [];

  // 各代码的最新收盘价，用作图上的参考线
  const [latest, setLatest] = useState<Record<string, Latest | null>>({});
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const code of codeKey.split(',').filter(Boolean)) {
        try {
          const q = await fetchAssetQuote(code);
          if (alive) setLatest((prev) => ({ ...prev, [code]: { price: q.current, date: q.lastDate } }));
        } catch {
          if (alive) setLatest((prev) => ({ ...prev, [code]: null }));
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [codeKey]);

  if (codes.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-400">
          勾选的记录里没有加仓记录。返回后勾选加仓记录，再点「分析」。
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {codes.map((code) => {
        const list = byCode.get(code) || [];
        const levels = aggregate(list);
        const total = levels.reduce((s, l) => s + l.amount, 0);
        const weighted = total > 0 ? levels.reduce((s, l) => s + l.price * l.amount, 0) / total : NaN;
        const cur = latest[code];
        const below = cur ? levels.filter((l) => l.price < cur.price).reduce((s, l) => s + l.amount, 0) : 0;
        const prices = levels.map((l) => l.price);
        const lo = Math.min(...prices, cur ? cur.price : Infinity);
        const hi = Math.max(...prices, cur ? cur.price : -Infinity);
        const pad = (hi - lo) * 0.08 || 1;
        const maxAmt = Math.max(...levels.map((l) => l.amount));
        const latestText = cur ? fmt(cur.price) : code in latest ? '获取失败' : '获取中...';

        return (
          <Card key={code}>
            <CardHeader>
              <CardTitle>加仓分析 · {code}</CardTitle>
              <CardDescription>横轴为成交价，纵轴为该价位的累计买入金额，共 {list.length} 笔</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
                <span>
                  累计买入 <b className="text-base">{fmt(total)}</b>
                </span>
                <span>
                  加权买入价 <b className="text-base">{fmt(weighted)}</b>
                </span>
                <span>
                  最新收盘价 <b className="text-base">{latestText}</b>
                  {cur && <span className="text-xs text-slate-400">（{cur.date}）</span>}
                </span>
              </div>

              {cur && (
                <p className="text-xs text-slate-500">
                  最新价以下买入 {fmt(below)}（{total > 0 ? ((below / total) * 100).toFixed(0) : 0}%）
                </p>
              )}

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={levels} margin={{ top: 16, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="price"
                      type="number"
                      domain={[lo - pad, hi + pad]}
                      tickFormatter={(v) => String(Math.round(Number(v)))}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      domain={[0, maxAmt * 1.15]}
                      tickFormatter={(v) => compact(Number(v))}
                      tick={{ fontSize: 10 }}
                      width={48}
                    />
                    <Tooltip formatter={(v) => [fmt(Number(v)), '买入金额']} labelFormatter={(l) => '成交价 ' + l} />
                    {cur && (
                      <ReferenceLine
                        x={cur.price}
                        stroke="#f59e0b"
                        strokeDasharray="4 4"
                        label={{ value: '最新价 ' + fmt(cur.price), position: 'insideTopLeft', fill: '#b45309', fontSize: 11 }}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="amount"
                      stroke="#0d9488"
                      strokeWidth={2}
                      dot={{ r: 4, fill: '#0d9488', strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>成交价</TableHead>
                    <TableHead className="text-right">笔数</TableHead>
                    <TableHead className="text-right">买入金额</TableHead>
                    <TableHead className="text-right">占比</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {levels.map((l) => (
                    <TableRow key={l.price}>
                      <TableCell className="font-mono">{fmt(l.price)}</TableCell>
                      <TableCell className="text-right">{l.count}</TableCell>
                      <TableCell className="text-right font-mono">{fmt(l.amount)}</TableCell>
                      <TableCell className="text-right">{total > 0 ? ((l.amount / total) * 100).toFixed(1) + '%' : '—'}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold">
                    <TableCell>合计</TableCell>
                    <TableCell className="text-right">{list.length}</TableCell>
                    <TableCell className="text-right font-mono">{fmt(total)}</TableCell>
                    <TableCell className="text-right">100%</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}

      {skipped > 0 && <p className="text-xs text-slate-400">已忽略 {skipped} 条减仓记录，只分析加仓。</p>}
    </div>
  );
}
