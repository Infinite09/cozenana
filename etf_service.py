#!/usr/bin/env python3
"""
ETF 二级市场数据服务
使用 AkShare 获取 ETF 二级市场数据
"""
import uvicorn
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel
from typing import List, Optional
import akshare as ak
import pandas as pd
from datetime import datetime

app = FastAPI(title="ETF 二级市场数据服务", version="1.0.0")

class SecondaryMarketDataPoint(BaseModel):
    date: str
    price: float
    volume: float
    amount: float
    open: Optional[float] = None
    high: Optional[float] = None
    low: Optional[float] = None

def get_market_prefix(fund_code: str) -> str:
    """
    获取市场前缀
    51/56开头为上交所(sh), 15/16开头为深交所(sz)
    """
    if fund_code.startswith('51') or fund_code.startswith('56'):
        return 'sh'
    elif fund_code.startswith('15') or fund_code.startswith('16'):
        return 'sz'
    else:
        # 默认为上交所
        return 'sh'

@app.get("/health")
async def health_check():
    """健康检查接口"""
    return {"status": "ok", "service": "ETF二级市场数据服务"}

@app.get("/api/etf/secondary-market", response_model=List[SecondaryMarketDataPoint])
async def get_etf_secondary_market(
    fund_code: str = Query(..., description="ETF基金代码（6位数字）", min_length=6, max_length=6),
    start_date: str = Query(..., description="开始日期（YYYY-MM-DD）", regex=r"^\d{4}-\d{2}-\d{2}$"),
    end_date: str = Query(..., description="结束日期（YYYY-MM-DD）", regex=r"^\d{4}-\d{2}-\d{2}$"),
):
    """
    获取ETF二级市场交易数据
    
    使用 AkShare 的新浪财经接口获取数据
    
    参数:
        fund_code: ETF基金代码（6位数字）
        start_date: 开始日期（YYYY-MM-DD）
        end_date: 结束日期（YYYY-MM-DD）
    
    返回:
        二级市场交易数据列表，包含日期、价格、成交量、成交额等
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
            raise HTTPException(status_code=400, detail="日期格式错误，请使用 YYYY-MM-DD 格式")

        # 获取市场前缀
        market_prefix = get_market_prefix(fund_code)
        symbol = f"{market_prefix}{fund_code}"

        print(f"正在获取 ETF {fund_code} 的二级市场数据...")
        print(f"时间范围: {start_date} 到 {end_date}")
        print(f"证券代码: {symbol}")

        # 使用 AkShare 获取数据
        df = ak.fund_etf_hist_sina(symbol=symbol)

        if df.empty:
            raise HTTPException(status_code=404, detail=f"未找到基金 {fund_code} 的数据")

        # 过滤日期范围
        start_timestamp = pd.Timestamp(start_date)
        end_timestamp = pd.Timestamp(end_date)
        
        df_filtered = df[
            (df['date'] >= start_timestamp.date()) & 
            (df['date'] <= end_timestamp.date())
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
                "amount": float(row.get('amount', 0)),
                "open": float(row['open']),
                "high": float(row['high']),
                "low": float(row['low']),
            })

        print(f"成功获取 {len(result)} 条数据")
        
        return result

    except HTTPException:
        raise
    except Exception as e:
        print(f"获取数据失败: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"获取数据失败: {str(e)}")

if __name__ == "__main__":
    # 启动服务（端口 9001，避免与系统服务 9000 冲突）
    print("启动 ETF 二级市场数据服务...")
    print("服务地址: http://localhost:9001")
    print("文档地址: http://localhost:9001/docs")
    uvicorn.run(app, host="0.0.0.0", port=9001, log_level="info")
