# AkShare `fund_etf_hist_sina` 快速参考

## 一行代码示例

```python
import akshare as ak

# 获取 513500 的数据
df = ak.fund_etf_hist_sina(symbol='sh513500')
print(df.head())
```

## Symbol 格式

```
sh513500  # 上交所（51、56开头）
sz159919  # 深交所（15、16开头）
```

## 返回数据结构

| 列名 | 类型 | 说明 |
|------|------|------|
| date | str | 日期 (YYYY-MM-DD) |
| open | float | 开盘价 |
| high | float | 最高价 |
| low | float | 最低价 |
| close | float | 收盘价 |
| volume | int | 成交量 |
| amount | int | 成交额 |

## 完整示例

```python
import akshare as ak
import pandas as pd

# 1. 获取数据
df = ak.fund_etf_hist_sina(symbol='sh513500')

# 2. 转换日期列
df['date'] = pd.to_datetime(df['date'])

# 3. 过滤日期范围
start_date = '2026-01-05'
end_date = '2026-01-10'
df_filtered = df[
    (df['date'] >= pd.Timestamp(start_date)) &
    (df['date'] <= pd.Timestamp(end_date))
]

# 4. 转换为 JSON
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

print(result)
```

## 常用命令

```bash
# 安装依赖
pip3 install akshare pandas

# 快速测试
python3 -c "import akshare as ak; print(ak.fund_etf_hist_sina(symbol='sh513500').head())"

# 运行测试脚本
python3 test_akshare.py 513500 2026-01-05 2026-01-10

# 运行所有测试
python3 test_akshare.py
```

## 测试脚本

已提供完整测试脚本：`test_akshare.py`

```bash
# 测试指定基金
python3 test_akshare.py 513500 2026-01-05 2026-01-10

# 测试多个基金
python3 test_akshare.py 159919 2026-01-05 2026-01-10
python3 test_akshare.py 510050 2026-01-05 2026-01-10
```

## 输出示例

```
日期           开盘       最高       最低       收盘       成交量          成交额
----------------------------------------------------------------------
2026-01-05   2.437    2.469    2.435    2.468    133,276,454  327,515,740
2026-01-06   2.470    2.472    2.455    2.467    109,696,813  270,270,708
...
```

## 更多信息

详细文档请查看：`AKSHARE_USAGE_GUIDE.md`
