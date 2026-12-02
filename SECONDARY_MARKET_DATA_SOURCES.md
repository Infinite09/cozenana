# 基金二级市场真实交易价格获取方法

## 概述

当前系统采用多级降级机制获取ETF基金的二级市场真实交易价格，确保数据来源的可靠性和稳定性。

## 数据源优先级

### 1. AkShare 新浪财经接口（首选）

**技术栈**: Python + FastAPI + AkShare

**服务端口**: 9001

**API接口**:
```
GET http://localhost:9001/api/etf/secondary-market
```

**请求参数**:
- `fund_code`: ETF基金代码（6位数字）
- `start_date`: 开始日期（YYYY-MM-DD）
- `end_date`: 结束日期（YYYY-MM-DD）

**示例请求**:
```
http://localhost:9001/api/etf/secondary-market?fund_code=513500&start_date=2026-01-05&end_date=2026-01-10
```

**返回数据格式**:
```json
[
  {
    "date": "2026-01-05",
    "price": 2.468,
    "volume": 133276454.0,
    "amount": 327515740.0,
    "open": 2.437,
    "high": 2.469,
    "low": 2.435
  }
]
```

**数据来源**: 新浪财经 `fund_etf_hist_sina` 接口

**市场前缀规则**:
- 51/56 开头: 上交所 (sh)
- 15/16 开头: 深交所 (sz)

**优点**:
- 数据全面（包含开盘价、最高价、最低价、收盘价、成交量、成交额）
- 实时更新
- 无需API密钥

**依赖**:
```bash
pip3 install akshare fastapi uvicorn
```

---

### 2. 东方财富股票历史数据接口（备选）

**技术栈**: JavaScript/TypeScript (Fetch API)

**数据源**: 东方财富 K线数据接口

**API地址**:
```
https://push2his.eastmoney.com/api/qt/stock/kline/get
```

**请求参数**:
- `secid`: 市场代码.股票代码（如: 1.513500）
- `fields1`: f1,f2,f3,f4,f5,f6
- `fields2`: f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61
- `klt`: 101（日K线）
- `fqt`: 1（前复权）
- `beg`: 开始日期（YYYYMMDD）
- `end`: 结束日期（YYYYMMDD）

**市场代码规则**:
- 上交所（51/56开头）: `secid=1.513500`
- 深交所（15/16开头）: `secid=0.159919`

**示例请求**:
```
https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=1.513500&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=1&beg=20260105&end=20260110
```

**返回数据格式**:
```json
{
  "data": {
    "klines": [
      "2026-01-05,2.437,2.468,2.469,2.435,133276454,327515740,1.31,1.89,0.046,8.48"
    ]
  }
}
```

**K线数据解析**:
- 位置0: 日期
- 位置1: 开盘价
- 位置2: 收盘价（用于计算净值）
- 位置3: 最高价
- 位置4: 最低价
- 位置5: 成交量
- 位置6: 成交额

**优点**:
- 无需额外服务
- 响应速度快
- 数据可靠

---

### 3. Tushare API（已弃用）

**技术栈**: JavaScript/TypeScript (Fetch API)

**数据源**: Tushare Pro `fund_daily` 接口

**API地址**:
```
https://api.tushare.pro
```

**请求体**:
```json
{
  "api_name": "fund_daily",
  "token": "YOUR_TUSHARE_TOKEN",
  "params": {
    "ts_code": "513500.SH",
    "start_date": "20260105",
    "end_date": "20260110"
  },
  "fields": "trade_date,open,high,low,close,vol,amount"
}
```

**状态**: 已弃用，需要API Token且权限受限

---

## 调用流程

```
用户请求
    ↓
getSecondaryMarketData(fundCode, startDate, endDate)
    ↓
优先尝试 Python 服务（AkShare）
    ↓ 成功
返回数据 ✓
    ↓ 失败
降级到东方财富接口
    ↓ 成功
返回数据 ✓
    ↓ 失败
降级到一级市场数据（无溢价率）
    ↓
返回一级市场数据
```

---

## 实现代码位置

### Python 服务
- **文件**: `etf_service.py`
- **端口**: 9001
- **函数**: `get_etf_secondary_market()`
- **核心接口**: `ak.fund_etf_hist_sina(symbol=sh513500)`

### TypeScript 调用
- **文件**: `src/lib/fund-api.ts`
- **主函数**: `getSecondaryMarketData()`
- **Python服务调用**: `getSecondaryMarketDataFromPythonService()`
- **东方财富调用**: 直接在主函数中实现

---

## 数据验证

### 1. Python 服务验证
```bash
curl "http://localhost:9001/api/etf/secondary-market?fund_code=513500&start_date=2026-01-05&end_date=2026-01-10"
```

### 2. 东方财富接口验证
```bash
curl "https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=1.513500&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=1&beg=20260105&end=20260110"
```

### 3. Next.js API 验证
```bash
curl -X POST http://localhost:5000/api/calculate \
  -H "Content-Type: application/json" \
  -d '{
    "code": "513500",
    "dataSource": "secondary",
    "amount": 1000,
    "startDate": "2026-01-05",
    "endDate": "2026-01-10",
    "frequency": "daily"
  }'
```

---

## 关键特性

### 1. 自动降级机制
- Python服务失败 → 东方财富接口
- 东方财富接口失败 → 一级市场数据

### 2. 数据完整性
- 日期范围过滤
- 按日期排序（从早到晚）
- 缺失数据处理

### 3. 错误处理
- HTTP状态码检查
- 数据格式验证
- 超时控制（30秒）
- 详细日志记录

---

## 维护建议

### 检查服务状态
```bash
# 检查Python服务
ss -tuln | grep :9001

# 检查Next.js服务
ss -tuln | grep :5000

# 检查服务日志
tail -f /app/work/logs/bypass/etf_service.log
```

### 重启服务
```bash
# 杀死Python服务
pkill -f etf_service.py

# 重新启动
python3 etf_service.py > /app/work/logs/bypass/etf_service.log 2>&1 &

# 验证启动
ss -tuln | grep :9001
```

### 更新依赖
```bash
# 更新Python依赖
pip3 install --upgrade akshare fastapi uvicorn
```

---

## 总结

当前系统采用**双重数据源**策略：

1. **首选**: AkShare 新浪财经接口（Python服务，端口9001）
2. **备选**: 东方财富K线接口（直接调用）

通过智能降级机制确保数据获取的稳定性和可靠性，为用户提供准确的ETF二级市场交易价格。
