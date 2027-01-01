'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { listEntries, addEntry, deleteProduct, type HoldingEntry } from '@/lib/holdings-store';

const PALETTE = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#14b8a6',
];

const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function fmt(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nowTime(): string {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

interface Product {
  name: string;
  entries: HoldingEntry[];
  latestAmount: number;
  latestTime: string;
}

export default function HoldingsPanel() {
  const [entries, setEntries] = useState<HoldingEntry[]>([]);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [updateAmount, setUpdateAmount] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let mounted = true;
    listEntries().then((r) => {
      if (mounted) setEntries(r);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const products = useMemo<Product[]>(() => {
    const map = new Map<string, HoldingEntry[]>();
    for (const e of entries) {
      const arr = map.get(e.name);
      if (arr) arr.push(e);
      else map.set(e.name, [e]);
    }
    const list = Array.from(map.entries()).map(([name, es]) => {
      const sorted = es.slice().sort((a, b) => a.time.localeCompare(b.time));
      const latest = sorted[sorted.length - 1];
      return { name, entries: sorted, latestAmount: latest.amount, latestTime: latest.time };
    });
    return list.sort((a, b) => b.latestAmount - a.latestAmount);
  }, [entries]);

  const total = useMemo(() => products.reduce((s, p) => s + p.latestAmount, 0), [products]);

  // 总金额变化：按月聚合，每月取最后一次变动后的总金额
  const monthly = useMemo(() => {
    const sorted = [...entries].sort((a, b) => a.time.localeCompare(b.time));
    const map = new Map<string, number>();
    const byMonth = new Map<string, number>();
    for (const e of sorted) {
      map.set(e.name, e.amount);
      const totalNow = Array.from(map.values()).reduce((s, v) => s + v, 0);
      byMonth.set(e.time.slice(0, 7), totalNow);
    }
    const lastEntry = sorted[sorted.length - 1];
    const year = lastEntry ? lastEntry.time.slice(0, 4) : String(new Date().getFullYear());
    return MONTH_LABELS.map((m, i) => ({
      month: m,
      total: byMonth.get(year + '-' + pad(i + 1)) ?? 0,
    }));
  }, [entries]);

  const refresh = async () => {
    setEntries(await listEntries());
  };

  const handleAdd = async () => {
    const n = newName.trim();
    const a = parseFloat(newAmount);
    if (!n) {
      setToast('请填产品名称');
      return;
    }
    if (!isFinite(a) || a <= 0) {
      setToast('请填有效金额');
      return;
    }
    await addEntry(n, a, nowTime());
    await refresh();
    setNewName('');
    setNewAmount('');
    setToast('已添加产品');
  };

  const handleUpdate = async (name: string) => {
    const a = parseFloat(updateAmount);
    if (!isFinite(a) || a <= 0) {
      setToast('请填有效金额');
      return;
    }
    await addEntry(name, a, nowTime());
    await refresh();
    setUpdateAmount('');
    setToast('已更新金额');
  };

  const handleDelete = async (name: string) => {
    if (!window.confirm(`删除产品「${name}」及其全部记录？`)) return;
    await deleteProduct(name);
    await refresh();
    if (expanded === name) setExpanded(null);
    setToast('已删除');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>持仓</CardTitle>
        <CardDescription>记录每个产品的金额与时间，点击产品可查看和更新金额变化</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 顶部一排：横向比例条 + 总金额变化柱状图 */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 横向比例条 */}
          <div>
            {products.length > 0 ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-slate-400">总金额</span>
                  <span className="text-2xl font-bold">{fmt(total)}</span>
                </div>
                <div className="mt-2 flex h-6 w-full overflow-hidden rounded-full bg-slate-100">
                  {products
                    .filter((p) => p.latestAmount > 0)
                    .map((p, i) => {
                      const w = total > 0 ? (p.latestAmount / total) * 100 : 0;
                      return (
                        <div key={p.name} style={{ width: w + '%', backgroundColor: PALETTE[i % PALETTE.length] }} />
                      );
                    })}
                </div>
                <div className="mt-3 space-y-2 text-sm">
                  {products.map((p, i) => {
                    const pct = total > 0 ? Math.round((p.latestAmount / total) * 100) : 0;
                    return (
                      <div key={p.name} className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                        <span className="truncate text-slate-500">{p.name}</span>
                        <span className="ml-auto font-medium">{fmt(p.latestAmount)}</span>
                        <span className="w-10 text-right text-xs text-slate-400">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-slate-400">
                还没有持仓，下方添加第一个产品。
              </div>
            )}
          </div>

          {/* 总金额变化柱状图（12 个月） */}
          <div>
            {products.length > 0 ? (
              <div className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-slate-400">总金额变化</span>
                  <span className="text-xs text-slate-400">（每月取最后一次）</span>
                </div>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthly} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 10 }} width={52} tickFormatter={(v) => fmt(Number(v))} />
                      <Tooltip formatter={(v) => fmt(Number(v))} />
                      <Bar dataKey="total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-slate-400">
                暂无数据。
              </div>
            )}
          </div>
        </div>

        {/* 底部：添加产品 + 产品列表 */}
        <div className="space-y-4">
          <div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-3">
              <div className="space-y-2">
                <Label>产品名称</Label>
                <Input placeholder="如 南方纳指" value={newName} onChange={(e) => setNewName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>金额</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="金额"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button type="button" variant="outline" onClick={handleAdd}>
                  添加
                </Button>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-400">只有新增产品时才点「添加」；更新已有产品金额请点下面的产品。</p>
          </div>

          {products.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">产品</p>
              <div className="divide-y rounded-lg border">
                {products.map((p, i) => {
                  const isOpen = expanded === p.name;
                  return (
                    <div key={p.name}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                        onClick={() => {
                          setExpanded(isOpen ? null : p.name);
                          setUpdateAmount('');
                        }}
                      >
                        <span className="w-6 shrink-0 text-right text-xs text-slate-400">{i + 1}</span>
                        <span className="font-medium text-slate-700">{p.name}</span>
                        <span className="ml-auto font-medium">{fmt(p.latestAmount)}</span>
                        <span className="w-32 text-right text-xs text-slate-400">{p.latestTime}</span>
                      </button>

                      {isOpen && (
                        <div className="border-t bg-slate-50 px-4 py-3">
                          <div className="grid grid-cols-[1fr_auto] gap-3">
                            <div className="space-y-2">
                              <Label>更新金额（上次：{fmt(p.latestAmount)}）</Label>
                              <Input
                                type="number"
                                min="0"
                                step="any"
                                placeholder={fmt(p.latestAmount)}
                                value={updateAmount}
                                onChange={(e) => setUpdateAmount(e.target.value)}
                              />
                            </div>
                            <div className="flex items-end">
                              <Button type="button" variant="outline" onClick={() => handleUpdate(p.name)}>
                                更新
                              </Button>
                            </div>
                          </div>

                          <div className="mt-3 space-y-1">
                            <p className="text-xs text-slate-400">金额变化记录</p>
                            {[...p.entries].reverse().map((e, i) => (
                              <div key={i} className="flex items-center justify-between text-sm">
                                <span className="text-slate-500">{e.time}</span>
                                <span className="font-medium">{fmt(e.amount)}</span>
                              </div>
                            ))}
                          </div>

                          <div className="mt-3 text-right">
                            <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleDelete(p.name)}>
                              删除产品
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {toast && (
          <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
