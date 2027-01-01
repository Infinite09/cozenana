'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { TYPES, type AssetType } from '@/lib/ladder-rules';
import { loadHoldings, saveHoldings, type HoldingRecord } from '@/lib/holdings-store';

const COLORS: Record<AssetType, string> = {
  美股: '#2563eb',
  红利: '#10b981',
  黄金: '#f59e0b',
  现金: '#94a3b8',
};

function fmt(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export default function HoldingsPanel() {
  const [records, setRecords] = useState<HoldingRecord[]>(() => loadHoldings());
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [amounts, setAmounts] = useState<Record<AssetType, string>>({ 美股: '', 红利: '', 黄金: '', 现金: '' });
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const latest = records[0];

  const total = useMemo(() => {
    if (!latest) return 0;
    return TYPES.reduce((s, t) => s + (latest.values[t] || 0), 0);
  }, [latest]);

  const pieData = useMemo(() => {
    if (!latest) return [];
    return TYPES.map((t) => ({ name: t, value: latest.values[t] || 0 })).filter((d) => d.value > 0);
  }, [latest]);

  const handleSave = () => {
    const values = TYPES.reduce<Record<AssetType, number>>(
      (acc, t) => {
        acc[t] = parseFloat(amounts[t]) || 0;
        return acc;
      },
      { 美股: 0, 红利: 0, 黄金: 0, 现金: 0 },
    );

    if (TYPES.every((t) => values[t] === 0)) {
      setToast('请至少填一个模块的金额');
      return;
    }

    const now = new Date();
    const rec: HoldingRecord = {
      id: 'h' + Date.now(),
      time: date + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()),
      values,
    };
    const next = [rec, ...records];
    saveHoldings(next);
    setRecords(next);
    setAmounts({ 美股: '', 红利: '', 黄金: '', 现金: '' });
    setToast('已保存持仓');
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
        <CardDescription>记录真实持仓，饼图展示各模块金额分布</CardDescription>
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
                          <Cell key={i} fill={COLORS[entry.name as AssetType]} />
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
                <p className="mt-2 text-center text-xs text-slate-500">更新时间：{latest.time}</p>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {TYPES.map((t) => {
                    const v = latest.values[t] || 0;
                    const pct = total > 0 ? Math.round((v / total) * 100) : 0;
                    return (
                      <div key={t} className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[t] }} />
                        <span className="text-slate-500">{t}</span>
                        <span className="ml-auto font-medium">{fmt(v)}</span>
                        <span className="w-10 text-right text-xs text-slate-400">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                还没有持仓，右侧填好金额保存后这里会显示饼图。
              </div>
            )}
          </div>

          {/* 输入 */}
          <div>
            <div className="space-y-2">
              <Label>日期</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="mt-3 space-y-3">
              {TYPES.map((t) => (
                <div key={t} className="space-y-2">
                  <Label>{t}</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="金额（同一单位）"
                    value={amounts[t]}
                    onChange={(e) => setAmounts((prev) => ({ ...prev, [t]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <Button className="mt-4 w-full" onClick={handleSave}>
              保存持仓
            </Button>
          </div>
        </div>

        {/* 历史 */}
        {records.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">历史持仓</p>
            <div className="divide-y rounded-lg border">
              {records.map((r) => {
                const t = TYPES.reduce((s, k) => s + (r.values[k] || 0), 0);
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-sm">
                    <span className="text-slate-500">{r.time}</span>
                    <span className="font-medium">总计 {fmt(t)}</span>
                    <span className="text-xs text-slate-400">
                      {TYPES.map((k) => `${k} ${fmt(r.values[k] || 0)}`).join(' ｜ ')}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto text-red-600"
                      onClick={() => handleDelete(r.id)}
                    >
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
