# AkShare `fund_etf_hist_sina` 接口使用指南

## 接口概述

**函数名**: `ak.fund_etf_hist_sina`

**功能**: 获取新浪财经 ETF 基金的日行情数据

**数据来源**: 新浪财经 (https://finance.sina.com.cn/fund/quotes/159996/bc.shtml)

## 安装依赖

```bash
pip3 install akshare pandas
```

## 函数签名

```python
ak.fund_etf_hist_sina(symbol: str = 'sh510050') -> pandas.core.frame.DataFrame
```

### 参数说明

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| symbol | str | 是 | ETF 代码，格式：市场前缀 + 6位基金代码 |

### 返回值

**类型**: pandas.DataFrame

**形状**: (N, 7) - N条数据，7列

**列名**:
- `date`: 日期 (YYYY-MM-DD)
- `open`: 开盘价
- `high`: 最高价
- `low`: 最低价
- `close`: 收盘价
- `volume`: 成交量
- `amount`: 成交额

## Symbol 格式规则

### 市场前缀

| 市场前缀 | 基金代码前缀 | 交易所 | 示例 |
|---------|-------------|--------|------|
| `sh` | 51, 56 | 上交所 | sh513500 |
| `sz` | 15, 16 | 深交所 | sz159919 |

### Symbol 拼接规则

```python
# 上交所
symbol = f"sh{fund_code}"  # 例如: sh513500

# 深交所
symbol = f"sz{fund_code}"  # 例如: sz159919
```

### 代码规则函数

```python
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
        # 默认上交所
        return f'sh{fund_code}'
```

## 基础使用示例

### 示例 1: 获取全部历史数据

```python
import akshare as ak

# 获取 513500 的全部历史数据
df = ak.fund_etf_hist_sina(symbol='sh513500')

print(f"数据量: {len(df)} 条")
print(f"数据范围: {df['date'].iloc[0]} 至 {df['date'].iloc[-1]}")
print(f"\n最新数据:")
print(df.tail(1))
```

**输出**:
```
数据量: 2931 条
数据范围: 2014-01-15 至 2026-02-03

最新数据:
          date   open   high    low  close     volume     amount
2930  2026-02-03  2.399  2.405  2.368  2.375  245208600  583504312
```

### 示例 2: 按日期范围过滤

```python
import akshare as ak
import pandas as pd

# 获取数据
df = ak.fund_etf_hist_sina(symbol='sh513500')

# 转换日期列
df['date'] = pd.to_datetime(df['date'])

# 设置日期范围
start_date = '2026-01-05'
end_date = '2026-01-10'

# 过滤数据
start_timestamp = pd.Timestamp(start_date)
end_timestamp = pd.Timestamp(end_date)

df_filtered = df[
    (df['date'] >= start_timestamp) & 
    (df['date'] <= end_timestamp)
]

print(f"过滤后数据量: {len(df_filtered)} 条")
print(df_filtered)
```

**输出**:
```
过滤后数据量: 5 条
           date   open   high    low  close     volume     amount
2909 2026-01-05  2.437  2.469  2.435  2.468  133276454  327515740
2910 2026-01-06  2.470  2.472  2.455  2.467  109696813  270270708
2911 2026-01-07  2.470  2.477  2.462  2.465  100302685  247803068
2912 2026-01-08  2.465  2.465  2.455  2.458   60872600  149608354
2913 2026-01-09  2.458  2.460  2.451  2.460   72480073  178078830
```

### 示例 3: 转换为列表格式（JSON）

```python
import akshare as ak
import pandas as pd

# 获取数据
df = ak.fund_etf_hist_sina(symbol='sh513500')

# 转换日期列
df['date'] = pd.to_datetime(df['date'])

# 过滤日期范围
start_date = '2026-01-05'
end_date = '2026-01-10'
start_timestamp = pd.Timestamp(start_date)
end_timestamp = pd.Timestamp(end_date)

df_filtered = df[
    (df['date'] >= start_timestamp) & 
    (df['date'] <= end_timestamp)
]

# 转换为列表格式
result = []
for _, row in df_filtered.iterrows():
    result.append({
        "date": row['date'].strftime('%Y-%m-%d'),
        "price": float(row['close']),  # 使用收盘价作为价格
        "volume": float(row['volume']),
        "amount": float(row['amount']),
        "open": float(row['open']),
        "high": float(row['high']),
        "low": float(row['low']),
    })

print(result)
```

**输出**:
```python
[
    {
        "date": "2026-01-05",
        "price": 2.468,
        "volume": 133276454.0,
        "amount": 327515740.0,
        "open": 2.437,
        "high": 2.469,
        "low": 2.435
    },
    {
        "date": "2026-01-06",
        "price": 2.467,
        "volume": 109696813.0,
        "amount": 270270708.0,
        "open": 2.47,
        "high": 2.472,
        "low": 2.455
    },
    ...
]
```

### 示例 4: 批量获取多个基金

```python
import akshare as ak

# 要获取的基金列表
fund_codes = ['513500', '510050', '159919']

results = {}
for code in fund_codes:
    # 生成 symbol
    if code.startswith('51') or code.startswith('56'):
        symbol = f'sh{code}'
    elif code.startswith('15') or code.startswith('16'):
        symbol = f'sz{code}'
    else:
        symbol = f'sh{code}'
    
    # 获取数据
    try:
        df = ak.fund_etf_hist_sina(symbol=symbol)
        results[code] = {
            'success': True,
            'data_count': len(df),
            'latest': df.iloc[-1].to_dict()
        }
        print(f"✓ {code} ({symbol}): {len(df)} 条数据")
    except Exception as e:
        results[code] = {
            'success': False,
            'error': str(e)
        }
        print(f"✗ {code} ({symbol}): {e}")

print(f"\n汇总:")
for code, info in results.items():
    if info['success']:
        print(f"{code}: {info['data_count']} 条, 最新收盘价: {info['latest']['close']}")
```

## 完整调试脚本

### 脚本 1: 基础测试

```python
#!/usr/bin/env python3
"""
AkShare ETF 数据获取测试脚本
"""

import akshare as ak
import pandas as pd

def test_etf_data(fund_code: str, start_date: str, end_date: str):
    """
    测试获取 ETF 数据

    Args:
        fund_code: 基金代码（6位）
        start_date: 开始日期 (YYYY-MM-DD)
        end_date: 结束日期 (YYYY-MM-DD)
    """
    # 生成 symbol
    if fund_code.startswith('51') or fund_code.startswith('56'):
        symbol = f'sh{fund_code}'
        market = '上交所'
    elif fund_code.startswith('15') or fund_code.startswith('16'):
        symbol = f'sz{fund_code}'
        market = '深交所'
    else:
        symbol = f'sh{fund_code}'
        market = '上交所（默认）'

    print(f"\n{'='*60}")
    print(f"基金代码: {fund_code}")
    print(f"市场: {market}")
    print(f"Symbol: {symbol}")
    print(f"时间范围: {start_date} 至 {end_date}")
    print(f"{'='*60}")

    # 获取数据
    try:
        df = ak.fund_etf_hist_sina(symbol=symbol)
        print(f"✓ 成功获取全部数据: {len(df)} 条")
        print(f"  数据范围: {df['date'].iloc[0]} 至 {df['date'].iloc[-1]}")

        # 转换日期列
        df['date'] = pd.to_datetime(df['date'])

        # 过滤日期范围
        start_timestamp = pd.Timestamp(start_date)
        end_timestamp = pd.Timestamp(end_date)

        df_filtered = df[
            (df['date'] >= start_timestamp) & 
            (df['date'] <= end_timestamp)
        ]

        print(f"✓ 过滤后数据: {len(df_filtered)} 条")

        # 显示数据
        if len(df_filtered) > 0:
            print(f"\n详细数据:")
            print(df_filtered.to_string(index=False))

            # 转换为列表格式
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

            print(f"\nJSON 格式:")
            import json
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            print("✗ 指定日期范围内无数据")

    except Exception as e:
        print(f"✗ 获取数据失败: {e}")
        import traceback
        traceback.print_exc()

# 测试
if __name__ == '__main__':
    # 测试 513500
    test_etf_data('513500', '2026-01-05', '2026-01-10')

    # 测试 159919（深交所）
    test_etf_data('159919', '2026-01-05', '2026-01-10')
```

### 脚本 2: API 服务模拟

```python
#!/usr/bin/env python3
"""
模拟 ETF 二级市场数据服务
"""

import akshare as ak
import pandas as pd
import json
from fastapi import FastAPI, HTTPException, Query
import uvicorn

app = FastAPI(title="ETF 二级市场数据服务")

def get_market_prefix(fund_code: str) -> str:
    """获取市场前缀"""
    if fund_code.startswith('51') or fund_code.startswith('56'):
        return 'sh'
    elif fund_code.startswith('15') or fund_code.startswith('16'):
        return 'sz'
    else:
        return 'sh'

@app.get("/api/etf/secondary-market")
async def get_etf_secondary_market(
    fund_code: str = Query(..., min_length=6, max_length=6),
    start_date: str = Query(..., regex=r"^\d{4}-\d{2}-\d{2}$"),
    end_date: str = Query(..., regex=r"^\d{4}-\d{2}-\d{2}$"),
):
    """
    获取 ETF 二级市场数据
    """
    try:
        # 验证基金代码
        if not fund_code.isdigit() or len(fund_code) != 6:
            raise HTTPException(status_code=400, detail="基金代码必须是6位数字")

        # 验证日期格式
        try:
            pd.to_datetime(start_date)
            pd.to_datetime(end_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="日期格式错误")

        # 生成 symbol
        market_prefix = get_market_prefix(fund_code)
        symbol = f"{market_prefix}{fund_code}"

        print(f"获取 {fund_code} 数据: {start_date} 至 {end_date}")

        # 获取数据
        df = ak.fund_etf_hist_sina(symbol=symbol)

        if df.empty:
            raise HTTPException(status_code=404, detail=f"未找到基金 {fund_code} 的数据")

        # 过滤日期范围
        df['date'] = pd.to_datetime(df['date'])
        start_timestamp = pd.Timestamp(start_date)
        end_timestamp = pd.Timestamp(end_date)

        df_filtered = df[
            (df['date'] >= start_timestamp) & 
            (df['date'] <= end_timestamp)
        ]

        if df_filtered.empty:
            raise HTTPException(
                status_code=404,
                detail=f"在 {start_date} 到 {end_date} 期间未找到数据"
            )

        # 转换为标准格式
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

        return result

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取数据失败: {str(e)}")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=9001)
```

## 常见问题

### Q1: 如何确定市场前缀？

**A**: 根据基金代码前缀判断：
- 51、56 开头 → 上交所 → `sh` 前缀
- 15、16 开头 → 深交所 → `sz` 前缀

### Q2: 数据更新频率？

**A**: 交易日收盘后更新，通常包含当日数据。

### Q3: 数据包含哪些字段？

**A**: 包含 7 个字段：
- 日期、开盘价、最高价、最低价、收盘价、成交量、成交额

### Q4: 如何获取特定日期范围？

**A**: 先获取全部数据，然后使用 pandas 进行日期过滤：
```python
df['date'] = pd.to_datetime(df['date'])
df_filtered = df[
    (df['date'] >= pd.Timestamp('2026-01-01')) & 
    (df['date'] <= pd.Timestamp('2026-01-31'))
]
```

### Q5: 数据为空怎么办？

**A**: 检查：
1. symbol 格式是否正确（sh513500 或 sz159919）
2. 基金代码是否存在
3. 网络连接是否正常

## 测试命令

### 快速测试

```bash
# 测试单个基金
python3 -c "
import akshare as ak
df = ak.fund_etf_hist_sina(symbol='sh513500')
print(f'数据量: {len(df)}')
print(df.head())
"

# 测试深交所基金
python3 -c "
import akshare as ak
df = ak.fund_etf_hist_sina(symbol='sz159919')
print(f'数据量: {len(df)}')
print(df.head())
"
```

### 完整测试

```bash
# 运行测试脚本
python3 test_etf_data.py

# 启动 API 服务
python3 etf_service.py

# 测试 API
curl "http://localhost:9001/api/etf/secondary-market?fund_code=513500&start_date=2026-01-05&end_date=2026-01-10"
```

## 总结

**核心要点**:
1. Symbol 格式：市场前缀 + 基金代码（sh513500）
2. 返回数据：DataFrame，7列（date, open, high, low, close, volume, amount）
3. 日期过滤：先获取全部数据，再用 pandas 过滤
4. 数据转换：可以转换为列表、JSON 等格式

**推荐流程**:
1. 确定基金代码
2. 生成 symbol（添加市场前缀）
3. 调用 `ak.fund_etf_hist_sina(symbol)`
4. 转换日期列
5. 按日期范围过滤
6. 转换为目标格式
