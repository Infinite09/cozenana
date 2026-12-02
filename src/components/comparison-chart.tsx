'use client';

import { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  Area,
  AreaChart,
  ReferenceLine,
} from 'recharts';
import { ComparisonResult } from '@/lib/investment-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';

interface ComparisonChartProps {
  result: ComparisonResult;
}

export default function ComparisonChart({ result }: ComparisonChartProps) {
  const { periods, comparisonType } = result;

  // 参考线状态
  const [upperReference, setUpperReference] = useState<number>(1);
  const [lowerReference, setLowerReference] = useState<number>(-1);

  // 收益率趋势图分页状态
  const [splitMonths, setSplitMonths] = useState<number>(12);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // 准备图表数据
  const chartData = useMemo(() => {
    return periods.map((period, index) => ({
      index: index + 1,
      periodLabel: `${period.periodStartDate} 至 ${period.periodEndDate}`,
      periodStart: period.periodStartDate,
      principal: period.totalPrincipal,
      profit: period.totalProfit,
      profitRate: period.profitRate,
      annualizedReturn: period.annualizedReturn,
      profitColor: period.totalProfit >= 0 ? '#ef4444' : '#22c55e', // 正收益红色，负收益绿色
    }));
  }, [periods]);

  // 收益率趋势图分页逻辑
  const totalPages = Math.ceil(periods.length / splitMonths);
  const startIndex = (currentPage - 1) * splitMonths;
  const endIndex = Math.min(currentPage * splitMonths, periods.length);
  const currentChartData = chartData.slice(startIndex, endIndex);

  // 当切分月份数变化时，重置到第一页
  const handleSplitMonthsChange = (value: number[]) => {
    setSplitMonths(value[0]);
    setCurrentPage(1);
  };

  // 获取当前页的时间范围
  const getCurrentPageRange = () => {
    if (currentChartData.length === 0) return '';
    const start = currentChartData[0].periodStart;
    const end = currentChartData[currentChartData.length - 1].periodLabel.split(' 至 ')[1];
    return `${start} 至 ${end}`;
  };

  // 格式化日期显示
  const formatDateDisplay = (value: number) => {
    const entry = chartData.find(d => d.index === value);
    if (!entry || !entry.periodStart) return `第${value}${getPeriodName()}`;

    const parts = entry.periodStart.split('-');
    if (parts.length >= 1) {
      if (comparisonType === 'yearly') {
        // 按年显示：2024
        return parts[0];
      } else if (comparisonType === 'monthly') {
        // 按月显示：2024.08
        if (parts.length >= 2) {
          return `${parts[0]}.${parts[1]}`;
        }
      } else {
        // 按周显示：2024.08.01
        if (parts.length >= 3) {
          return `${parts[0]}.${parts[1]}.${parts[2]}`;
        } else if (parts.length >= 2) {
          return `${parts[0]}.${parts[1]}`;
        }
      }
    }
    return entry.periodStart;
  };

  // 格式化货币
  const formatCurrency = (value: number) => {
    return `¥${value.toFixed(0)}`;
  };

  // 格式化百分比
  const formatPercent = (value: number) => {
    return `${value.toFixed(2)}%`;
  };

  // 获取周期名称
  const getPeriodName = () => {
    if (comparisonType === 'weekly') return '周';
    if (comparisonType === 'monthly') return '月';
    return '年';
  };

  return (
    <div className="space-y-6">
      {/* 收益柱状图 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            每{getPeriodName()}总收益变化
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="index"
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatDateDisplay}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatCurrency}
                  label={{ value: '收益（元）', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => {
                    const entry = chartData.find(d => d.index === label);
                    return entry ? entry.periodLabel : `第${label}${getPeriodName()}`;
                  }}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--background))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    color: '#000000',
                  }}
                  itemStyle={{
                    color: '#000000',
                  }}
                />
                <Bar
                  dataKey="profit"
                  name="总收益"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.profitColor} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* 收益率趋势图 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            每{getPeriodName()}收益率变化趋势
            {totalPages > 1 && (
              <span className="ml-2 text-sm font-normal text-slate-500">
                ({getCurrentPageRange()})
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* 切分月份数和参考线控制面板 */}
          <div className="mb-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg space-y-4">
            {/* 切分月份数控制 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">切分月份数</Label>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {splitMonths} {getPeriodName()}/页
                </span>
              </div>
              <Slider
                value={[splitMonths]}
                onValueChange={handleSplitMonthsChange}
                min={3}
                max={24}
                step={1}
                className="cursor-pointer"
              />
              <div className="text-xs text-slate-500 dark:text-slate-400 text-center">
                共 {periods.length} 个{getPeriodName()}，分 {totalPages} 页显示
              </div>
            </div>

            {/* 分页导航 */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 text-sm rounded border border-slate-300 dark:border-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  上一页
                </button>
                <span className="text-sm font-medium px-3 py-1">
                  第 {currentPage} / {totalPages} 页
                </span>
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-sm rounded border border-slate-300 dark:border-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  下一页
                </button>
              </div>
            )}

            {/* 参考线控制 */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <Label className="text-sm">上限参考线</Label>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {upperReference.toFixed(1)}%
                </span>
              </div>
              <Slider
                value={[upperReference]}
                onValueChange={(value) => setUpperReference(value[0])}
                min={-10}
                max={10}
                step={0.1}
                className="cursor-pointer"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">下限参考线</Label>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lowerReference.toFixed(1)}%
                </span>
              </div>
              <Slider
                value={[lowerReference]}
                onValueChange={(value) => setLowerReference(value[0])}
                min={-10}
                max={10}
                step={0.1}
                className="cursor-pointer"
              />
            </div>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={currentChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="index"
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatDateDisplay}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatPercent}
                  label={{ value: '收益率（%）', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  formatter={(value: number) => formatPercent(value)}
                  labelFormatter={(label) => {
                    const entry = chartData.find(d => d.index === label);
                    return entry ? entry.periodLabel : `第${label}${getPeriodName()}`;
                  }}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--background))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    color: '#000000',
                  }}
                  itemStyle={{
                    color: '#000000',
                  }}
                />
                <Legend />
                {/* 上限参考线 */}
                <ReferenceLine
                  y={upperReference}
                  stroke="#eab308"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  label={{ value: `${upperReference.toFixed(1)}%`, position: 'right', fill: '#eab308', fontSize: 12 }}
                />
                {/* 0% 基准线（加粗黑色） */}
                <ReferenceLine
                  y={0}
                  stroke="#000000"
                  strokeWidth={3}
                  label={{ value: '0%', position: 'right', fill: '#000000', fontSize: 12, fontWeight: 'bold' }}
                />
                {/* 下限参考线 */}
                <ReferenceLine
                  y={lowerReference}
                  stroke="#eab308"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  label={{ value: `${lowerReference.toFixed(1)}%`, position: 'right', fill: '#eab308', fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="profitRate"
                  name="收益率"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={{ fill: '#ef4444', r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
