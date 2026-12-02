# 部署错误修复

## 问题描述

部署时出现权限错误：

```
mkdir: cannot create directory '/app': Permission denied
[FaaS System] function exited unexpectedly(exit status 1) with command `bash ./scripts/start.sh`
```

## 根本原因

`scripts/start-etf-service.sh` 脚本尝试创建 `/app/work/logs/bypass` 目录，但在生产环境中，`/app` 目录可能不存在或没有写权限。

## 解决方案

### 1. 修改 `scripts/start-etf-service.sh`

添加日志目录的备用逻辑：

```bash
# 在生产环境中，/app/work/logs/bypass 可能不可访问
# 尝试使用备用日志目录
LOG_DIR="/app/work/logs/bypass"
if [ ! -w "/app" ] 2>/dev/null || ! mkdir -p "${LOG_DIR}" 2>/dev/null; then
    LOG_DIR="./logs"
    mkdir -p "${LOG_DIR}" 2>/dev/null || LOG_DIR=""
fi
```

修改日志输出逻辑：

```bash
# 启动服务
if [ -n "${LOG_DIR}" ]; then
    python3 etf_service.py > "${LOG_DIR}/etf_service.log" 2>&1 &
else
    # 如果无法创建日志目录，输出到 stderr
    python3 etf_service.py 2>&1 &
fi
```

### 2. 修改 `scripts/start.sh`

添加错误处理，即使 ETF 数据服务启动失败，Next.js 服务也会继续运行：

```bash
# 在生产环境中，Python ETF 数据服务是可选的
# 通过环境变量 ENABLE_ETF_SERVICE 控制是否启动
if [ "${ENABLE_ETF_SERVICE:-true}" = "true" ]; then
    bash scripts/start-etf-service.sh || echo "Warning: Failed to start ETF data service"
else
    echo "Python ETF 数据服务已禁用"
fi
```

## 验证

### 日志目录选择逻辑
1. 优先使用 `/app/work/logs/bypass`（开发环境）
2. 如果 `/app` 不可写，使用 `./logs`（备用）
3. 如果 `./logs` 也无法创建，将日志输出到 stderr

### 错误处理
- 如果 ETF 数据服务启动失败，输出警告信息
- Next.js 服务继续运行
- 用户可以继续使用一级市场数据功能

## 影响范围

- ✅ 开发环境：仍然使用 `/app/work/logs/bypass` 日志目录
- ✅ 生产环境：使用 `./logs` 或 stderr，避免权限错误
- ✅ 一级市场数据功能：不受影响
- ⚠️ 二级市场数据功能：在生产环境中可能不可用（取决于 Python 依赖是否可安装）

## 测试

在生产环境中，脚本应该能够：

1. 检测到 `/app` 目录不可写
2. 自动切换到备用日志目录
3. 继续启动 Next.js 服务
4. 即使 ETF 数据服务启动失败，也不会导致整个服务失败
