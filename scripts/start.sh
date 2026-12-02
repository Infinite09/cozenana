#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
PORT=5000
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-$PORT}"

cd "${COZE_WORKSPACE_PATH}"

# 在生产环境中，Python ETF 数据服务是可选的
# 通过环境变量 ENABLE_ETF_SERVICE 控制是否启动
if [ "${ENABLE_ETF_SERVICE:-true}" = "true" ]; then
    bash scripts/start-etf-service.sh || echo "Warning: Failed to start ETF data service"
else
    echo "Python ETF 数据服务已禁用"
fi

start_service() {
    echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for deploy..."
    npx next start --port ${DEPLOY_RUN_PORT}
}

echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for deploy..."
start_service
