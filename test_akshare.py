#!/usr/bin/env python3
"""
AkShare ETF 数据获取测试脚本
用于本地调试 ak.fund_etf_hist_sina 接口
"""

import akshare as ak
import pandas as pd
import json

def get_symbol(fund_code: str) -> str:
    """
    根据基金代码生成完整的 symbol

    Args:
        fund_code: 6位基金代码

    Returns:
        完整的 symbol (市场前缀 + 代码)
    """
    if fund_code.startswith('51') or fund_code.startswith('56'):
        return f'sh{fund_code}'  # 上交所
    elif fund_code.startswith('15') or fund_code.startswith('16'):
        return f'sz{fund_code}'  # 深交所
    else:
        return f'sh{fund_code}'  # 默认上交所

def test_etf_data(fund_code: str, start_date: str, end_date: str):
    """
    测试获取 ETF 数据

    Args:
        fund_code: 基金代码（6位）
        start_date: 开始日期 (YYYY-MM-DD)
        end_date: 结束日期 (YYYY-MM-DD)
    """
    # 生成 symbol
    symbol = get_symbol(fund_code)
    market = '上交所' if symbol.startswith('sh') else '深交所'

    print(f"\n{'='*70}")
    print(f"基金代码: {fund_code}")
    print(f"市场: {market}")
    print(f"Symbol: {symbol}")
    print(f"时间范围: {start_date} 至 {end_date}")
    print(f"{'='*70}")

    # 获取数据
    try:
        print(f"\n[1/4] 正在从新浪财经获取数据...")
        df = ak.fund_etf_hist_sina(symbol=symbol)

        print(f"✓ 成功获取全部数据: {len(df)} 条")
        print(f"  数据范围: {df['date'].iloc[0]} 至 {df['date'].iloc[-1]}")
        print(f"  列名: {df.columns.tolist()}")

        # 转换日期列
        print(f"\n[2/4] 转换日期格式...")
        df['date'] = pd.to_datetime(df['date'])

        # 过滤日期范围
        print(f"\n[3/4] 过滤日期范围...")
        start_timestamp = pd.Timestamp(start_date)
        end_timestamp = pd.Timestamp(end_date)

        df_filtered = df[
            (df['date'] >= start_timestamp) &
            (df['date'] <= end_timestamp)
        ]

        print(f"✓ 过滤后数据: {len(df_filtered)} 条")

        # 显示数据
        if len(df_filtered) > 0:
            print(f"\n[4/4] 格式化输出...")
            print(f"\n{'-'*70}")
            print(f"{'日期':<12} {'开盘':<8} {'最高':<8} {'最低':<8} {'收盘':<8} {'成交量':<12} {'成交额':<12}")
            print(f"{'-'*70}")

            for _, row in df_filtered.iterrows():
                print(f"{row['date'].strftime('%Y-%m-%d'):<12} "
                      f"{row['open']:<8.3f} "
                      f"{row['high']:<8.3f} "
                      f"{row['low']:<8.3f} "
                      f"{row['close']:<8.3f} "
                      f"{row['volume']:<12,} "
                      f"{row['amount']:<12,}")

            # 转换为 JSON 格式
            print(f"\n{'-'*70}")
            print("JSON 格式:")
            print(f"{'-'*70}")

            result = []
            for _, row in df_filtered.iterrows():
                result.append({
                    "date": row['date'].strftime('%Y-%m-%d'),
                    "price": float(row['close']),
                    "volume": float(row['volume']),
                    "amount": float(row['amount']),
                    "open": float(row['open']),
                    "high": float(row['high']),
                    "low": float(row['low']),
                })

            print(json.dumps(result, indent=2, ensure_ascii=False))

            print(f"\n{'='*70}")
            print("✓ 测试成功！")
        else:
            print("✗ 指定日期范围内无数据")

    except Exception as e:
        print(f"✗ 获取数据失败: {e}")
        import traceback
        traceback.print_exc()

def quick_test():
    """快速测试"""
    test_cases = [
        ('513500', '2026-01-05', '2026-01-10', '上交所'),
        ('510050', '2026-01-05', '2026-01-10', '上交所'),
        ('159919', '2026-01-05', '2026-01-10', '深交所'),
    ]

    for code, start, end, market in test_cases:
        test_etf_data(code, start, end)

if __name__ == '__main__':
    import sys

    if len(sys.argv) == 1:
        # 无参数，运行所有测试
        print("运行所有测试...")
        quick_test()
    elif len(sys.argv) == 4:
        # 有参数，运行指定测试
        fund_code = sys.argv[1]
        start_date = sys.argv[2]
        end_date = sys.argv[3]
        test_etf_data(fund_code, start_date, end_date)
    else:
        print("使用方法:")
        print("  python3 test_akshare.py                              # 运行所有测试")
        print("  python3 test_akshare.py 513500 2026-01-05 2026-01-10  # 测试指定基金")
