'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface OneTimeInvestmentRequest {
  code: string;
  dataSource: 'primary' | 'secondary';
  startDate: string;
  endDate: string;
  amount: number;
}

interface OneTimeInvestmentFormProps {
  onCalculate: (request: OneTimeInvestmentRequest) => void;
  loading: boolean;
}

export default function OneTimeInvestmentForm({ onCalculate, loading }: OneTimeInvestmentFormProps) {
  const [code, setCode] = useState('270042');
  const [dataSource, setDataSource] = useState<'primary' | 'secondary'>('primary');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [amount, setAmount] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 验证输入
    if (!code) {
      alert('请输入基金代码');
      return;
    }

    if (!startDate || !endDate) {
      alert('请选择开始日期和结束日期');
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      alert('请输入有效的投入金额');
      return;
    }

    const request: OneTimeInvestmentRequest = {
      code,
      dataSource,
      startDate,
      endDate,
      amount: parseFloat(amount),
    };

    onCalculate(request);
  };

  // 设置默认日期范围（最近一年）
  const setDefaultDates = () => {
    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);

    setEndDate(end.toISOString().split('T')[0]);
    setStartDate(start.toISOString().split('T')[0]);
  };

  // 组件加载时设置默认日期
  useState(() => {
    setDefaultDates();
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="code">基金代码</Label>
        <Input
          id="code"
          type="text"
          placeholder="例如：513100"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={6}
          pattern="[0-9]{6}"
          required
        />
        <p className="text-xs text-slate-500">请输入 6 位数字的基金代码</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="dataSource">数据源</Label>
        <Select value={dataSource} onValueChange={(value: 'primary' | 'secondary') => setDataSource(value)}>
          <SelectTrigger id="dataSource">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="primary">一级市场净值（推荐）</SelectItem>
            <SelectItem value="secondary">二级市场价格（LOF/ETF）</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="startDate">开始日期</Label>
          <Input
            id="startDate"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="endDate">结束日期</Label>
          <Input
            id="endDate"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="amount">投入金额（元）</Label>
        <Input
          id="amount"
          type="number"
          placeholder="例如：10000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          min="0.01"
          step="0.01"
          required
        />
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '计算中...' : '计算收益'}
      </Button>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={setDefaultDates}
      >
        重置为最近一年
      </Button>
    </form>
  );
}
