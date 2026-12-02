'use client';

import { InvestmentHistory } from '@/lib/investment-types';
import { formatFrequencyParams, formatQueryTime, clearHistory } from '@/lib/history-storage';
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

interface InvestmentHistoryListProps {
  history: InvestmentHistory[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export default function InvestmentHistoryList({ history, onDelete, onClearAll }: InvestmentHistoryListProps) {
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

  // 导出历史记录为CSV
  const exportToCSV = () => {
    // 准备CSV内容
    const headers = [
      '基金名称',
      '基金代码',
      '定投方式',
      '开始日期',
      '结束日期',
      '每期金额(元)',
      '总本金(元)',
      '总收益(元)',
      '收益率(%)',
      '年化收益率(%)',
      '投资期数',
      '投资天数',
      '查询时间'
    ];

    const rows = history.map(item => [
      item.fundName || item.code,
      item.code,
      formatFrequencyParams(item.frequency, item.weekday, item.monthDay),
      item.startDate,
      item.endDate,
      item.amount.toFixed(2),
      item.totalPrincipal.toFixed(2),
      (item.totalProfit >= 0 ? '+' : '') + item.totalProfit.toFixed(2),
      item.profitRate.toFixed(2),
      item.annualizedReturn.toFixed(2),
      item.investmentCount.toString(),
      item.investmentDuration.toString(),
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
    const fileName = `投资历史记录_${new Date().toISOString().split('T')[0]}.csv`;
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
            <TableHead className="whitespace-nowrap">定投方式</TableHead>
            <TableHead className="whitespace-nowrap">投资周期</TableHead>
            <TableHead className="whitespace-nowrap">每期金额</TableHead>
            <TableHead className="whitespace-nowrap text-right">总本金</TableHead>
            <TableHead className="whitespace-nowrap text-right">总收益</TableHead>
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
                {formatFrequencyParams(item.frequency, item.weekday, item.monthDay)}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {item.startDate} 至 {item.endDate}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {formatCurrency(item.amount)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right">
                {formatCurrency(item.totalPrincipal)}
              </TableCell>
              <TableCell className={`whitespace-nowrap text-right ${item.totalProfit >= 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                {item.totalProfit >= 0 ? '+' : ''}{formatCurrency(item.totalProfit)}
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
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                      <Trash2 className="h-4 w-4" />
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
      </div>
    </div>
  );
}
