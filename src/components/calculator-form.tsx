'use client';

import { useState, useEffect } from 'react';
import { InvestmentCalculatorRequest, InvestmentFrequency, Weekday, MonthDay, DataSource } from '@/lib/investment-types';
import { Button } from '@/components/ui/button';
import { getFundInfoClient } from '@/lib/fund-api-client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CalculatorFormProps {
  onCalculate: (request: InvestmentCalculatorRequest) => void;
  loading: boolean;
}

interface FundInfo {
  code: string;
  name: string;
  type: string;
}

export default function CalculatorForm({ onCalculate, loading }: CalculatorFormProps) {
  const [code, setCode] = useState('270042');
  const [dataSource, setDataSource] = useState<DataSource>('primary'); // 默认一级市场
  const [frequency, setFrequency] = useState<InvestmentFrequency>('monthly');
  const [weekday, setWeekday] = useState<Weekday>(1); // 默认周一
  const [monthDay, setMonthDay] = useState<MonthDay>(1); // 默认每月1号
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [amount, setAmount] = useState('');
  const [fundInfo, setFundInfo] = useState<FundInfo | null>(null);
  const [validatingCode, setValidatingCode] = useState(false);
  const [codeError, setCodeError] = useState('');

  // 设置默认日期
  useEffect(() => {
    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  }, []);

  // 验证基金代码
  const handleValidateCode = async () => {
    if (!code || code.length < 6) {
      setCodeError('请输入有效的基金代码（6位数字）');
      setFundInfo(null);
      return;
    }

    setValidatingCode(true);
    setCodeError('');
    setFundInfo(null);

    try {
      const info = await getFundInfoClient(code);

      if (!info) {
        throw new Error('基金不存在');
      }

      setFundInfo(info);
    } catch (error) {
      setCodeError('查询失败，请稍后重试');
    } finally {
      setValidatingCode(false);
    }
  };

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

    const request: InvestmentCalculatorRequest = {
      code,
      dataSource,
      frequency,
      weekday: frequency === 'weekly' ? weekday : undefined,
      monthDay: frequency === 'monthly' ? monthDay : undefined,
      startDate,
      endDate,
      amount: parseFloat(amount),
    };

    onCalculate(request);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 基金/股票代码 */}
      <div className="space-y-2">
        <Label htmlFor="code">
          基金代码 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="code"
          type="text"
          placeholder="例如：000001、110022"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setCodeError('');
            setFundInfo(null);
          }}
          maxLength={6}
          required
        />
        {codeError && (
          <p className="text-sm text-red-600 dark:text-red-400">{codeError}</p>
        )}
        {fundInfo && (
          <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-3">
            <p className="font-semibold text-green-900 dark:text-green-100">{fundInfo.name}</p>
            <p className="text-sm text-green-700 dark:text-green-300 mt-1">
              基金代码: {fundInfo.code} | 类型: {fundInfo.type}
            </p>
          </div>
        )}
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

      {/* 定投频率 */}
      <div className="space-y-2">
        <Label htmlFor="frequency">
          定投频率 <span className="text-red-500">*</span>
        </Label>
        <Select value={frequency} onValueChange={(value: InvestmentFrequency) => setFrequency(value)}>
          <SelectTrigger id="frequency">
            <SelectValue placeholder="选择定投频率" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">每日定投</SelectItem>
            <SelectItem value="weekly">每周定投</SelectItem>
            <SelectItem value="monthly">每月定投</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 每周定投的星期几选择 */}
      {frequency === 'weekly' && (
        <div className="space-y-2">
          <Label htmlFor="weekday">
            定投星期几 <span className="text-red-500">*</span>
          </Label>
          <Select value={weekday.toString()} onValueChange={(value) => setWeekday(parseInt(value) as Weekday)}>
            <SelectTrigger id="weekday">
              <SelectValue placeholder="选择星期几" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">周一</SelectItem>
              <SelectItem value="2">周二</SelectItem>
              <SelectItem value="3">周三</SelectItem>
              <SelectItem value="4">周四</SelectItem>
              <SelectItem value="5">周五</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            如果定投日是非交易日（节假日），将顺延到下一个交易日
          </p>
        </div>
      )}

      {/* 每月定投的日期选择 */}
      {frequency === 'monthly' && (
        <div className="space-y-2">
          <Label htmlFor="monthDay">
            定投日期 <span className="text-red-500">*</span>
          </Label>
          <Select value={monthDay.toString()} onValueChange={(value) => setMonthDay(parseInt(value) as MonthDay)}>
            <SelectTrigger id="monthDay">
              <SelectValue placeholder="选择每月几号" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                <SelectItem key={day} value={day.toString()}>
                  每月{day}号
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            如果定投日是非交易日（节假日），将顺延到下一个交易日
          </p>
        </div>
      )}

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
          每期投入金额（元） <span className="text-red-500">*</span>
        </Label>
        <Input
          id="amount"
          type="number"
          placeholder="例如：1000"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
      </div>

      {/* 提交按钮 */}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '计算中...' : '开始计算'}
      </Button>
    </form>
  );
}
