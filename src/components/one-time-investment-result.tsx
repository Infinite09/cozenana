'use client';

import { Card } from '@/components/ui/card';
import { TrendingUp, TrendingDown, DollarSign, Percent, PieChart } from 'lucide-react';

export interface OneTimeInvestmentResult {
  fundName: string;
  dataSource: 'primary' | 'secondary';
  amount: number;
  startNav: number;
  endNav: number;
  startPrice?: number;
  endPrice?: number;
  shares: number;
  adjustedShares: number;
  finalAmount: number;
  profit: number;
  profitRate: number;
  annualizedReturn: number;
  investmentDays: number;
  tradingDays: number;
  splitRatio: number;
  splits: any[];
}

interface OneTimeInvestmentResultDisplayProps {
  result: OneTimeInvestmentResult;
}

export default function OneTimeInvestmentResultDisplay({
  result,
}: OneTimeInvestmentResultDisplayProps) {
  const isProfit = result.profit > 0;
  const isLoss = result.profit < 0;

  return (
    <div className="space-y-4">
      {/* 基金信息 */}
      <div className="space-y-2">
        <h3 className="font-semibold text-lg">{result.fundName}</h3>
        <div className="text-sm text-slate-600 dark:text-slate-400">
          数据源：{result.dataSource === 'primary' ? '一级市场净值' : '二级市场价格'}
        </div>
      </div>

      {/* 关键指标卡片 */}
      <div className="grid grid-cols-2 gap-3">
        {/* 投入金额 */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="h-4 w-4 text-slate-500" />
            <span className="text-sm text-slate-600 dark:text-slate-400">投入金额</span>
          </div>
          <div className="text-2xl font-bold">¥{result.amount.toLocaleString()}</div>
        </Card>

        {/* 最终金额 */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="h-4 w-4 text-slate-500" />
            <span className="text-sm text-slate-600 dark:text-slate-400">最终金额</span>
          </div>
          <div className="text-2xl font-bold">¥{result.finalAmount.toLocaleString()}</div>
        </Card>

        {/* 收益 */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            {isProfit && <TrendingUp className="h-4 w-4 text-red-500" />}
            {isLoss && <TrendingDown className="h-4 w-4 text-green-500" />}
            <span className="text-sm text-slate-600 dark:text-slate-400">收益</span>
          </div>
          <div className={`text-2xl font-bold ${isProfit ? 'text-red-600 dark:text-red-400' : isLoss ? 'text-green-600 dark:text-green-400' : 'text-slate-900 dark:text-slate-50'}`}>
            {result.profit > 0 ? '+' : ''}¥{result.profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </Card>

        {/* 收益率 */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Percent className="h-4 w-4 text-slate-500" />
            <span className="text-sm text-slate-600 dark:text-slate-400">收益率</span>
          </div>
          <div className={`text-2xl font-bold ${isProfit ? 'text-red-600 dark:text-red-400' : isLoss ? 'text-green-600 dark:text-green-400' : 'text-slate-900 dark:text-slate-50'}`}>
            {result.profitRate > 0 ? '+' : ''}{result.profitRate.toFixed(2)}%
          </div>
        </Card>

        {/* 年化收益率 */}
        <Card className="p-4 col-span-2">
          <div className="flex items-center gap-2 mb-2">
            <PieChart className="h-4 w-4 text-slate-500" />
            <span className="text-sm text-slate-600 dark:text-slate-400">年化收益率</span>
          </div>
          <div className={`text-3xl font-bold ${isProfit ? 'text-red-600 dark:text-red-400' : isLoss ? 'text-green-600 dark:text-green-400' : 'text-slate-900 dark:text-slate-50'}`}>
            {result.annualizedReturn > 0 ? '+' : ''}{result.annualizedReturn.toFixed(2)}%
          </div>
        </Card>
      </div>

      {/* 详细信息 */}
      <div className="border-t pt-4 space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-600 dark:text-slate-400">交易日</span>
          <span className="text-sm font-medium">{result.tradingDays} 天</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-600 dark:text-slate-400">自然日历天数</span>
          <span className="text-sm font-medium">{result.investmentDays} 天</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-600 dark:text-slate-400">开始日期净值</span>
          <span className="text-sm font-medium">{result.startNav.toFixed(4)}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-600 dark:text-slate-400">结束日期净值</span>
          <span className="text-sm font-medium">{result.endNav.toFixed(4)}</span>
        </div>

        {result.startPrice !== undefined && (
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">开始日期价格</span>
            <span className="text-sm font-medium">¥{result.startPrice.toFixed(4)}</span>
          </div>
        )}

        {result.endPrice !== undefined && (
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">结束日期价格</span>
            <span className="text-sm font-medium">¥{result.endPrice.toFixed(4)}</span>
          </div>
        )}

        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-600 dark:text-slate-400">购买份额</span>
          <span className="text-sm font-medium">{result.shares.toFixed(2)}</span>
        </div>

        {result.splitRatio > 1 && (
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">调整后份额（含分拆）</span>
            <span className="text-sm font-medium">{result.adjustedShares.toFixed(2)}</span>
          </div>
        )}

        {result.splitRatio > 1 && (
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">累计分拆系数</span>
            <span className="text-sm font-medium">{result.splitRatio.toFixed(4)}x</span>
          </div>
        )}
      </div>

      {/* 分拆信息 */}
      {result.splits && result.splits.length > 0 && (
        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold mb-2">基金份额分拆记录</h4>
          <div className="space-y-2">
            {result.splits.map((split, index) => (
              <div key={index} className="text-sm bg-slate-50 dark:bg-slate-800 p-2 rounded">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">{split.date}</span>
                  <span className="font-medium">{split.type} (1:{split.ratio})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
