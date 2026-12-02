'use client';

import { useState } from 'react';
import { ComparisonResult } from '@/lib/investment-types';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ComparisonResultProps {
  result: ComparisonResult;
}

export default function ComparisonResultDisplay({ result }: ComparisonResultProps) {
  const { periods, fundName, comparisonType } = result;
  const [isExpanded, setIsExpanded] = useState(false);

  // 导出数据为CSV
  const handleExport = () => {
    // 获取环比类型名称
    const comparisonTypeName = comparisonType === 'weekly'
      ? '每周变化趋势'
      : comparisonType === 'monthly'
      ? '每月变化趋势'
      : '每年变化趋势';

    // 构建CSV内容
    let csvContent = '';

    // 添加基本信息
    csvContent += '环比分析结果\n';
    csvContent += `基金名称,${fundName || result.code}\n`;
    csvContent += `基金代码,${result.code}\n`;
    csvContent += `数据源,${result.dataSource === 'secondary' ? '二级市场交易价格' : '一级市场净值'}\n`;
    csvContent += `环比类型,${comparisonTypeName}\n`;
    csvContent += `定投方式,每日定投\n`;
    csvContent += `时间范围,${result.startDate} 至 ${result.endDate}\n`;
    csvContent += `每期金额,¥${result.amount}\n`;
    csvContent += '\n';

    // 添加表头
    let headers = ['序号', '基金名称', '基金代码', '开始日期', '结束日期', '收益率(%)', '年化收益率(%)', '总收益(元)', '总本金(元)', '投资期数', '投资天数'];

    // 如果是二级市场数据，添加溢价率列
    if (result.dataSource === 'secondary') {
      headers = ['序号', '基金名称', '基金代码', '数据源', '开始日期', '结束日期', '收益率(%)', '年化收益率(%)', '平均溢价率(%)', '总收益(元)', '总本金(元)', '投资期数', '投资天数'];
    }

    csvContent += headers.join(',') + '\n';

    // 添加数据行
    periods.forEach((period, index) => {
      let row = [
        `${index + 1}`,
        `${period.fundName || period.code}`,
        `${period.code}`,
      ];

      if (result.dataSource === 'secondary') {
        row.push('二级市场交易价格');
      }

      row.push(
        `${period.periodStartDate}`,
        `${period.periodEndDate}`,
        `${period.profitRate.toFixed(2)}`,
        `${period.annualizedReturn.toFixed(2)}`,
      );

      if (result.dataSource === 'secondary') {
        row.push(period.averagePremiumRate !== undefined ? `${period.averagePremiumRate.toFixed(2)}` : 'N/A');
      }

      row.push(
        `${period.totalProfit.toFixed(2)}`,
        `${period.totalPrincipal.toFixed(2)}`,
        `${period.investmentCount}`,
        `${period.investmentDuration}`
      );

      csvContent += row.join(',') + '\n';
    });

    // 添加统计信息
    csvContent += '\n';
    csvContent += `统计信息\n`;
    csvContent += `总期数,${periods.length}\n`;
    csvContent += `盈利期数,${periods.filter(p => p.totalProfit > 0).length}\n`;
    csvContent += `亏损期数,${periods.filter(p => p.totalProfit < 0).length}\n`;
    csvContent += `总投入本金,¥${periods.reduce((sum, p) => sum + p.totalPrincipal, 0).toFixed(2)}\n`;
    csvContent += `总收益,¥${periods.reduce((sum, p) => sum + p.totalProfit, 0).toFixed(2)}\n`;

    // 添加BOM头，使Excel能正确识别中文
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

    // 创建下载链接
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);

    // 生成文件名：基金代码_环比类型_导出时间.csv
    const now = new Date();
    const timestamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const fileName = `${result.code}_${comparisonType}_${timestamp}.csv`;
    link.setAttribute('download', fileName);

    // 触发下载
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* 结果概览 */}
      <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            {fundName || result.code} - {comparisonType === 'weekly' ? '每周变化趋势' : comparisonType === 'monthly' ? '每月变化趋势' : '每年变化趋势'}
          </h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="h-8"
            >
              <Download className="h-4 w-4 mr-1" />
              导出
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="h-8 w-8 p-0"
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-400">
          <p>定投方式: 每日定投</p>
          <p>时间范围: {result.startDate} 至 {result.endDate}</p>
          <p>每期金额: ¥{result.amount}</p>
        </div>
        {!isExpanded && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              共 {periods.length} 个周期的数据，点击展开查看详情
            </p>
          </div>
        )}
      </div>

      {/* 结果表格 - 可折叠 */}
      {isExpanded && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th className="text-left py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">基金名称</th>
              <th className="text-left py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">基金代码</th>
              {result.dataSource === 'secondary' && (
                <th className="text-left py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">数据源</th>
              )}
              <th className="text-left py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">开始日期</th>
              <th className="text-left py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">结束日期</th>
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">收益率(%)</th>
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">年化收益率(%)</th>
              {result.dataSource === 'secondary' && (
                <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">平均溢价率(%)</th>
              )}
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">总收益(元)</th>
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">总本金(元)</th>
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">投资期数</th>
              <th className="text-right py-3 px-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">投资天数</th>
            </tr>
          </thead>
          <tbody>
            {periods.length === 0 ? (
              <tr>
                <td colSpan={result.dataSource === 'secondary' ? 11 : 10} className="text-center py-8 text-slate-500 dark:text-slate-400">
                  没有可用的数据
                </td>
              </tr>
            ) : (
              periods.map((period, index) => (
                <tr
                  key={index}
                  className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-950 transition-colors"
                >
                  <td className="py-3 px-2 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {period.fundName || period.code}
                  </td>
                  <td className="py-3 px-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {period.code}
                  </td>
                  {result.dataSource === 'secondary' && (
                    <td className="py-3 px-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      二级市场
                    </td>
                  )}
                  <td className="py-3 px-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {period.periodStartDate}
                  </td>
                  <td className="py-3 px-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {period.periodEndDate}
                  </td>
                  <td className={`py-3 px-2 text-right whitespace-nowrap ${
                    period.profitRate >= 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-green-600 dark:text-green-400'
                  }`}>
                    {period.profitRate.toFixed(2)}
                  </td>
                  <td className={`py-3 px-2 text-right whitespace-nowrap ${
                    period.annualizedReturn >= 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-green-600 dark:text-green-400'
                  }`}>
                    {period.annualizedReturn.toFixed(2)}
                  </td>
                  {result.dataSource === 'secondary' && (
                    <td className={`py-3 px-2 text-right whitespace-nowrap ${
                      period.averagePremiumRate !== undefined && period.averagePremiumRate >= 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-green-600 dark:text-green-400'
                    }`}>
                      {period.averagePremiumRate !== undefined ? (period.averagePremiumRate >= 0 ? '+' : '') + period.averagePremiumRate.toFixed(2) + '%' : '-'}
                    </td>
                  )}
                  <td className={`py-3 px-2 text-right whitespace-nowrap ${
                    period.totalProfit >= 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-green-600 dark:text-green-400'
                  }`}>
                    ¥{period.totalProfit.toFixed(2)}
                  </td>
                  <td className="py-3 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    ¥{period.totalPrincipal.toFixed(2)}
                  </td>
                  <td className="py-3 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {period.investmentCount}
                  </td>
                  <td className="py-3 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {period.investmentDuration}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      )}

      {/* 统计信息 */}
      {periods.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">总期数</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {periods.length}
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">盈利期数</p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400">
              {periods.filter(p => p.totalProfit > 0).length}
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">亏损期数</p>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">
              {periods.filter(p => p.totalProfit < 0).length}
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">总投入本金</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              ¥{periods.reduce((sum, p) => sum + p.totalPrincipal, 0).toFixed(0)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
