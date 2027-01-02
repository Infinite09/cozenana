'use client';

import { useEffect, useMemo, useState } from 'react';
import QuoteLookup from '@/components/quote-lookup';
import TradeAnalysis from '@/components/trade-analysis';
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
import { exportCsv } from '@/lib/export-csv';
import { listEntries } from '@/lib/holdings-store';
import {
  deleteTrade,
  insertTrade,
  listTrades,
  type Trade,
  type TradeCategory,
  type TradeSide,
} from '@/lib/trade-store';

const CATEGORIES: TradeCategory[] = ['美股', '红利', '黄金'];

function fmt(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

export default function TradeRecords() {
  const [rows, setRows] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(false);

  const [tradeDate, setTradeDate] = useState('');
  const [code, setCode] = useState('QQQ');
  const [holdingNames, setHoldingNames] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TradeCategory>('美股');
  const [side, setSide] = useState<TradeSide>('buy');
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [tier, setTier] = useState('');
  const [riseFromLow, setRiseFromLow] = useState('');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState('');
  const [selected, setSelected] = useState<Set<string | number>>(new Set());
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [view, setView] = useState<'list' | 'analysis'>('list');

  useEffect(() => {
    setTradeDate(new Date().toISOString().split('T')[0]);
    load();
    (async () => {
      try {
        const entries = await listEntries();
        setHoldingNames(Array.from(new Set(entries.map((e) => e.name.trim()).filter(Boolean))));
      } catch {
        // 读取失败则下拉为空，仍可手动输入
      }
    })();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await listTrades());
    } catch {
      setToast('读取交易记录失败');
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    const buys = rows.filter((r) => r.side === 'buy');
    const sells = rows.filter((r) => r.side === 'sell');
    const inAmt = buys.reduce((s, r) => s + (+r.amount || 0), 0);
    const outAmt = sells.reduce((s, r) => s + (+r.amount || 0), 0);
    return {
      total: rows.length,
      buyCount: buys.length,
      sellCount: sells.length,
      inAmt,
      outAmt,
      net: inAmt - outAmt,
    };
  }, [rows]);

  const handleSave = async () => {
    if (!tradeDate) {
      setToast('请填交易日期');
      return;
    }
    if (!code.trim()) {
      setToast('请填代码');
      return;
    }
    const p = parseFloat(price);
    const a = parseFloat(amount);
    if (!isFinite(p) || p <= 0) {
      setToast('成交价无效');
      return;
    }
    if (!isFinite(a) || a <= 0) {
      setToast('金额无效');
      return;
    }

    const wasEditing = editingId != null;
    setLoading(true);
    try {
      await insertTrade({
        trade_date: tradeDate,
        code: code.trim().toUpperCase(),
        name: name.trim() || code.trim().toUpperCase(),
        category,
        side,
        price: p,
        amount: a,
        tier: tier.trim() || undefined,
        rise_from_low: riseFromLow.trim() || undefined,
        note: note.trim() || undefined,
      });
      if (wasEditing) {
        await deleteTrade(editingId as string | number);
      }
      setEditingId(null);
      setSelected(new Set());
      setPrice('');
      setAmount('');
      setTier('');
      setRiseFromLow('');
      setNote('');
      if (wasEditing) {
        setCode('');
        setName('');
      }
      await load();
      setToast(wasEditing ? '已保存修改' : '已保存');
    } catch {
      setToast('保存失败');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: number | string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = rows.length > 0 && selected.size === rows.length;

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(rows.map((r) => r.id)));
  };

  const handleBatchDelete = async () => {
    if (!selected.size) return;
    if (!window.confirm(`删除选中的 ${selected.size} 条记录？此操作不可恢复。`)) return;
    setLoading(true);
    try {
      for (const id of Array.from(selected)) {
        await deleteTrade(id);
      }
      setSelected(new Set());
      await load();
      setToast('已删除');
    } catch {
      setToast('删除失败');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    if (selected.size !== 1) return;
    const id = Array.from(selected)[0];
    const r = rows.find((x) => String(x.id) === String(id));
    if (!r) return;
    setTradeDate(r.trade_date);
    setCode(r.code);
    setName(r.name);
    setCategory(r.category);
    setSide(r.side);
    setPrice(String(r.price));
    setAmount(String(r.amount));
    setTier(r.tier || '');
    setRiseFromLow(r.rise_from_low || '');
    setNote(r.note || '');
    setEditingId(id);
    setToast('已载入，修改后点「保存修改」');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setSelected(new Set());
    setCode('');
    setName('');
    setPrice('');
    setAmount('');
    setTier('');
    setRiseFromLow('');
    setNote('');
  };

  const handleExport = async () => {
    if (!rows.length) {
      setToast('没有可导出的记录');
      return;
    }
    const head = ['日期', '代码', '名称', '类型', '方向', '成交价', '金额', '距高点', '距低点', '备注'];
    const body = rows.map((r) => [
      r.trade_date,
      r.code,
      r.name,
      r.category,
      r.side === 'buy' ? '加仓' : '减仓',
      r.price,
      r.amount,
      r.tier || '',
      r.rise_from_low || '',
      r.note || '',
    ]);
    const csv = [head, ...body]
      .map((row) => row.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const stamp = new Date().toISOString().replace(/[:T-]/g, '').slice(0, 14);
    await exportCsv('交易流水_' + stamp + '.csv', csv);
  };

  if (view === 'analysis') {
    return (
      <div className="space-y-6">
        <div>
          <Button variant="ghost" size="sm" onClick={() => setView('list')}>
            ← 返回交易记录
          </Button>
        </div>
        <TradeAnalysis rows={rows.filter((r) => selected.has(r.id))} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 行情参考 */}
      <QuoteLookup
        onResult={({ vsHighPct, vsLowPct }) => {
          setTier((vsHighPct >= 0 ? '+' : '') + vsHighPct.toFixed(1) + '%');
          if (vsLowPct != null) {
            setRiseFromLow((vsLowPct >= 0 ? '+' : '') + vsLowPct.toFixed(1) + '%');
          }
        }}
      />

      {/* 记一笔 */}
      <Card>
        <CardHeader>
          <CardTitle>{editingId != null ? '编辑记录' : '记一笔'}</CardTitle>
          <CardDescription>
            {editingId != null ? '修改后点「保存修改」，将替换原记录' : '记录每次调仓信息，云端同步（Supabase）'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-2">
              <Label>交易日期</Label>
              <Input type="date" value={tradeDate} onChange={(e) => setTradeDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>代码</Label>
              <Input placeholder="QQQ" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>名称</Label>
              <Input
                list="trade-name-options"
                placeholder="纳指ETF"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <datalist id="trade-name-options">
                {holdingNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label>类型</Label>
              <Select value={category} onValueChange={(v: TradeCategory) => setCategory(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>方向</Label>
              <Select value={side} onValueChange={(v: TradeSide) => setSide(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="buy">加仓</SelectItem>
                  <SelectItem value="sell">减仓</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>成交价</Label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="成交价格"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-2">
              <Label>金额</Label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="投入/收回金额"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>距高点跌幅</Label>
              <Input placeholder="如 -15%" value={tier} onChange={(e) => setTier(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>距低点涨幅</Label>
              <Input placeholder="如 +20%" value={riseFromLow} onChange={(e) => setRiseFromLow(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>备注</Label>
              <Input placeholder="当时的想法" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="flex items-end gap-2">
              {editingId != null && (
                <Button variant="outline" className="flex-1" onClick={cancelEdit}>
                  取消
                </Button>
              )}
              <Button className="flex-1" onClick={handleSave} disabled={loading}>
                {editingId != null ? '保存修改' : '保存记录'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 交易流水 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>交易流水</CardTitle>
            <CardDescription>净投入 = 累计投入 − 累计收回</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              刷新
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              导出 CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex flex-wrap gap-6 text-sm text-slate-600">
            <span>
              记录条数：<b className="text-base">{summary.total}</b>
            </span>
            <span>
              加仓次数：<b className="text-base">{summary.buyCount}</b>
            </span>
            <span>
              减仓次数：<b className="text-base">{summary.sellCount}</b>
            </span>
            <span>
              累计投入：<b className="text-base">{fmt(summary.inAmt)}</b>
            </span>
            <span>
              累计收回：<b className="text-base">{fmt(summary.outAmt)}</b>
            </span>
            <span>
              净投入：<b className="text-base">{fmt(summary.net)}</b>
            </span>
          </div>

          {rows.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-teal-600"
                  checked={allSelected}
                  onChange={toggleAll}
                />
                全选
              </label>
              <span className="text-slate-400">已选 {selected.size} 条</span>
              <Button variant="outline" size="sm" onClick={handleEdit} disabled={selected.size !== 1}>
                编辑
              </Button>
              <Button variant="outline" size="sm" onClick={() => setView('analysis')} disabled={selected.size === 0}>
                分析
              </Button>
              <Button variant="outline" size="sm" className="text-red-600" onClick={handleBatchDelete} disabled={selected.size === 0}>
                删除
              </Button>
            </div>
          )}

          {!rows.length ? (
            <p className="py-12 text-center text-sm text-slate-400">
              还没有交易记录。上面填一笔保存后会出现在这里。
            </p>
          ) : (
            <>
              {/* 手机端卡片列表 */}
              <div className="md:hidden space-y-3">
                {rows.map((r) => {
                  const isBuy = r.side === 'buy';
                  return (
                    <div key={String(r.id)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-1 h-4 w-4 accent-teal-600"
                            checked={selected.has(r.id)}
                            onChange={() => toggleSelect(r.id)}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {r.name || ''}
                              <span className="text-slate-400">（{r.code || ''}）</span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">{r.trade_date || ''}</div>
                          </div>
                        </div>
                        <span className={`shrink-0 text-sm font-medium ${isBuy ? 'text-red-600' : 'text-emerald-600'}`}>
                          {isBuy ? '加仓' : '减仓'}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <div>
                          <div className="text-xs text-slate-400">成交价</div>
                          <div className="font-mono">{fmt(+r.price)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">金额</div>
                          <div className="font-mono">{fmt(+r.amount)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">距高点</div>
                          <div>{r.tier || '—'}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">距低点</div>
                          <div>{r.rise_from_low || '—'}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">备注</div>
                          <div className="break-words">{r.note || '—'}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 桌面端表格 */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">选择</TableHead>
                      <TableHead>日期</TableHead>
                      <TableHead>标的</TableHead>
                      <TableHead>方向</TableHead>
                      <TableHead className="text-right">成交价</TableHead>
                      <TableHead className="text-right">金额</TableHead>
                      <TableHead>距高 / 距低</TableHead>
                      <TableHead>备注</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => {
                      const isBuy = r.side === 'buy';
                      return (
                        <TableRow key={String(r.id)}>
                          <TableCell>
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-teal-600"
                              checked={selected.has(r.id)}
                              onChange={() => toggleSelect(r.id)}
                            />
                          </TableCell>
                          <TableCell>{r.trade_date || ''}</TableCell>
                          <TableCell>
                            {r.name || ''}
                            <span className="text-slate-400">（{r.code || ''}）</span>
                          </TableCell>
                          <TableCell className={isBuy ? 'text-red-600' : 'text-emerald-600'}>
                            {isBuy ? '加仓' : '减仓'}
                          </TableCell>
                          <TableCell className="text-right font-mono">{fmt(+r.price)}</TableCell>
                          <TableCell className="text-right font-mono">{fmt(+r.amount)}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <div>{r.tier ? `高 ${r.tier}` : '—'}</div>
                            <div>{r.rise_from_low ? `低 ${r.rise_from_low}` : ''}</div>
                          </TableCell>
                          <TableCell>{r.note || ''}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {toast && (
        <div className="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
