'use client';

import { useState } from 'react';
import { FundCompareRequest } from '@/lib/investment-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface FundCompareFormProps {
  onCalculate: (request: FundCompareRequest) => void;
  loading: boolean;
}

// 默认时间范围：最近一年
function getDefaultDateRange() {
  const end = new Date();
  const start = new Date();
  start.setFullYear(start.getFullYear() - 1);

  return {
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0],
  };
}

export default function FundCompareForm({ onCalculate, loading }: FundCompareFormProps) {
  const [codeA, setCodeA] = useState('270042');
  const [codeB, setCodeB] = useState('');
  const [dateRange] = useState(getDefaultDateRange);
  const [startDate, setStartDate] = useState(dateRange.startDate);
  const [endDate, setEndDate] = useState(dateRange.endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!codeA || !codeB || !startDate || !endDate) {
      alert('请填写所有必填项');
      return;
    }

    if (!/^\d{6}$/.test(codeA) || !/^\d{6}$/.test(codeB)) {
      alert('请输入 6 位数字的基金代码');
      return;
    }

    if (codeA === codeB) {
      alert('两个基金代码不能相同');
      return;
    }

    onCalculate({
      codes: [codeA, codeB],
      startDate,
      endDate,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 基金 A */}
      <div className="space-y-2">
        <Label htmlFor="compare-code-a">
          基金代码 A <span className="text-red-500">*</span>
        </Label>
        <Input
          id="compare-code-a"
          type="text"
          placeholder="例如：159501"
          value={codeA}
          onChange={(e) => setCodeA(e.target.value)}
          maxLength={6}
          required
        />
      </div>

      {/* 基金 B */}
      <div className="space-y-2">
        <Label htmlFor="compare-code-b">
          基金代码 B <span className="text-red-500">*</span>
        </Label>
        <Input
          id="compare-code-b"
          type="text"
          placeholder="例如：513100"
          value={codeB}
          onChange={(e) => setCodeB(e.target.value)}
          maxLength={6}
          required
        />
      </div>

      {/* 开始日期 */}
      <div className="space-y-2">
        <Label htmlFor="compare-start-date">
          开始日期 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="compare-start-date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
      </div>

      {/* 结束日期 */}
      <div className="space-y-2">
        <Label htmlFor="compare-end-date">
          结束日期 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="compare-end-date"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          required
        />
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400">
        使用一级市场基金净值进行对比；两只基金的净值走势会绘制在同一张图中。
      </p>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '获取数据中...' : '开始对比'}
      </Button>
    </form>
  );
}
