'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PositionRecord,
  PositionDirection,
  savePositionRecord,
  getPositionRecords,
  deletePositionRecord,
  clearPositionRecords,
  computePositionSummary,
  exportPositionRecords,
  importPositionRecords,
} from '@/lib/position-storage';

export default function PositionManager() {
  const [records, setRecords] = useState<PositionRecord[]>([]);
  const [date, setDate] = useState('');
  const [direction, setDirection] = useState<PositionDirection>('add');
  const [fundCode, setFundCode] = useState('270042');
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDate(new Date().toISOString().split('T')[0]);
    setRecords(getPositionRecords());
  }, []);

  const refresh = () => setRecords(getPositionRecords());
  const summary = computePositionSummary(records);

  const sharesPreview = (() => {
    const p = parseFloat(price);
    const a = parseFloat(amount);
    if (!(p > 0) || !(a > 0)) return null;
    return Math.round((a / p) * 10000) / 10000;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(price);
    const a = parseFloat(amount);
    if (!date) {
      alert('请填写交易日期');
      return;
    }
    if (!(p > 0)) {
      alert('请填写有效的成交价格');
      return;
    }
    if (!(a > 0)) {
      alert('请填写有效的金额');
      return;
    }
    if (!fundCode.match(/^\d{6}$/)) {
      alert('请输入 6 位数字的基金代码');
      return;
    }

    const shares = Math.round((a / p) * 10000) / 10000;
    savePositionRecord({
      date,
      direction,
      fundCode,
      price: p,
      amount: a,
      shares,
      note: note || undefined,
    });
    setPrice('');
    setAmount('');
    setNote('');
    refresh();
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportPositionRecords();
    } catch (err) {
      alert('导出失败: ' + (err instanceof Error ? err.message : '未知错误'));
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const added = await importPositionRecords(file);
      alert(`成功导入 ${added} 条记录`);
      refresh();
    } catch (err) {
      alert('导入失败: ' + (err instanceof Error ? err.message : '未知错误'));
    } finally {
      e.target.value = '';
    }
  };

  const handleClear = () => {
    if (!window.confirm('确定清空全部加仓记录？此操作不可恢复。')) return;
    clearPositionRecords();
    refresh();
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* 左：录入表单 */}
      <Card>
        <CardHeader>
          <CardTitle>记一笔</CardTitle>
          <CardDescription>
            记录加仓 / 减仓的时间、价格与金额，份额自动算出
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pos-date">
                交易日期 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="pos-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pos-direction">
                方向 <span className="text-red-500">*</span>
              </Label>
              <Select value={direction} onValueChange={(v: PositionDirection) => setDirection(v)}>
                <SelectTrigger id="pos-direction">
                  <SelectValue placeholder="选择方向" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="add">加仓</SelectItem>
                  <SelectItem value="reduce">减仓</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pos-code">基金代码</Label>
              <Input
                id="pos-code"
                type="text"
                value={fundCode}
                onChange={(e) => setFundCode(e.target.value)}
                maxLength={6}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pos-price">
                成交价格 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="pos-price"
                type="number"
                min="0"
                step="0.0001"
                placeholder="例如：1.5230"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pos-amount">
                {direction === 'add' ? '投入金额' : '赎回金额'}（元）{' '}
                <span className="text-red-500">*</span>
              </Label>
              <Input
                id="pos-amount"
                type="number"
                min="0"
                step="0.01"
                placeholder="例如：1000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            {sharesPreview !== null && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                预计份额：{sharesPreview.toLocaleString('zh-CN', { maximumFractionDigits: 4 })} 份
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="pos-note">备注</Label>
              <Input
                id="pos-note"
                type="text"
                placeholder="可选"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full">
              保存记录
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 右：仓位汇总 + 数据管理 */}
      <Card>
        <CardHeader>
          <CardTitle>当前仓位</CardTitle>
          <CardDescription>按已录入的加仓 / 减仓流水汇总</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-slate-500">当前持仓份额</p>
              <p className="text-xl font-semibold">
                {summary.totalShares.toLocaleString('zh-CN', { maximumFractionDigits: 4 })}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-slate-500">累计净投入</p>
              <p className="text-xl font-semibold">
                ¥{summary.totalCost.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-slate-500">平均成本</p>
              <p className="text-xl font-semibold">
                ¥{summary.avgCost.toLocaleString('zh-CN', { maximumFractionDigits: 4 })}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-slate-500">加 / 减仓次数</p>
              <p className="text-xl font-semibold">
                {summary.addCount} / {summary.reduceCount}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={handleExport}
              disabled={exporting || records.length === 0}
            >
              {exporting ? '导出中...' : '导出备份（JSON）'}
            </Button>
            <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
              导入备份
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImport}
            />
            <Button
              variant="ghost"
              className="w-full text-red-600 dark:text-red-400"
              onClick={handleClear}
              disabled={records.length === 0}
            >
              清空全部记录
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 记录列表 全宽 */}
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>加仓记录</CardTitle>
          <CardDescription>共 {records.length} 条记录</CardDescription>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="text-center py-8 text-slate-500 dark:text-slate-400">
              还没有记录，先记一笔吧
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">日期</th>
                    <th className="py-2 pr-3 font-medium">方向</th>
                    <th className="py-2 pr-3 font-medium">价格</th>
                    <th className="py-2 pr-3 font-medium">金额</th>
                    <th className="py-2 pr-3 font-medium">份额</th>
                    <th className="py-2 pr-3 font-medium">备注</th>
                    <th className="py-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">{r.date}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={
                            r.direction === 'add'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-green-600 dark:text-green-400'
                          }
                        >
                          {r.direction === 'add' ? '加仓' : '减仓'}
                        </span>
                      </td>
                      <td className="py-2 pr-3">{r.price.toFixed(4)}</td>
                      <td className="py-2 pr-3">¥{r.amount.toFixed(2)}</td>
                      <td className="py-2 pr-3">{r.shares.toFixed(4)}</td>
                      <td className="py-2 pr-3">{r.note || '-'}</td>
                      <td className="py-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            deletePositionRecord(r.id);
                            refresh();
                          }}
                        >
                          删除
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
