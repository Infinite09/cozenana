# 收益计算交易日修复说明

## 问题描述

原收益计算模块使用自然日历天数来计算年化收益率，这是不准确的。真实投资的有效日期只有交易日，因为基金净值只在交易日更新。

## 修复内容

### 1. 添加交易日统计逻辑

```typescript
function countTradingDays(navData: any[], startDate: Date, endDate: Date): number {
  return navData.filter((d) => {
    const navDate = new Date(d.date);
    return navDate >= startDate && navDate <= endDate;
  }).length;
}
```

### 2. 修改年化收益率计算

**修复前（错误）：**
```typescript
function calculateAnnualizedReturn(finalAmount, amount, days) {
  // 使用自然日历天数，一年按 365 天计算
  const power = 365 / days;
  const annualized = Math.pow(finalAmount / amount, power) - 1;
  return annualized * 100;
}
```

**修复后（正确）：**
```typescript
function calculateAnnualizedReturn(finalAmount, amount, tradingDays) {
  // 使用交易日天数，一年按 245 个交易日计算
  const TRADING_DAYS_PER_YEAR = 245;
  const power = TRADING_DAYS_PER_YEAR / tradingDays;
  const annualized = Math.pow(finalAmount / amount, power) - 1;
  return annualized * 100;
}
```

### 3. 添加交易日信息到返回结果

```typescript
{
  // ... 其他字段
  investmentDays: number; // 自然日历天数
  tradingDays: number; // 交易日天数（新增）
}
```

## 计算原理

### 为什么是 245 个交易日？

一年的交易日计算：
- 总天数：365 天
- 周末天数：104 天（52 周 × 2 天）
- 法定节假日：约 16 天
- **交易日 ≈ 365 - 104 - 16 = 245 天**

### 年化收益率公式

$$年化收益率 = \left(\frac{最终金额}{投入金额}\right)^{\frac{245}{交易日天数}} - 1$$

## 修复前后对比

### 测试用例 1：一年期投资（513100，2023-01-01 至 2024-01-01）

**修复前（错误）：**
- 自然日历天数：365 天
- 年化收益率：56.16%（假设一年有 365 个交易日）

**修复后（正确）：**
- 交易日：243 天
- 自然日历天数：365 天
- 年化收益率：56.73%（基于 245 个交易日/年）

**差异原因：**
- 修复前：(15616.08 / 10000) ^ (365 / 365) - 1 = 56.16%
- 修复后：(15616.08 / 10000) ^ (245 / 243) - 1 = 56.73%
- 差异：0.57 个百分点

### 测试用例 2：短期投资（513100，2021-12-01 至 2022-03-01）

**修复前（错误）：**
- 自然日历天数：90 天
- 年化收益率：-42.60%

**修复后（正确）：**
- 交易日：59 天
- 自然日历天数：90 天
- 年化收益率：-43.36%

**差异原因：**
- 修复前：(8720.82 / 10000) ^ (365 / 90) - 1 = -42.60%
- 修复后：(8720.82 / 10000) ^ (245 / 59) - 1 = -43.36%
- 差异：0.76 个百分点

### 测试用例 3：亏损投资（513660，2023-01-01 至 2024-01-01）

**修复前（错误）：**
- 自然日历天数：365 天
- 年化收益率：-11.21%

**修复后（正确）：**
- 交易日：243 天
- 自然日历天数：365 天
- 年化收益率：-11.30%

**差异原因：**
- 修复前：(44,395.38 / 50,000) ^ (365 / 365) - 1 = -11.21%
- 修复后：(44,395.38 / 50,000) ^ (245 / 243) - 1 = -11.30%
- 差异：0.09 个百分点

## 为什么要区分交易日和自然日历天数？

1. **基金净值更新频率**：基金净值只在交易日更新，周末和节假日没有净值
2. **投资收益计算**：投资收益应该基于实际可交易的日期，而不是自然日历日期
3. **年化收益率准确性**：使用交易日计算的年化收益率更能反映真实的投资效率

## 修复后的优势

1. **更准确的年化收益率**：基于真实交易日计算，符合实际投资情况
2. **透明的信息展示**：同时显示交易日和自然日历天数，用户可以了解投资周期
3. **行业标准对齐**：与基金行业的收益率计算标准一致

## 代码变更

### 后端 API
- 文件：`src/app/api/one-time-investment/route.ts`
- 新增函数：`countTradingDays()`
- 修改函数：`calculateAnnualizedReturn()`
- 修改接口：添加 `tradingDays` 字段

### 前端组件
- 文件：`src/components/one-time-investment-result.tsx`
- 修改接口：添加 `tradingDays` 字段
- 修改展示：显示"交易日"和"自然日历天数"

## 注意事项

1. **交易日统计基于净值数据**：交易日数量是根据实际获取的净值数据统计的
2. **可能存在数据缺失**：如果净值数据不完整，交易日数量可能不准确
3. **适用于所有基金类型**：该修复适用于所有类型的基金，包括普通基金、LOF、ETF 等

## 验证方法

可以通过以下公式验证年化收益率的计算是否正确：

```python
import math

final_amount = 15616.08
amount = 10000
trading_days = 243
trading_days_per_year = 245

annualized_return = (final_amount / amount) ** (trading_days_per_year / trading_days) - 1
print(f"年化收益率: {annualized_return * 100:.2f}%")
```

输出：
```
年化收益率: 56.73%
```

## 总结

修复后，收益计算模块能够更准确地反映投资的真实收益情况：
- 年化收益率基于交易日计算，更符合实际
- 同时显示交易日和自然日历天数，信息更透明
- 与基金行业的计算标准对齐
