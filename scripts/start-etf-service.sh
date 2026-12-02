#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"

# 在生产环境中，/app/work/logs/bypass 可能不可访问
# 尝试使用备用日志目录
LOG_DIR="/app/work/logs/bypass"
if [ ! -w "/app" ] 2>/dev/null || ! mkdir -p "${LOG_DIR}" 2>/dev/null; then
    LOG_DIR="./logs"
    mkdir -p "${LOG_DIR}" 2>/dev/null || LOG_DIR=""
fi

cd "${COZE_WORKSPACE_PATH}"

echo "检查 Python ETF 数据服务..."

# 判断端口是否监听（兼容 Linux 的 ss 和 macOS 的 lsof）
is_port_listening() {
    local port="$1"
    if command -v ss >/dev/null 2>&1; then
        ss -tuln 2>/dev/null | grep -E ":${port}[[:space:]]" | grep -q LISTEN
    elif command -v lsof >/dev/null 2>&1; then
        lsof -nP -iTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1
    else
        return 1
    fi
}

# 查找已安装依赖的 Python 解释器
# 注意：Homebrew 安装的 Python 受 PEP 668 保护，pip install 会被拒绝，
# 因此优先复用已有依赖的解释器（如 /usr/bin/python3 的用户级安装）
find_python_with_deps() {
    local candidate
    for candidate in "${PYTHON_BIN:-}" .venv/bin/python python3 /usr/bin/python3 \
        python3.13 python3.12 python3.11 python3.10 python3.9; do
        [ -n "${candidate}" ] || continue
        command -v "${candidate}" >/dev/null 2>&1 || continue
        if "${candidate}" -c "import akshare, fastapi, uvicorn" >/dev/null 2>&1; then
            echo "${candidate}"
            return 0
        fi
    done
    return 1
}

# 检查服务是否已运行
if is_port_listening 9001; then
    echo "✓ Python ETF 数据服务已在运行（端口 9001）"
else
    echo "启动 Python ETF 数据服务..."
    PYTHON_BIN="$(find_python_with_deps || true)"

    if [ -z "${PYTHON_BIN}" ]; then
        # 没有现成可用环境时，在项目内创建虚拟环境（不受 PEP 668 限制）
        echo "未找到已安装依赖的 Python，创建项目虚拟环境 .venv ..."
        if python3 -m venv .venv >/dev/null 2>&1; then
            .venv/bin/python -m pip install -q --upgrade pip >/dev/null 2>&1 || true
            .venv/bin/python -m pip install -q akshare fastapi uvicorn \
                || echo "Warning: Python 依赖安装失败，ETF 二级市场数据服务不可用（将自动降级）"
            PYTHON_BIN=".venv/bin/python"
        else
            echo "Warning: 无法创建虚拟环境，ETF 二级市场数据服务不可用（将自动降级）"
        fi
    fi

    if [ -z "${PYTHON_BIN}" ]; then
        echo "✗ Python ETF 数据服务未启动"
    else
        echo "使用 Python 解释器: ${PYTHON_BIN}"
        # 启动服务
        if [ -n "${LOG_DIR}" ]; then
            "${PYTHON_BIN}" etf_service.py > "${LOG_DIR}/etf_service.log" 2>&1 &
        else
            # 如果无法创建日志目录，输出到 stderr
            "${PYTHON_BIN}" etf_service.py 2>&1 &
        fi
        echo "等待服务启动..."
        sleep 3
        if is_port_listening 9001; then
            echo "✓ Python ETF 数据服务启动成功"
        else
            if [ -n "${LOG_DIR}" ]; then
                echo "✗ Python ETF 数据服务启动失败，请检查日志: ${LOG_DIR}/etf_service.log"
            else
                echo "✗ Python ETF 数据服务启动失败"
            fi
        fi
    fi
fi
