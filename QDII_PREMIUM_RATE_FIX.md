# QDII 净值时间错位修复说明

## 问题背景

QDII 基金投资海外市场，由于时差和交易规则，净值更新采用 T+1 制度：

- **一级市场净值（NAV）**: 2026-2-2 公布的净值实际上是 2026-1-30（上一个交易日）的净值
- **二级市场价格**: 实时交易，2026-2-2 的价格就是当天的交易价格

### 原始错误逻辑

原始算法错误地将同日的净值和价格进行对比：

```typescript
// 错误：用 2026-2-2 的净值与 2026-2-2 的价格计算溢价率
primaryData.forEach(primaryItem => {
  const date = primaryItem.date; // 2026-2-2
  const secondaryItem = secondaryMap.get(date); // 2026-2-2 的价格
  
  if (secondaryItem) {
    const premiumRate = ((secondaryItem.price / primaryItem.nav) - 1) * 100;
    // ❌ 错误：primaryItem.nav 实际上是 2026-1-30 的净值
  }
});
```

### 修正后的逻辑

修正后使用上一个交易日的净值计算溢价率：

```typescript
// 正确：用上一个交易日的净值与当日的价格计算溢价率
secondaryData.forEach(secondaryItem => {
  const date = secondaryItem.date; // 2026-2-2
  
  // 查找上一个交易日的净值
  const previousNav = findPreviousTradingDayNav(primaryData, date);
  
  if (previousNav !== null) {
    const premiumRate = ((secondaryItem.price / previousNav) - 1) * 100;
    // ✅ 正确：previousNav 是 2026-1-30 的净值
  }
});
```

## 修复内容

### 1. 修改 `mergePrimaryAndSecondaryData` 函数

**文件**: `src/lib/fund-api.ts`

**主要改动**:
1. 新增 `findPreviousTradingDayNav` 函数，用于查找上一个交易日的净值
2. 改变遍历逻辑：从遍历一级市场数据改为遍历二级市场数据
3. 使用上一个交易日的净值计算溢价率
4. 添加警告信息，当找不到上一个交易日净值时跳过该日数据

### 2. 扩大一级市场净值数据获取范围

**文件**: `src/app/api/calculate/route.ts`

**主要改动**:
1. 新增 `getDaysBeforeDate` 辅助函数
2. 获取一级市场净值时，将时间范围向前扩展 30 天
3. 确保每个二级市场交易日都能找到对应的上一个交易日净值

```typescript
// 扩大时间范围（向前扩展 30 天）
const primaryStartDate = getDaysBeforeDate(startDate, 30);
const primaryData = await getFundNavDataFromEastMoney(code, primaryStartDate, endDate);
```

## 测试验证

### 测试基金：513500

#### 测试 1: 2024年11月1日

**数据**:
- 上一个交易日: 2024-10-31
- 上一个交易日净值: 1.919
- 2024-11-01 价格: 1.971
- **溢价率: 2.71%**

**计算验证**:
```
溢价率 = (1.971 / 1.919 - 1) × 100 = 2.71% ✅
```

#### 测试 2: 2024年12月2日

**数据**:
- 上一个交易日: 2024-11-29
- 上一个交易日净值: 2.0481
- 2024-12-02 价格: 2.199
- **溢价率: 7.37%**

**计算验证**:
```
溢价率 = (2.199 / 2.0481 - 1) × 100 = 7.37% ✅
```

### API 测试结果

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

**返回结果**:
```json
{
  "data": {
    "details": [
      {
        "date": "2024-11-01",
        "nav": 1.971,
        "primaryNav": 1.919,
        "price": 1.971,
        "premiumRate": 2.709744658676394
      },
      {
        "date": "2024-12-02",
        "nav": 2.199,
        "primaryNav": 2.0481,
        "price": 2.199,
        "premiumRate": 7.367804306430359
      }
    ]
  }
}
```

## 关键改进

### 1. 时间错位修复
- ✅ 使用上一个交易日的净值计算溢价率
- ✅ 符合 QDII T+1 净值更新规则

### 2. 数据完整性
- ✅ 扩大一级市场净值数据获取范围（向前 30 天）
- ✅ 确保每个交易日都能找到对应的上一个交易日净值

### 3. 错误处理
- ✅ 添加警告日志，提示无法找到上一个交易日净值的情况
- ✅ 跳过无净值数据的日期，避免错误计算

## 技术细节

### findPreviousTradingDayNav 函数

```typescript
function findPreviousTradingDayNav(
  primaryData: EastMoneyNavData[],
  targetDate: string
): number | null {
  const targetTimestamp = new Date(targetDate).getTime();
  let previousNav: number | null = null;
  let previousTimestamp: number = -1;

  for (const item of primaryData) {
    const itemTimestamp = new Date(item.date).getTime();

    // 找到早于目标日期的最接近的净值数据
    if (itemTimestamp < targetTimestamp && itemTimestamp > previousTimestamp) {
      previousTimestamp = itemTimestamp;
      previousNav = item.nav;
    }
  }

  return previousNav;
}
```

**工作原理**:
1. 遍历一级市场净值数据
2. 找到早于目标日期的最接近的净值
3. 返回该净值数据

### 注意事项

1. **节假日处理**: 由于国内和海外市场的节假日不同，上一个交易日可能不是简单的"前一天"
2. **数据范围**: 确保一级市场净值数据的时间范围足够大，向前扩展 30 天通常足够
3. **周末效应**: 净值在周末不更新，需要找到最后一个工作日的净值

## 总结

通过这次修复，系统现在能够正确计算 QDII 基金的溢价率：

- ✅ 使用上一个交易日的净值（而不是同日净值）
- ✅ 符合 T+1 净值更新规则
- ✅ 提供准确的溢价率数据

感谢用户指出这个重要的时间错位问题！
