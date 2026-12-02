'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
} from 'recharts';
import { InvestmentCalculatorResult } from '@/lib/investment-types';

interface InvestmentChartProps {
  result: InvestmentCalculatorResult;
}

export default function InvestmentChart({ result }: InvestmentChartProps) {
  // 准备图表数据
  const chartData = useMemo(() => {
    return result.details.map((detail, index) => ({
      index: index + 1,
      date: detail.date, // 显示完整日期 YYYY-MM-DD
      invest: detail.amount,
      value: detail.endValue,
      profit: detail.profit,
      profitColor: detail.profit >= 0 ? '#ef4444' : '#22c55e', // 正收益红色，负收益绿色
      totalInvest: result.details.slice(0, index + 1).reduce((sum, d) => sum + d.amount, 0),
      totalValue: result.details.slice(0, index + 1).reduce((sum, d) => sum + d.endValue, 0),
    }));
  }, [result.details]);

  // 格式化货币
  const formatCurrency = (value: number) => {
    return `¥${value.toFixed(0)}`;
  };

  return (
    <div className="space-y-6">
      {/* 收益柱状图 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">每期投资收益</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 relative">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatCurrency}
                  label={{ value: '收益（元）', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => label}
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
                  name="收益"
                  fill="#87CEEB"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.profitColor} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {/* 自定义定投日期标签 - 右下角 */}
            <div className="absolute bottom-0 right-2 text-xs text-slate-600 dark:text-slate-400">
              定投日期
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 投资价值曲线图 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">投资价值变化趋势</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 relative">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={formatCurrency}
                  label={{ value: '金额（元）', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => label}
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
                <Area
                  type="monotone"
                  dataKey="totalValue"
                  name="总资产"
                  stroke="#16a34a"
                  fill="#16a34a"
                  fillOpacity={0.3}
                />
                <Area
                  type="monotone"
                  dataKey="totalInvest"
                  name="总本金"
                  stroke="#9ca3af"
                  fill="#9ca3af"
                  fillOpacity={0.1}
                />
              </AreaChart>
            </ResponsiveContainer>
            {/* 自定义定投日期标签 - 右下角 */}
            <div className="absolute bottom-0 right-2 text-xs text-slate-600 dark:text-slate-400">
              定投日期
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// 导入 Card 组件
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
