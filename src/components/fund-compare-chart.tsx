'use client';

import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { FundCompareResult } from '@/lib/investment-types';
import { Button } from '@/components/ui/button';

type ChartMode = 'nav' | 'normalized';

const COLORS = ['#2563eb', '#ef4444'] as const;

interface FundCompareChartProps {
  result: FundCompareResult;
}

interface CompareChartPoint {
  date: string;
  navA: number | null;
  navB: number | null;
  pctA: number | null;
  pctB: number | null;
}

const TOOLTIP_STYLE = {
  backgroundColor: 'hsl(var(--background))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  color: '#000000',
};

export default function FundCompareChart({ result }: FundCompareChartProps) {
  const [mode, setMode] = useState<ChartMode>('nav');
  const [fundA, fundB] = result.funds;

  const chartData = useMemo<CompareChartPoint[]>(() => {
    const navMapA = new Map(fundA.points.map((point) => [point.date, point.nav]));
    const navMapB = new Map(fundB.points.map((point) => [point.date, point.nav]));

    const dates = Array.from(
      new Set([...navMapA.keys(), ...navMapB.keys()])
    ).sort();

    // 归一化基准：区间内各自第一个有效净值
    const baseA = fundA.points.find((point) => point.nav > 0)?.nav ?? 0;
    const baseB = fundB.points.find((point) => point.nav > 0)?.nav ?? 0;

    return dates.map((date) => {
      const navA = navMapA.get(date) ?? null;
      const navB = navMapB.get(date) ?? null;

      return {
        date,
        navA,
        navB,
        pctA: navA !== null && baseA > 0 ? ((navA / baseA) - 1) * 100 : null,
        pctB: navB !== null && baseB > 0 ? ((navB / baseB) - 1) * 100 : null,
      };
    });
  }, [fundA, fundB]);

  const baseA = fundA.points.find((point) => point.nav > 0)?.nav;
  const baseB = fundB.points.find((point) => point.nav > 0)?.nav;

  const formatTick = (value: string) => String(value).slice(2);

  return (
    <div className="space-y-4">
      {/* 视图切换 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === 'nav' ? 'default' : 'outline'}
            onClick={() => setMode('nav')}
          >
            净值对比
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === 'normalized' ? 'default' : 'outline'}
            onClick={() => setMode('normalized')}
          >
            累计涨跌幅
          </Button>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {mode === 'nav'
            ? '左右双坐标轴：各自按自己的净值量级展示'
            : `以区间首个净值为基准（A ${baseA ?? '-'} / B ${baseB ?? '-'}）`}
        </p>
      </div>

      <div className="h-96 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'nav' ? (
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                minTickGap={50}
                tickFormatter={formatTick}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 12 }}
                domain={['auto', 'auto']}
                label={{
                  value: fundA.code,
                  angle: -90,
                  position: 'insideLeft',
                  fill: COLORS[0],
                  fontSize: 12,
                }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 12 }}
                domain={['auto', 'auto']}
                label={{
                  value: fundB.code,
                  angle: 90,
                  position: 'insideRight',
                  fill: COLORS[1],
                  fontSize: 12,
                }}
              />
              <Tooltip
                labelFormatter={(label) => `${label}`}
                formatter={(value: number | string, name: string) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  return [num.toFixed(4), name];
                }}
                contentStyle={TOOLTIP_STYLE}
                itemStyle={{ color: '#000000' }}
              />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="navA"
                name={`${fundA.name} (${fundA.code})`}
                stroke={COLORS[0]}
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="navB"
                name={`${fundB.name} (${fundB.code})`}
                stroke={COLORS[1]}
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          ) : (
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                minTickGap={50}
                tickFormatter={formatTick}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 12 }}
                tickFormatter={(value: number) => `${value.toFixed(1)}%`}
              />
              <ReferenceLine yAxisId="left" y={0} stroke="#94a3b8" strokeDasharray="3 3" />
              <Tooltip
                labelFormatter={(label) => `${label}`}
                formatter={(value: number | string, name: string) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  return [`${num.toFixed(2)}%`, name];
                }}
                contentStyle={TOOLTIP_STYLE}
                itemStyle={{ color: '#000000' }}
              />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="pctA"
                name={`${fundA.name} (${fundA.code})`}
                stroke={COLORS[0]}
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="pctB"
                name={`${fundB.name} (${fundB.code})`}
                stroke={COLORS[1]}
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
