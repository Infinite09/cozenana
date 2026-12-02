# 基金份额分拆处理说明

## 问题背景

基金份额分拆是基金公司为了降低投资者门槛、提高流动性而采取的措施。分拆会显著影响收益计算的准确性。

### 示例：513500 基金

在 2022-03-29 日，513500 基金进行了份额分拆：
- **分拆比例**：1:2.0000（每 1 份额分拆成 2 份额）
- **分拆前净值**：2.7362 元
- **分拆后净值**：约 1.3681 元（2.7362 / 2）

### 错误计算示例

如果不考虑分拆，收益计算会出现严重错误：

| 日期 | 投入(元) | 购买份额 | 一级市场净值 | 二级市场价格 | 期末价值(元) | 收益(元) |
|------|---------|---------|------------|------------|------------|---------|
| 2022-3-28 | 100 | 36.56 | 2.7362 | 2.735 | 86.84 | -13.16 ❌ |
| 2022-3-30 | 100 | 71.94 | 1.3924 | 1.39 | 170.86 | 70.86 ❌ |

**问题**：2022-3-28 购买的份额在 2022-3-29 分拆后变成了 73.12 份，但计算时仍按 36.56 份计算，导致收益错误。

### 正确计算示例

考虑分拆系数后：

| 日期 | 投入(元) | 购买份额 | 分拆后份额 | 一级市场净值 | 期末价值(元) | 收益(元) |
|------|---------|---------|----------|------------|------------|---------|
| 2022-3-28 | 100 | 36.56 | 73.12 | 2.7362 | 101.64 | 1.64 ✅ |
| 2022-3-30 | 100 | 71.94 | 71.94 | 1.3924 | 100.00 | 0.00 ✅ |

## 解决方案

### 1. 数据结构

#### FundSplitInfo 接口

```typescript
export interface FundSplitInfo {
  date: string;   // 分拆日期
  type: string;   // 分拆类型（如：份额分拆）
  ratio: number;  // 分拆比例（如：1:2.0000 表示 1份额变成2份额，ratio=2）
}
```

### 2. 获取分拆信息

#### getFundSplitInfo 函数

从天天基金的分红拆分页面获取分拆信息：

```typescript
export async function getFundSplitInfo(fundCode: string): Promise<FundSplitInfo[]>
```

**数据源**：https://fundf10.eastmoney.com/fhsp_基金代码.html

**返回示例**：
```typescript
[
  {
    date: "2022-03-29",
    type: "份额分拆",
    ratio: 2.0
  }
]
```

### 3. 计算累计分拆系数

#### calculateCumulativeSplitRatio 函数

计算从购买日期到结束日期的累计分拆系数：

```typescript
export function calculateCumulativeSplitRatio(
  splits: FundSplitInfo[],
  purchaseDate: string,
  endDate: string
): number
```

**计算逻辑**：
- 遍历所有分拆信息
- 如果分拆日期在购买日期之后，且在结束日期之前，则需要应用分拆系数
- 累计分拆系数 = 所有分拆比例的乘积

**示例**：
- 购买日期：2022-03-28
- 结束日期：2022-03-30
- 分拆信息：2022-03-29，比例 2.0
- 累计分拆系数：1.0 × 2.0 = 2.0

### 4. 修正收益计算

在 `calculateInvestment` 函数中应用分拆系数：

```typescript
// 计算从购买日期到结束日期的累计分拆系数
const cumulativeSplitRatio = splits && splits.length > 0
  ? calculateCumulativeSplitRatio(splits, date, endDate)
  : 1.0;

// 应用分拆系数到期末价值
const adjustedShares = shares * cumulativeSplitRatio;
const endValue = adjustedShares * endNav;
const profit = endValue - amount;
```

## 代码修改

### 1. src/lib/fund-api.ts

#### 新增接口定义

```typescript
export interface FundSplitInfo {
  date: string;
  type: string;
  ratio: number;
}
```

#### 新增函数

1. **getFundSplitInfo**：获取基金分拆信息
2. **calculateCumulativeSplitRatio**：计算累计分拆系数

### 2. src/lib/investment-calculator.ts

#### 修改函数签名

```typescript
export function calculateInvestment(
  request: InvestmentCalculatorRequest,
  navData: NavDataPoint[],
  fundName?: string,
  splits?: FundSplitInfo[]  // 新增参数
): InvestmentCalculatorResult
```

#### 修改收益计算逻辑

```typescript
// 计算从购买日期到结束日期的累计分拆系数
const cumulativeSplitRatio = splits && splits.length > 0
  ? calculateCumulativeSplitRatio(splits, date, endDate)
  : 1.0;

// 应用分拆系数到期末价值
const adjustedShares = shares * cumulativeSplitRatio;
const endValue = adjustedShares * endNav;
const profit = endValue - amount;
```

### 3. src/app/api/calculate/route.ts

#### 导入新函数

```typescript
import { getFundSplitInfo } from '@/lib/fund-api';
```

#### 获取分拆信息

```typescript
// 获取基金分拆信息
const splits = await getFundSplitInfo(code);
console.log(`获取到 ${splits.length} 条分拆信息`);

// 计算定投收益
const result: InvestmentCalculatorResult = calculateInvestment(body, navData, fundName, splits);
```

## 验证示例

### 513500 基金分拆验证

**测试场景**：2022-03-28 至 2022-03-30，每日定投 100 元

**分拆信息**：
- 分拆日期：2022-03-29
- 分拆比例：1:2.0000

**预期结果**：
- 2022-03-28 购买：36.56 份，分拆后 73.12 份
- 2022-03-30 购买：71.94 份（无需分拆）
- 期末价值计算正确，收益计算准确

## 注意事项

### 1. 分拆日期判断

分拆日期判断的规则：
- 如果购买日期 < 分拆日期 ≤ 结束日期，则需要应用分拆系数
- 如果分拆日期在购买日期之前或结束日期之后，则不需要应用

### 2. 多次分拆

如果基金在投资期间进行了多次分拆，需要计算累计分拆系数：

```
累计分拆系数 = 分拆比例1 × 分拆比例2 × ... × 分拆比例N
```

### 3. 份额合并

除了分拆，基金还可能进行份额合并（反向分拆），此时分拆比例小于 1（如 0.5 表示 2 份额合并成 1 份额）。

### 4. 净值调整

分拆后，净值会相应调整，但总价值保持不变：
- 分拆前：净值 2.7362 元，份额 1 份
- 分拆后：净值 1.3681 元，份额 2 份
- 总价值：2.7362 × 1 = 1.3681 × 2 = 2.7362 元

## 未来改进

1. **缓存分拆信息**：避免每次都请求天天基金接口
2. **支持批量查询**：一次查询多个基金的分拆信息
3. **添加分拆提示**：在结果中显示分拆信息，让用户了解分拆影响
4. **支持份额合并**：完善对份额合并情况的处理
5. **实时分拆通知**：当基金发生分拆时，自动通知用户

## 总结

通过引入基金份额分拆处理机制，系统能够正确计算在发生分拆的基金上的定投收益，确保结果的准确性和可靠性。

关键改进：
- ✅ 自动获取基金分拆信息
- ✅ 计算累计分拆系数
- ✅ 修正期末价值计算
- ✅ 提高收益计算准确性
