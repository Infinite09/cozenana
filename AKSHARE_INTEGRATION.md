# AkShare 集成说明

## 概述

由于 Tushare API 权限不足，本应用已集成 AkShare 作为 ETF 二级市场数据源。AkShare 是一个开源的财经数据接口库，通过新浪财经接口获取数据。

## 架构说明

### Python 服务（端口 9001）

运行一个 Python FastAPI 服务，提供 ETF 二级市场数据接口：

- **服务文件**: `etf_service.py`
- **端口**: 9001
- **API 文档**: http://localhost:9001/docs
- **数据源**: 新浪财经（通过 AkShare）

### Node.js 应用（端口 5000）

Next.js 应用通过调用 Python 服务获取二级市场数据，并与一级市场净值合并计算溢价率。

## 使用方法

### 1. 启动 Python 服务

```bash
# 后台启动
nohup python3 etf_service.py > /app/work/logs/bypass/etf_service.log 2>&1 &

# 查看服务状态
curl http://localhost:9001/health
```

### 2. 健康检查

```bash
curl http://localhost:9001/health
```

预期返回：
```json
{
  "status": "ok",
  "service": "ETF二级市场数据服务"
}
```

### 3. API 接口

#### 获取 ETF 二级市场数据

**接口**: `GET /api/etf/secondary-market`

**参数**:
- `fund_code`: ETF基金代码（6位数字）
- `start_date`: 开始日期（YYYY-MM-DD）
- `end_date`: 结束日期（YYYY-MM-DD）

**示例**:
```bash
curl "http://localhost:9001/api/etf/secondary-market?fund_code=513500&start_date=2024-12-01&end_date=2024-12-31"
```

**返回示例**:
```json
[
  {
    "date": "2024-12-02",
    "price": 2.199,
    "volume": 238813400.0,
    "amount": 523979093.0,
    "open": 2.199,
    "high": 2.202,
    "low": 2.184
  },
  {
    "date": "2024-12-03",
    "price": 2.217,
    "volume": 192134832.0,
    "amount": 425336733.0,
    "open": 2.21,
    "high": 2.222,
    "low": 2.207
  }
]
```

## 数据来源

### AkShare 函数

Python 服务使用 `ak.fund_etf_hist_sina()` 函数获取数据：

```python
df = ak.fund_etf_hist_sina(symbol="sh513500")
```

### 数据字段

- `date`: 日期
- `open`: 开盘价
- `high`: 最高价
- `low`: 最低价
- `close`: 收盘价
- `volume`: 成交量
- `amount`: 成交额

## 溢价率计算

系统会同时获取一级市场净值和二级市场价格，计算溢价率：

```
溢价率 = (二级市场价格 / 一级市场净值 - 1) × 100%
```

**示例**：
- 一级市场净值: 2.0527
- 二级市场价格: 2.199
- 溢价率: (2.199 / 2.0527 - 1) × 100% = 7.13%

## 测试验证

使用基金 513500 进行测试：

```bash
curl -X POST http://localhost:5000/api/calculate \
  -H "Content-Type: application/json" \
  -d '{
    "code": "513500",
    "dataSource": "secondary",
    "frequency": "monthly",
    "monthDay": 1,
    "startDate": "2024-11-01",
    "endDate": "2024-12-31",
    "amount": 1000
  }'
```

**预期结果**：
- `dataSource`: "secondary"
- `source`: "secondary_market"
- 每条记录包含 `primaryNav`（一级市场净值）和 `price`（二级市场价格）
- 每条记录包含 `premiumRate`（溢价率）

## 故障排除

### 问题：Python 服务无法启动

**解决方案**:
1. 检查是否安装了依赖：
   ```bash
   pip3 install akshare uvicorn fastapi pydantic
   ```
2. 检查端口 9001 是否被占用：
   ```bash
   ss -tuln | grep 9001
   ```

### 问题：Node.js 无法连接 Python 服务

**解决方案**:
1. 检查 Python 服务是否运行：
   ```bash
   curl http://localhost:9001/health
   ```
2. 检查防火墙设置
3. 查看 Python 服务日志：
   ```bash
   tail -n 50 /app/work/logs/bypass/etf_service.log
   ```

### 问题：获取不到 ETF 数据

**可能原因**：
1. 基金代码错误
2. 时间范围无数据
3. 新浪财经接口限制

**解决方案**：
1. 验证基金代码是否正确（6位数字）
2. 检查时间范围是否合理
3. 查看 Python 服务日志获取详细错误信息

## 日志位置

- **Python 服务日志**: `/app/work/logs/bypass/etf_service.log`
- **Node.js 应用日志**: `/app/work/logs/bypass/app.log`

## 技术栈

- **Python**: 3.12+
- **FastAPI**: Web 框架
- **AkShare**: 财经数据接口库
- **Uvicorn**: ASGI 服务器

## 注意事项

1. **端口冲突**: 确保 Python 服务运行在 9001 端口，不要使用 9000 端口（系统服务占用）
2. **数据延迟**: 新浪财经数据可能有 1-2 分钟延迟
3. **频率限制**: 避免过频繁调用，以免被新浪财经限制
4. **适用范围**: AkShare 主要适用于在沪深交易所上市的 ETF 基金

## 与 Tushare 对比

| 特性 | AkShare | Tushare |
|------|---------|---------|
| 权限要求 | 无需注册 | 需要 Token 和权限 |
| 数据源 | 新浪财经 | Tushare Pro |
| 实时性 | 1-2 分钟延迟 | 可能更长 |
| 免费额度 | 无限制 | 有限制 |
| 接口稳定性 | 良好 | 优秀 |
| 支持的 ETF | 全面 | 全面 |

## 未来改进

1. 添加缓存机制，减少重复请求
2. 支持批量获取多个 ETF 数据
3. 添加更多技术指标
4. 实现WebSocket推送实时数据
