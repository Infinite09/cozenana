'use client';

import { OneTimeInvestmentHistory } from '@/lib/investment-types';
import { formatDataSource, formatQueryTime } from '@/lib/history-storage';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Trash2, Download } from 'lucide-react';

interface OneTimeInvestmentHistoryListProps {
  history: OneTimeInvestmentHistory[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export default function OneTimeInvestmentHistoryList({
  history,
  onDelete,
  onClearAll,
}: OneTimeInvestmentHistoryListProps) {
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

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('zh-CN', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    }).format(value);
  };

  // 导出历史记录为CSV
  const exportToCSV = () => {
    // 准备CSV内容
    const headers = [
      '基金名称',
      '基金代码',
      '数据源',
      '开始日期',
      '结束日期',
      '投入金额(元)',
      '开始净值',
      '结束净值',
      '购买份额',
      '最终金额(元)',
      '收益(元)',
      '收益率(%)',
      '年化收益率(%)',
      '自然日历天数',
      '交易日天数',
      '查询时间'
    ];

    const rows = history.map(item => [
      item.fundName || item.code,
      item.code,
      formatDataSource(item.dataSource),
      item.startDate,
      item.endDate,
      item.amount.toFixed(2),
      item.startNav.toFixed(4),
      item.endNav.toFixed(4),
      item.shares.toFixed(4),
      item.finalAmount.toFixed(2),
      (item.profit >= 0 ? '+' : '') + item.profit.toFixed(2),
      item.profitRate.toFixed(2),
      item.annualizedReturn.toFixed(2),
      item.investmentDays.toString(),
      item.tradingDays.toString(),
      formatQueryTime(item.queryTime)
    ]);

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

    // 生成文件名
    const fileName = `一次性投入历史记录_${new Date().toISOString().split('T')[0]}.csv`;
    link.download = fileName;

    // 触发下载
    document.body.appendChild(link);
    link.click();

    // 清理
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* 导出和清空按钮 */}
      <div className="mb-4 flex justify-end gap-2">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Trash2 className="h-4 w-4 mr-2" />
              清空所有记录
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认清空</AlertDialogTitle>
              <AlertDialogDescription>
                确定要清空所有历史记录吗？此操作无法撤销。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={onClearAll}>
                清空
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button
          variant="outline"
          size="sm"
          onClick={exportToCSV}
        >
          <Download className="h-4 w-4 mr-2" />
          导出历史记录
        </Button>
      </div>

      {/* 表格 */}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">基金名称</TableHead>
              <TableHead className="whitespace-nowrap">基金代码</TableHead>
              <TableHead className="whitespace-nowrap">数据源</TableHead>
              <TableHead className="whitespace-nowrap">投资周期</TableHead>
              <TableHead className="whitespace-nowrap">投入金额</TableHead>
              <TableHead className="whitespace-nowrap">开始净值</TableHead>
              <TableHead className="whitespace-nowrap">结束净值</TableHead>
              <TableHead className="whitespace-nowrap">购买份额</TableHead>
              <TableHead className="whitespace-nowrap text-right">最终金额</TableHead>
              <TableHead className="whitespace-nowrap text-right">收益</TableHead>
              <TableHead className="whitespace-nowrap text-right">收益率</TableHead>
              <TableHead className="whitespace-nowrap text-right">年化收益</TableHead>
              <TableHead className="whitespace-nowrap">查询时间</TableHead>
              <TableHead className="whitespace-nowrap text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap font-medium">
                  {item.fundName || ''}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {item.code}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDataSource(item.dataSource)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {item.startDate} 至 {item.endDate}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatCurrency(item.amount)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatNumber(item.startNav)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatNumber(item.endNav)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {item.shares.toFixed(2)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right">
                  {formatCurrency(item.finalAmount)}
                </TableCell>
                <TableCell className={`whitespace-nowrap text-right ${item.profit >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                  {item.profit >= 0 ? '+' : ''}{formatCurrency(item.profit)}
                </TableCell>
                <TableCell className={`whitespace-nowrap text-right ${item.profitRate >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                  {formatPercent(item.profitRate)}
                </TableCell>
                <TableCell className={`whitespace-nowrap text-right ${item.annualizedReturn >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                  {formatPercent(item.annualizedReturn)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {formatQueryTime(item.queryTime)}
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-right">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Trash2 className="h-4 w-4 text-slate-500 hover:text-red-600" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>确认删除</AlertDialogTitle>
                        <AlertDialogDescription>
                          确定要删除这条历史记录吗？此操作无法撤销。
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={() => onDelete(item.id)}>
                          删除
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {/* 空状态 */}
        {history.length === 0 && (
          <div className="text-center py-12 text-slate-500 dark:text-slate-400">
            <svg
              className="mx-auto h-12 w-12 mb-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p>暂无历史记录</p>
            <p className="text-sm mt-2">进行计算后会显示历史记录</p>
          </div>
        )}
      </div>
    </div>
  );
}
