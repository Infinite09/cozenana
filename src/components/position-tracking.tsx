'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

// 个人飞书多维表格「持仓记录」
const FEISHU_BASE_URL = 'https://ycn98zf3vvzh.feishu.cn/base/LlNMbdq7qauzGesnlq2caLr0nUd?table=tbl8UJx5tmgUbho1&view=vewNHwuNoW';

export default function PositionTracking() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* 打开持仓表格 */}
      <Card>
        <CardHeader>
          <CardTitle>持仓记录</CardTitle>
          <CardDescription>
            加仓 / 减仓流水存在你的个人飞书多维表格里，永久保存、换设备不丢、仅自己可见
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button asChild size="lg" className="w-full">
            <a href={FEISHU_BASE_URL} target="_blank" rel="noopener noreferrer">
              打开持仓表格
            </a>
          </Button>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            在飞书表格里手动添加一行记录：方向选「加仓」或「减仓」，填好价格、份额、金额即可。
          </p>
        </CardContent>
      </Card>

      {/* 数据怎么用 */}
      <Card>
        <CardHeader>
          <CardTitle>数据怎么用</CardTitle>
          <CardDescription>
            数据在你的个人飞书里，不随 App 公开
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <p>· 记一笔：打开表格，手动加一行</p>
          <p>· 看仓位：当前持仓 = 累计加仓份额 − 累计减仓份额</p>
          <p>· 要分析：在飞书里导出 CSV 发我，我帮你算盈亏、成本、加仓节奏</p>
        </CardContent>
      </Card>
    </div>
  );
}
