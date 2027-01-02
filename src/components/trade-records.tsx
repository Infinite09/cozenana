'use client';

import { useEffect, useMemo, useState } from 'react';
import QuoteLookup from '@/components/quote-lookup';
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
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TradeCategory>('美股');
  const [side, setSide] = useState<TradeSide>('buy');
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [tier, setTier] = useState('');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    setTradeDate(new Date().toISOString().split('T')[0]);
    load();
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
        note: note.trim() || undefined,
      });
      await load();
      setPrice('');
      setAmount('');
      setTier('');
      setNote('');
      setToast('已保存');
    } catch {
      setToast('保存失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number | string) => {
    if (!window.confirm('删除这条交易记录？')) return;
    try {
      await deleteTrade(id);
      await load();
      setToast('已删除');
    } catch {
      setToast('删除失败');
    }
  };

  const handleExport = async () => {
    if (!rows.length) {
      setToast('没有可导出的记录');
      return;
    }
    const head = ['日期', '代码', '名称', '类型', '方向', '成交价', '金额', '档位', '备注'];
    const body = rows.map((r) => [
      r.trade_date,
      r.code,
      r.name,
      r.category,
      r.side === 'buy' ? '加仓' : '减仓',
      r.price,
      r.amount,
      r.tier || '',
      r.note || '',
    ]);
    const csv = [head, ...body]
      .map((row) => row.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const stamp = new Date().toISOString().replace(/[:T-]/g, '').slice(0, 14);
    await exportCsv('交易流水_' + stamp + '.csv', csv);
  };

  return (
    <div className="space-y-6">
      {/* 行情参考 */}
      <QuoteLookup />

      {/* 记一笔 */}
      <Card>
        <CardHeader>
          <CardTitle>记一笔</CardTitle>
          <CardDescription>记录每次调仓信息，云端同步（Supabase）</CardDescription>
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
              <Input placeholder="纳指ETF" value={name} onChange={(e) => setName(e.target.value)} />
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

          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              <Label>触发档位</Label>
              <Input placeholder="如 -15% 补仓档" value={tier} onChange={(e) => setTier(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>备注</Label>
              <Input placeholder="当时的想法" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button className="w-full" onClick={handleSave} disabled={loading}>
                保存记录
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
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {r.name || ''}
                            <span className="text-slate-400">（{r.code || ''}）</span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">{r.trade_date || ''}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={`text-sm font-medium ${isBuy ? 'text-red-600' : 'text-emerald-600'}`}>
                            {isBuy ? '加仓' : '减仓'}
                          </span>
                          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleDelete(r.id)}>
                            删除
                          </Button>
                        </div>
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
                          <div className="text-xs text-slate-400">档位</div>
                          <div>{r.tier || '—'}</div>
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
                      <TableHead>日期</TableHead>
                      <TableHead>标的</TableHead>
                      <TableHead>方向</TableHead>
                      <TableHead className="text-right">成交价</TableHead>
                      <TableHead className="text-right">金额</TableHead>
                      <TableHead>档位</TableHead>
                      <TableHead>备注</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => {
                      const isBuy = r.side === 'buy';
                      return (
                        <TableRow key={String(r.id)}>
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
                          <TableCell>{r.tier || '—'}</TableCell>
                          <TableCell>{r.note || ''}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleDelete(r.id)}>
                              删除
                            </Button>
                          </TableCell>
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
