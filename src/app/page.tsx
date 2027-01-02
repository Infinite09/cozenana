'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  InvestmentCalculatorRequest,
  InvestmentCalculatorResult,
  InvestmentHistory,
  ComparisonCalculatorRequest,
  ComparisonResult,
  OneTimeInvestmentHistory,
  FundCompareRequest,
  FundCompareResult,
  FundCompareSeries,
} from '@/lib/investment-types';
import CalculatorForm from '@/components/calculator-form';
import ResultDisplay from '@/components/result-display';
import InvestmentChart from '@/components/investment-chart';
import PremiumRateChart from '@/components/premium-rate-chart';
import ComparisonForm from '@/components/comparison-form';
import ComparisonResultDisplay from '@/components/comparison-result';
import ComparisonChart from '@/components/comparison-chart';
import FundCompareForm from '@/components/fund-compare-form';
import FundCompareChart from '@/components/fund-compare-chart';
import LadderReference from '@/components/ladder-reference';
import HoldingsPanel from '@/components/holdings-panel';
import TradeRecords from '@/components/trade-records';
import InvestmentNotes from '@/components/investment-notes';
import LoginGate from '@/components/login-gate';
import { getSession, refreshSession, signOut, type Session } from '@/lib/auth';
import OneTimeInvestmentForm from '@/components/one-time-investment-form';
import OneTimeInvestmentResultDisplay, { OneTimeInvestmentResult } from '@/components/one-time-investment-result';
import OneTimeInvestmentHistoryList from '@/components/one-time-investment-history-list';
import {
  saveHistory,
  getHistory,
  deleteHistory,
  clearHistory,
  saveOneTimeInvestmentHistory,
  getOneTimeInvestmentHistory,
  deleteOneTimeInvestmentHistory,
  clearOneTimeInvestmentHistory,
} from '@/lib/history-storage';
import InvestmentHistoryList from '@/components/investment-history-list';
import {
  calculateInvestmentClient,
  calculateOneTimeClient,
  calculateComparisonClient,
  compareFundsClient,
} from '@/lib/client-service';

// 计算单只基金在区间内的净值表现
function getFundStats(fund: FundCompareSeries) {
  const validPoints = fund.points.filter((point) => point.nav > 0);
  if (validPoints.length === 0) {
    return null;
  }

  const first = validPoints[0];
  const last = validPoints[validPoints.length - 1];

  return {
    firstNav: first.nav,
    lastNav: last.nav,
    lastDate: last.date,
    changeRate: ((last.nav / first.nav) - 1) * 100,
  };
}

