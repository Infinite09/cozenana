'use client';

import { useState, useEffect } from 'react';
import { ComparisonCalculatorRequest, ComparisonInvestmentMode, ComparisonType, DataSource } from '@/lib/investment-types';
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

interface ComparisonFormProps {
  onCalculate: (request: ComparisonCalculatorRequest) => void;
  loading: boolean;
}

export default function ComparisonForm({ onCalculate, loading }: ComparisonFormProps) {
  const [code, setCode] = useState('270042');
  const [dataSource, setDataSource] = useState<DataSource>('primary');
  const [investmentMode, setInvestmentMode] = useState<ComparisonInvestmentMode>('recurring');
  const [comparisonType, setComparisonType] = useState<ComparisonType>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [amount, setAmount] = useState('');

  // 设置默认日期
  useEffect(() => {
    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!code || !startDate || !endDate || !amount) {
      alert('请填写所有必填项');
      return;
    }

    if (!code.match(/^\d{6}$/)) {
      alert('请输入6位数字的基金代码');
      return;
    }

    const request: ComparisonCalculatorRequest = {
      code,
      dataSource,
      frequency: 'daily', // 环比计算固定使用每日定投
      investmentMode,
      startDate,
      endDate,
      amount: parseFloat(amount),
      comparisonType,
    };

    onCalculate(request);
  };

  // 收益口径文案随投入方式变化
  const profitLabel = investmentMode === 'lumpSum' ? '收益' : '定投收益';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 基金代码 */}
      <div className="space-y-2">
        <Label htmlFor="code">
          基金代码 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="code"
          type="text"
          placeholder="例如：159501"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
          }}
          maxLength={6}
          required
        />
      </div>

      {/* 数据源选择 */}
      <div className="space-y-2">
        <Label htmlFor="dataSource">
          数据源 <span className="text-red-500">*</span>
        </Label>
        <Select value={dataSource} onValueChange={(value: DataSource) => setDataSource(value)}>
          <SelectTrigger id="dataSource">
            <SelectValue placeholder="选择数据源" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="primary">
              <div className="flex flex-col">
                <span>一级市场净值</span>
                <span className="text-xs text-slate-500">基金资产净值（不含溢价）</span>
              </div>
            </SelectItem>
            <SelectItem value="secondary">
              <div className="flex flex-col">
                <span>二级市场交易价格</span>
                <span className="text-xs text-slate-500">真实交易价格（含溢价/折价）</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {dataSource === 'secondary' ? (
            <>
              使用二级市场交易价格计算，会显示溢价率信息。溢价率 = (交易价格 / 基金净值 - 1) × 100%
            </>
          ) : (
            <>使用一级市场基金净值计算，不考虑市场溢价。</>
          )}
        </p>
      </div>

      {/* 投入方式选择 */}
      <div className="space-y-2">
        <Label htmlFor="investmentMode">
          投入方式 <span className="text-red-500">*</span>
        </Label>
        <Select
          value={investmentMode}
          onValueChange={(value: ComparisonInvestmentMode) => setInvestmentMode(value)}
        >
          <SelectTrigger id="investmentMode">
            <SelectValue placeholder="选择投入方式" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recurring">
              <div className="flex flex-col">
                <span>每日定投</span>
                <span className="text-xs text-slate-500">每个交易日投入一笔，摊平成本</span>
              </div>
            </SelectItem>
            <SelectItem value="lumpSum">
              <div className="flex flex-col">
                <span>一次性投入</span>
                <span className="text-xs text-slate-500">每期期初买入一笔，持有到该期结束</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {investmentMode === 'recurring'
            ? '每个周期内按交易日逐日买入，比较各周期的定投收益。'
            : '以上一期最后一个交易日的收盘为基准，持有到该期结束，与基金年度涨幅口径一致。'}
        </p>
      </div>

      {/* 环比类型 */}
      <div className="space-y-2">
        <Label htmlFor="comparisonType">
          环比类型 <span className="text-red-500">*</span>
        </Label>
        <Select value={comparisonType} onValueChange={(value: ComparisonType) => setComparisonType(value)}>
          <SelectTrigger id="comparisonType">
            <SelectValue placeholder="选择环比类型" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="weekly">每周变化趋势</SelectItem>
            <SelectItem value="monthly">每月变化趋势</SelectItem>
            <SelectItem value="yearly">每年变化趋势</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {comparisonType === 'weekly'
            ? `将时间范围按周划分，计算每周的${profitLabel}`
            : comparisonType === 'monthly'
            ? `将时间范围按月划分，计算每月的${profitLabel}`
            : `将时间范围按自然年划分，计算每年的${profitLabel}`}
        </p>
      </div>

      {/* 开始日期 */}
      <div className="space-y-2">
        <Label htmlFor="startDate">
          开始日期 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="startDate"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
      </div>

      {/* 结束日期 */}
      <div className="space-y-2">
        <Label htmlFor="endDate">
          结束日期 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="endDate"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          required
        />
      </div>

      {/* 每期投入金额 */}
      <div className="space-y-2">
        <Label htmlFor="amount">
          {investmentMode === 'lumpSum' ? '每期期初投入金额（元）' : '每期投入金额（元）'}{' '}
          <span className="text-red-500">*</span>
        </Label>
        <Input
          id="amount"
          type="number"
          placeholder="例如：100"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {investmentMode === 'lumpSum'
            ? '以上一期末收盘为基准投入该金额，持有到该周期结束，各周期独立结算'
            : '环比计算采用每日定投方式，每个交易日都会投入该金额'}
        </p>
      </div>

      {/* 提交按钮 */}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '计算中...' : '开始计算'}
      </Button>
    </form>
  );
}
