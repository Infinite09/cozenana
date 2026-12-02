'use client';

import { InvestmentCalculatorResult } from '@/lib/investment-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface ResultDisplayProps {
  result: InvestmentCalculatorResult;
}

export default function ResultDisplay({ result }: ResultDisplayProps) {
  // 导出明细数据为CSV
  const exportToCSV = () => {
    // 准备CSV内容
    let headers = ['日期', '投入(元)', '购买份额', '净值', '期末价值(元)', '收益(元)'];

    // 如果是二级市场数据，添加溢价率相关列
    if (result.dataSource === 'secondary') {
      headers = ['日期', '投入(元)', '购买份额', '一级市场净值', '二级市场价格', '溢价率(%)', '期末价值(元)', '收益(元)'];
    }

    const rows = result.details.map(detail => {
      const baseRow = [
        detail.date,
        detail.amount.toFixed(2),
        detail.shares.toFixed(2),
        detail.nav.toFixed(4),
        detail.endValue.toFixed(2),
        (detail.profit >= 0 ? '+' : '') + detail.profit.toFixed(2)
      ];

      // 如果是二级市场数据，使用包含溢价率的格式
      if (result.dataSource === 'secondary' && detail.primaryNav !== undefined && detail.price !== undefined && detail.premiumRate !== undefined) {
        return [
          detail.date,
          detail.amount.toFixed(2),
          detail.shares.toFixed(2),
          detail.primaryNav.toFixed(4),
          detail.price.toFixed(4),
          (detail.premiumRate >= 0 ? '+' : '') + detail.premiumRate.toFixed(2),
          detail.endValue.toFixed(2),
          (detail.profit >= 0 ? '+' : '') + detail.profit.toFixed(2)
        ];
      }

      return baseRow;
    });

    // 组合CSV内容
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    // 添加BOM以支持中文
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

    // 创建下载链接
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;

    // 生成文件名：基金名称_起始日期_结束日期.csv
    const fundName = result.fundName || '定投';
    const fileName = `${fundName}_${result.details[0]?.date}_${result.details[result.details.length - 1]?.date}_投资明细.csv`;
    link.download = fileName;

    // 触发下载
    document.body.appendChild(link);
    link.click();

    // 清理
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('zh-CN', {
      style: 'currency',
      currency: 'CNY',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value.toFixed(2)}%`;
  };

  const isProfitable = result.totalProfit >= 0;

  return (
    <div className="space-y-4">
      {/* 基金名称 */}
      {result.fundName && (
        <div className="text-center py-2">
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {result.fundName}
          </span>
        </div>
      )}

      {/* 核心指标卡片 */}
      <div className="grid gap-3">
        {/* 总收益 */}
        <Card className={isProfitable ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800' : 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800'}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  定投总收益
                </p>
                <p className={`text-2xl font-bold mt-1 ${isProfitable ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                  {isProfitable ? '+' : ''}{formatCurrency(result.totalProfit)}
                </p>
              </div>
              <Badge variant={isProfitable ? 'destructive' : 'default'} className="text-sm">
                {formatPercent(result.profitRate)}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* 总本金和期末资产 */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                投入总本金
              </p>
              <p className="text-xl font-bold mt-1 text-slate-900 dark:text-slate-50">
                {formatCurrency(result.totalPrincipal)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                期末总资产
              </p>
              <p className="text-xl font-bold mt-1 text-slate-900 dark:text-slate-50">
                {formatCurrency(result.totalAssets)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* 年化收益率 */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                年化收益率
              </p>
              <p className={`text-lg font-bold ${result.annualizedReturn >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                {result.annualizedReturn >= 0 ? '+' : ''}{formatPercent(result.annualizedReturn)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 投资概览 */}
        <Card>
          <CardContent className="pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  投资期数
                </p>
                <p className="text-lg font-semibold mt-1 text-slate-900 dark:text-slate-50">
                  {result.investmentCount} 期
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  投资天数
                </p>
                <p className="text-lg font-semibold mt-1 text-slate-900 dark:text-slate-50">
                  {result.investmentDuration} 天
                </p>
              </div>
            </div>
            {/* 平均溢价率（仅二级市场数据时显示） */}
            {result.dataSource === 'secondary' && result.averagePremiumRate !== undefined && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    平均溢价率
                  </p>
                  <p className={`text-lg font-semibold ${result.averagePremiumRate >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                    {result.averagePremiumRate >= 0 ? '+' : ''}{result.averagePremiumRate.toFixed(2)}%
                  </p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  溢价率 = (二级市场价格 / 一级市场净值 - 1) × 100%
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 详细数据（可折叠） */}
      <details className="text-sm">
        <summary className="cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-50 font-medium py-2 flex items-center justify-between">
          <span>查看投资明细 ({result.details.length} 条)</span>
        </summary>
        <div className="mt-2">
          {/* 导出按钮 */}
          <div className="mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="w-full"
            >
              导出明细数据 (CSV)
            </Button>
          </div>
          {/* 表格 */}
          <div className="max-h-64 overflow-y-auto border rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
              <tr>
                <th className="px-2 py-2 text-left">日期</th>
                <th className="px-2 py-2 text-right">投入</th>
                <th className="px-2 py-2 text-right">购买份额</th>
                {result.dataSource === 'secondary' && (
                  <>
                    <th className="px-2 py-2 text-right">一级净值</th>
                    <th className="px-2 py-2 text-right">二级价格</th>
                    <th className="px-2 py-2 text-right">溢价率</th>
                  </>
                )}
                <th className="px-2 py-2 text-right">净值</th>
                <th className="px-2 py-2 text-right">期末价值</th>
                <th className="px-2 py-2 text-right">收益</th>
              </tr>
            </thead>
            <tbody>
              {result.details.map((detail, index) => (
                <tr key={index} className="border-t">
                  <td className="px-2 py-1">{detail.date}</td>
                  <td className="px-2 py-1 text-right">{formatCurrency(detail.amount)}</td>
                  <td className="px-2 py-1 text-right">{detail.shares.toFixed(2)}</td>
                  {result.dataSource === 'secondary' && (
                    <>
                      <td className="px-2 py-1 text-right">{detail.primaryNav !== undefined ? detail.primaryNav.toFixed(4) : '-'}</td>
                      <td className="px-2 py-1 text-right">{detail.price !== undefined ? detail.price.toFixed(4) : '-'}</td>
                      <td className={`px-2 py-1 text-right ${detail.premiumRate !== undefined && detail.premiumRate >= 0 ? 'text-red-600 dark:text-red-400' : detail.premiumRate !== undefined ? 'text-green-600 dark:text-green-400' : ''}`}>
                        {detail.premiumRate !== undefined ? (detail.premiumRate >= 0 ? '+' : '') + detail.premiumRate.toFixed(2) + '%' : '-'}
                      </td>
                    </>
                  )}
                  <td className="px-2 py-1 text-right">{detail.nav.toFixed(4)}</td>
                  <td className="px-2 py-1 text-right">{formatCurrency(detail.endValue)}</td>
                  <td className={`px-2 py-1 text-right ${detail.profit >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                    {detail.profit >= 0 ? '+' : ''}{formatCurrency(detail.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </details>
    </div>
  );
}