const FEATURES = [
  { value: 'calculator', label: '定投计算', desc: '多期买入的累计投入与年化收益' },
  { value: 'one-time', label: '收益计算', desc: '一次性投入的收益与年化' },
  { value: 'comparison', label: '环比分析', desc: '两只基金同区间对比' },
  { value: 'fund-compare', label: '基金对比', desc: '多只基金走势对比' },
  { value: 'ladder', label: '补仓/止盈参考', desc: '宽基补仓止盈阶梯' },
  { value: 'holdings', label: '持仓', desc: '持仓分布与金额变化' },
  { value: 'trades', label: '交易记录', desc: '调仓流水与行情参考' },
  { value: 'notes', label: '投资笔记', desc: '投资随笔与投资原则' },
] as const;

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InvestmentCalculatorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyList, setHistoryList] = useState<InvestmentHistory[]>([]);

  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  const [compareLoading, setCompareLoading] = useState(false);
  const [compareResult, setCompareResult] = useState<FundCompareResult | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  const [oneTimeLoading, setOneTimeLoading] = useState(false);
  const [oneTimeResult, setOneTimeResult] = useState<OneTimeInvestmentResult | null>(null);
  const [oneTimeError, setOneTimeError] = useState<string | null>(null);
  const [oneTimeHistoryList, setOneTimeHistoryList] = useState<OneTimeInvestmentHistory[]>([]);
  const [activeView, setActiveView] = useState<string | null>(null);

  // 检查登录状态
  useEffect(() => {
    (async () => {
      const s = getSession();
      if (s && s.expiresAt > Date.now()) {
        setSession(s);
      } else if (s) {
        setSession(await refreshSession(s));
      }
      setAuthChecked(true);
    })();
  }, []);

  // 加载历史记录
  useEffect(() => {
    setHistoryList(getHistory());
    setOneTimeHistoryList(getOneTimeInvestmentHistory());
  }, []);

  const handleCalculate = async (request: InvestmentCalculatorRequest) => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await calculateInvestmentClient(request);

      setResult(data);

      // 保存历史记录
      saveHistory(request, data);
      setHistoryList(getHistory());
    } catch (err) {
      setError(err instanceof Error ? err.message : '计算失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleComparisonCalculate = async (request: ComparisonCalculatorRequest) => {
    setComparisonLoading(true);
    setComparisonError(null);
    setComparisonResult(null);

    try {
      const data = await calculateComparisonClient(request);

      setComparisonResult(data);
    } catch (err) {
      setComparisonError(err instanceof Error ? err.message : '计算失败，请稍后重试');
    } finally {
      setComparisonLoading(false);
    }
  };

  const handleFundCompare = async (request: FundCompareRequest) => {
    setCompareLoading(true);
    setCompareError(null);
    setCompareResult(null);

    try {
      const data = await compareFundsClient(request);

      setCompareResult(data);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : '对比失败，请稍后重试');
    } finally {
      setCompareLoading(false);
    }
  };

  const handleOneTimeCalculate = async (request: { code: string; dataSource: 'primary' | 'secondary'; startDate: string; endDate: string; amount: number }) => {
    setOneTimeLoading(true);
    setOneTimeError(null);
    setOneTimeResult(null);

    try {
      const data = await calculateOneTimeClient(request);

      setOneTimeResult(data);

      // 保存历史记录
      saveOneTimeInvestmentHistory(request, data);
      setOneTimeHistoryList(getOneTimeInvestmentHistory());
    } catch (err) {
      setOneTimeError(err instanceof Error ? err.message : '计算失败，请稍后重试');
    } finally {
      setOneTimeLoading(false);
    }
  };

  const handleDeleteHistory = (id: string) => {
    deleteHistory(id);
    setHistoryList(getHistory());
  };

  const handleClearAllHistory = () => {
    clearHistory();
    setHistoryList([]);
  };

  const handleDeleteOneTimeHistory = (id: string) => {
    deleteOneTimeInvestmentHistory(id);
    setOneTimeHistoryList(getOneTimeInvestmentHistory());
  };

  const handleClearAllOneTimeHistory = () => {
    clearOneTimeInvestmentHistory();
    setOneTimeHistoryList([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center">
        <div className="text-center text-slate-500">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent"></div>
          <p className="mt-2 text-sm">加载中...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginGate onSuccess={() => setSession(getSession())} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* 页面标题 */}
        <div className="relative text-center mb-10">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            轻算
          </h1>
          <div className="mx-auto mt-3 h-1 w-12 rounded-full bg-gradient-to-r from-teal-400 to-teal-600" />
          <button
            onClick={() => {
              signOut();
              setSession(null);
            }}
            className="absolute right-0 top-0 text-xs text-slate-500 underline hover:text-slate-700"
          >
            退出登录
          </button>
        </div>

        {/* 首页：功能导航 */}
        {activeView === null ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {FEATURES.map((f, i) => (
              <button
                key={f.value}
                onClick={() => setActiveView(f.value)}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-400">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="h-1 w-8 rounded-full bg-slate-200 dark:bg-slate-700 transition-colors group-hover:bg-teal-400" />
                </div>
                <div className="mt-3 font-semibold text-slate-800 dark:text-slate-100">
                  {f.label}
                </div>
                <div className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {f.desc}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="max-w-5xl mx-auto mb-4">
              <button
                onClick={() => setActiveView(null)}
                className="text-sm text-slate-500 underline hover:text-slate-700"
              >
                ← 返回首页
              </button>
            </div>
            <Tabs value={activeView} onValueChange={setActiveView} className="space-y-6">
              <TabsList className="flex w-full max-w-5xl mx-auto overflow-x-auto">
                {FEATURES.map((f) => (
                  <TabsTrigger key={f.value} value={f.value} className="flex-none">
                    {f.label}
                  </TabsTrigger>
                ))}
              </TabsList>

          {/* 定投计算页面 */}
          <TabsContent value="calculator">
            <div className="grid gap-6 md:grid-cols-2">
              {/* 左侧：输入表单 */}
              <Card>
                <CardHeader>
                  <CardTitle>投资参数</CardTitle>
                  <CardDescription>
                    同一只基金分多期买入，算累计投入、期末市值与年化收益（可选二级市场数据，查看每日溢价率）
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <CalculatorForm
                    onCalculate={handleCalculate}
                    loading={loading}
                  />
                </CardContent>
              </Card>

              {/* 右侧：结果展示 */}
              <Card>
                <CardHeader>
                  <CardTitle>计算结果</CardTitle>
                  <CardDescription>
                    定投收益分析详情
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {error && (
                    <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg mb-4">
                      {error}
                    </div>
                  )}

                  {loading && (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                          正在计算中...
                        </p>
                      </div>
                    </div>
                  )}

                  {!loading && !result && !error && (
                    <div className="flex items-center justify-center py-12 text-slate-500 dark:text-slate-400">
                      <div className="text-center">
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
                            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                          />
                        </svg>
                        <p>请输入投资参数开始计算</p>
                      </div>
                    </div>
                  )}

                  {result && <ResultDisplay result={result} />}
                </CardContent>
              </Card>
            </div>

            {/* 历史记录区域 */}
            {historyList.length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>投资历史记录</CardTitle>
                  <CardDescription>
                    保存最近 {historyList.length} 次定投计算记录
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <InvestmentHistoryList
                    history={historyList}
                    onDelete={handleDeleteHistory}
                    onClearAll={handleClearAllHistory}
                  />
                </CardContent>
              </Card>
            )}

            {/* 图表区域 - 全宽显示 */}
            {result && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>投资趋势分析</CardTitle>
                  <CardDescription>
                    可视化展示投资价值和收益变化趋势
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <InvestmentChart result={result} />
                </CardContent>
              </Card>
            )}
            {/* 二级市场每日溢价率曲线 */}
            {result?.premiumRateSeries && result.premiumRateSeries.length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>每日溢价率走势</CardTitle>
                  <CardDescription>
                    二级市场交易价格相对一级市场净值的溢价变化
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PremiumRateChart points={result.premiumRateSeries} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* 一次性投入收益计算页面 */}
          <TabsContent value="one-time">
            <div className="grid gap-6 md:grid-cols-2">
              {/* 左侧：输入表单 */}
              <Card>
                <CardHeader>
                  <CardTitle>投资参数</CardTitle>
                  <CardDescription>
                    同一只基金只买一次，算这笔投入到期后的收益与年化
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <OneTimeInvestmentForm
                    onCalculate={handleOneTimeCalculate}
                    loading={oneTimeLoading}
                  />
                </CardContent>
              </Card>

              {/* 右侧：结果展示 */}
              <Card>
                <CardHeader>
                  <CardTitle>计算结果</CardTitle>
                  <CardDescription>
                    一次性投入收益分析详情
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {oneTimeError && (
                    <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg mb-4">
                      {oneTimeError}
                    </div>
                  )}

                  {oneTimeLoading && (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                          正在计算中...
                        </p>
                      </div>
                    </div>
                  )}

                  {!oneTimeLoading && !oneTimeResult && !oneTimeError && (
                    <div className="flex items-center justify-center py-12 text-slate-500 dark:text-slate-400">
                      <div className="text-center">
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
                            d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        <p>请输入投资参数开始计算</p>
                      </div>
                    </div>
                  )}

                  {oneTimeResult && <OneTimeInvestmentResultDisplay result={oneTimeResult} />}
                </CardContent>
              </Card>
            </div>

            {/* 历史记录 */}
            {oneTimeResult && (
              <Card className="col-span-1 md:col-span-2">
                <CardHeader>
                  <CardTitle>历史记录</CardTitle>
                  <CardDescription>
                    查看之前的计算记录
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <OneTimeInvestmentHistoryList
                    history={oneTimeHistoryList}
                    onDelete={handleDeleteOneTimeHistory}
                    onClearAll={handleClearAllOneTimeHistory}
                  />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* 环比分析页面 */}
          <TabsContent value="comparison">
            <div className="grid gap-6 md:grid-cols-2">
              {/* 左侧：输入表单 */}
              <Card>
                <CardHeader>
                  <CardTitle>环比分析参数</CardTitle>
                  <CardDescription>
                    同一只基金切成多段，选一次性投入即可算出每年度/每月度收益率
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ComparisonForm
                    onCalculate={handleComparisonCalculate}
                    loading={comparisonLoading}
                  />
                </CardContent>
              </Card>

              {/* 右侧：结果展示 */}
              <Card>
                <CardHeader>
                  <CardTitle>环比分析结果</CardTitle>
                  <CardDescription>
                    按周期展示定投收益变化趋势
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {comparisonError && (
                    <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg mb-4">
                      {comparisonError}
                    </div>
                  )}

                  {comparisonLoading && (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                          正在计算中...
                        </p>
                      </div>
                    </div>
                  )}

                  {!comparisonLoading && !comparisonResult && !comparisonError && (
                    <div className="flex items-center justify-center py-12 text-slate-500 dark:text-slate-400">
                      <div className="text-center">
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
                            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                          />
                        </svg>
                        <p>请输入参数开始环比分析</p>
                      </div>
                    </div>
                  )}

                  {comparisonResult && <ComparisonResultDisplay result={comparisonResult} />}
                </CardContent>
              </Card>
            </div>

            {/* 图表区域 - 全宽显示 */}
            {comparisonResult && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>环比分析趋势图表</CardTitle>
                  <CardDescription>
                    可视化展示各周期的收益变化趋势
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ComparisonChart result={comparisonResult} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* 双基金净值对比页面 */}
          <TabsContent value="fund-compare">
            <div className="grid gap-6 md:grid-cols-2">
              {/* 左侧：输入表单 */}
              <Card>
                <CardHeader>
                  <CardTitle>基金对比参数</CardTitle>
                  <CardDescription>
                    两只基金放在同一区间，比净值走势与区间涨跌幅
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FundCompareForm
                    onCalculate={handleFundCompare}
                    loading={compareLoading}
                  />
                </CardContent>
              </Card>

              {/* 右侧：区间表现概览 */}
              <Card>
                <CardHeader>
                  <CardTitle>区间表现</CardTitle>
                  <CardDescription>
                    同一时间段内两只基金的净值变化
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {compareError && (
                    <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg mb-4">
                      {compareError}
                    </div>
                  )}

                  {compareLoading && (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                          正在获取基金数据...
                        </p>
                      </div>
                    </div>
                  )}

                  {!compareLoading && !compareResult && !compareError && (
                    <div className="flex items-center justify-center py-12 text-slate-500 dark:text-slate-400">
                      <div className="text-center">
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
                            d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
                          />
                        </svg>
                        <p>请输入 2 个基金代码开始对比</p>
                      </div>
                    </div>
                  )}

                  {compareResult && (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        区间：{compareResult.startDate} 至 {compareResult.endDate}
                      </p>
                      {compareResult.funds.map((fund, index) => {
                        const stats = getFundStats(fund);
                        const color = index === 0 ? '#2563eb' : '#ef4444';

                        return (
                          <div
                            key={fund.code}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-4"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="inline-block h-3 w-3 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                <span className="font-medium text-slate-900 dark:text-slate-50">
                                  {fund.name}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  {fund.code}
                                </span>
                              </div>
                              {stats && (
                                <span
                                  className={`text-sm font-semibold ${
                                    stats.changeRate >= 0
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-green-600 dark:text-green-400'
                                  }`}
                                >
                                  {stats.changeRate >= 0 ? '+' : ''}
                                  {stats.changeRate.toFixed(2)}%
                                </span>
                              )}
                            </div>
                            {stats ? (
                              <div className="grid grid-cols-3 gap-2 text-sm">
                                <div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">起始净值</p>
                                  <p className="font-medium">{stats.firstNav.toFixed(4)}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">最新净值</p>
                                  <p className="font-medium">{stats.lastNav.toFixed(4)}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">净值日期</p>
                                  <p className="font-medium">{stats.lastDate}</p>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-slate-500">该区间内无有效净值数据</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 对比图表 - 全宽显示 */}
            {compareResult && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>净值走势对比</CardTitle>
                  <CardDescription>
                    两只基金的净值曲线绘制在同一张图中
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FundCompareChart result={compareResult} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* 补仓/止盈参考页面 */}
          <TabsContent value="ladder">
            <LadderReference />
          </TabsContent>

          {/* 持仓页面 */}
          <TabsContent value="holdings">
            <HoldingsPanel />
          </TabsContent>

          {/* 交易记录页面 */}
          <TabsContent value="trades">
            <TradeRecords />
          </TabsContent>

          {/* 投资笔记页面 */}
          <TabsContent value="notes">
            <InvestmentNotes />
          </TabsContent>

            </Tabs>

            {/* 底部说明 */}
            <div className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <p>
                数据来源：天天基金网（东方财富）净值数据，实时真实数据
              </p>
              <p className="mt-1">
                计算结果仅供参考，投资有风险，入市需谨慎。
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
