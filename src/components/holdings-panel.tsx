'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { loadHoldings, saveHoldings, type HoldingEntry, type HoldingRecord } from '@/lib/holdings-store';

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

export default function HoldingsPanel() {
  const [records, setRecords] = useState<HoldingRecord[]>(() => loadHoldings());
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [draft, setDraft] = useState<HoldingEntry[]>([]);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const latest = records[0];

  const total = useMemo(() => {
    if (!latest) return 0;
    return latest.entries.reduce((s, e) => s + (e.amount || 0), 0);
  }, [latest]);

  const pieData = useMemo(() => {
    if (!latest) return [];
    return latest.entries.filter((e) => e.amount > 0).map((e) => ({ name: e.name, value: e.amount }));
  }, [latest]);

  const draftTotal = useMemo(() => draft.reduce((s, e) => s + e.amount, 0), [draft]);

  const addEntry = () => {
    const n = name.trim();
    const a = parseFloat(amount);
    if (!n) {
      setToast('请填产品名称');
      return;
    }
    if (!isFinite(a) || a <= 0) {
      setToast('请填有效金额');
      return;
    }
    setDraft((prev) => [...prev, { name: n, amount: a }]);
    setName('');
    setAmount('');
  };

  const removeDraft = (idx: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    if (!draft.length) {
      setToast('请先添加至少一条产品');
      return;
    }
    const rec: HoldingRecord = { id: 'h' + Date.now(), time: nowTime(), entries: draft };
    const next = [rec, ...records];
    saveHoldings(next);
    setRecords(next);
    setDraft([]);
    setToast('已记录持仓');
  };

  const handleDelete = (id: string) => {
    const next = records.filter((r) => r.id !== id);
    saveHoldings(next);
    setRecords(next);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>持仓</CardTitle>
        <CardDescription>产品名称和金额你自己填，填完一键记时间</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* 饼图 */}
          <div>
            {latest ? (
              <>
                <div className="relative h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={70}
                        outerRadius={100}
                        paddingAngle={2}
                        strokeWidth={1}
                      >
                        {pieData.map((entry, i) => (
                          <Cell key={entry.name + '-' + i} fill={PALETTE[i % PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => fmt(Number(value))} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xs text-slate-400">总金额</span>
                    <span className="text-2xl font-bold">{fmt(total)}</span>
                  </div>
                </div>
                <p className="mt-2 text-center text-xs text-slate-500">记录时间：{latest.time}</p>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {latest.entries.map((e, i) => {
                    const pct = total > 0 ? Math.round((e.amount / total) * 100) : 0;
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                        <span className="truncate text-slate-500">{e.name}</span>
                        <span className="ml-auto font-medium">{fmt(e.amount)}</span>
                        <span className="w-10 text-right text-xs text-slate-400">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                还没有持仓，右侧填好产品保存后这里会显示饼图。
              </div>
            )}
          </div>

          {/* 输入 */}
          <div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-3">
              <div className="space-y-2">
                <Label>产品名称</Label>
                <Input placeholder="如 纳指-某APP" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>金额</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="金额"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button type="button" variant="outline" onClick={addEntry}>
                  添加
                </Button>
              </div>
            </div>

            {draft.length > 0 && (
              <div className="mt-3 divide-y rounded-lg border">
                {draft.map((e, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="text-slate-700">{e.name}</span>
                    <span className="ml-auto font-medium">{fmt(e.amount)}</span>
                    <Button variant="ghost" size="sm" className="text-red-600" onClick={() => removeDraft(i)}>
                      删除
                    </Button>
                  </div>
                ))}
                <div className="flex items-center px-3 py-2 text-sm">
                  <span className="text-slate-500">本组合计</span>
                  <span className="ml-auto font-semibold">{fmt(draftTotal)}</span>
                </div>
              </div>
            )}

            <Button className="mt-4 w-full" onClick={handleSave} disabled={!draft.length}>
              保存持仓（记时间）
            </Button>
          </div>
        </div>

        {/* 历史 */}
        {records.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">历史持仓</p>
            <div className="divide-y rounded-lg border">
              {records.map((r) => {
                const t = r.entries.reduce((s, e) => s + (e.amount || 0), 0);
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-sm">
                    <span className="text-slate-500">{r.time}</span>
                    <span className="font-medium">总计 {fmt(t)}</span>
                    <span className="text-xs text-slate-400">
                      {r.entries.map((e) => `${e.name} ${fmt(e.amount)}`).join(' ｜ ')}
                    </span>
                    <Button variant="ghost" size="sm" className="ml-auto text-red-600" onClick={() => handleDelete(r.id)}>
                      删除
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
