'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { PremiumRatePoint } from '@/lib/investment-types';

interface PremiumRateChartProps {
  points: PremiumRatePoint[];
}

export default function PremiumRateChart({ points }: PremiumRateChartProps) {
  const stats = useMemo(() => {
    if (points.length === 0) {
      return null;
    }

    const rates = points.map((point) => point.premiumRate);

    return {
      average: rates.reduce((sum, rate) => sum + rate, 0) / rates.length,
      max: Math.max(...rates),
      min: Math.min(...rates),
    };
  }, [points]);

  if (!stats) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        当前区间内没有可用的溢价率数据
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* 区间统计 */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">区间平均溢价率</p>
          <p className="text-lg font-semibold">{stats.average.toFixed(2)}%</p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">最高溢价率</p>
          <p className="text-lg font-semibold text-red-600 dark:text-red-400">
            {stats.max.toFixed(2)}%
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">最低溢价率</p>
          <p className="text-lg font-semibold text-green-600 dark:text-green-400">
            {stats.min.toFixed(2)}%
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11 }}
              minTickGap={50}
              tickFormatter={(value: string) => String(value).slice(2)}
            />
            <YAxis
              tick={{ fontSize: 12 }}
              tickFormatter={(value: number) => `${value.toFixed(1)}%`}
              label={{ value: '溢价率', angle: -90, position: 'insideLeft', fontSize: 12 }}
            />
            <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
            <ReferenceLine
              y={stats.average}
              stroke="#94a3b8"
              strokeDasharray="5 3"
              label={{
                value: `均值 ${stats.average.toFixed(2)}%`,
                position: 'insideTopRight',
                fill: '#64748b',
                fontSize: 11,
              }}
            />
            <Tooltip
              labelFormatter={(label) => `${label}`}
              formatter={(value: number | string) => [
                `${Number(value).toFixed(2)}%`,
                '溢价率',
              ]}
              contentStyle={{
                backgroundColor: 'hsl(var(--background))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
                color: '#000000',
              }}
              itemStyle={{ color: '#000000' }}
            />
            <Line
              type="monotone"
              dataKey="premiumRate"
              name="溢价率"
              stroke="#f97316"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        溢价率 =（二级市场交易价格 / 上一交易日一级市场净值 − 1）× 100%，共 {points.length} 个交易日
      </p>
    </div>
  );
}
