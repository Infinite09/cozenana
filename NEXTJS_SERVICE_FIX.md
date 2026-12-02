# Next.js 服务启动问题修复

## 问题描述
Next.js 服务启动失败，返回 500 错误，提示：
```
Error: ENOENT: no such file or directory, open '/workspace/projects/.next/dev/fallback-build-manifest.json'
```

同时，使用 Turbopack 构建时出现错误：
```
Error: Next.js inferred your workspace root, but it may not be correct.
We couldn't find the Next.js package (next/package.json) from the project directory: /workspace/projects/src/app
```

## 根本原因
1. **Babel 配置冲突**：`.babelrc` 文件引用了 `next/babel` 模块，在某些情况下无法找到，导致编译失败
2. **缓存损坏**：`.next` 目录和 `node_modules/.cache` 目录中存在损坏的缓存文件
3. **Turbopack 工作目录检测问题**：Next.js 16 的 Turbopack 检测到的工作目录不正确，无法正确解析 `next/package.json`

## 解决方案

### 最终方案（成功）
1. **禁用 .babelrc 文件**：
   ```bash
   mv .babelrc .babelrc.bak
   ```
   原因：Next.js 16 默认使用 SWC 编译器，不需要 Babel 配置。.babelrc 文件会导致 SWC 被禁用并使用 Babel，而 Babel 配置在某些情况下会找不到 `next/babel` 模块。

2. **清理缓存和依赖**：
   ```bash
   rm -rf .next
   rm -rf tsconfig.tsbuildinfo
   rm -rf node_modules
   ```

3. **重新安装依赖**：
   ```bash
   pnpm install
   ```

4. **启动开发服务器**：
   ```bash
   coze dev
   ```
   注意：`scripts/dev.sh` 使用 `npx next dev --webpack --port 5000`，强制使用 webpack 而不是 Turbopack。

### 为什么 Turbopack 构建失败？
- Turbopack 检测到工作目录为 `/workspace` 而不是 `/workspace/projects`
- 错误信息显示：`./projects/src/app`，说明 Turbopack 认为 next 包在 `/workspace/projects` 外部
- 这是一个 Turbopack 的工作目录检测 bug，可能与环境变量 `COZE_WORKSPACE_PATH` 有关

### 为什么禁用 .babelrc 解决了问题？
- `.babelrc` 文件会禁用 SWC 并强制使用 Babel
- Babel 配置中的 `next/babel` preset 在某些情况下无法找到
- 禁用 `.babelrc` 后，Next.js 使用默认的 SWC 编译器，不需要任何额外配置

## 验证结果
- ✅ Next.js 服务成功启动在 5000 端口（使用 webpack）
- ✅ Python ETF 数据服务正常运行在 9001 端口
- ✅ 首页返回 200 OK
- ✅ API 调用成功，返回正确的 JSON 数据
- ✅ 分拆功能正常工作

## 测试验证
使用 513100（国泰纳斯达克100ETF）测试分拆功能：
- 分拆日期：2022-01-13
- 分拆比例：1:5（1 份额变成 5 份额）
- 计算结果验证通过，分拆后的收益计算正确

**示例计算**（2021-12-01 投资 1000 元）：
- 购买份额：192.94（净值 5.183）
- 分拆后份额：192.94 × 5 = 964.7
- 期末价值：964.7 × 0.904 = 872.08
- 收益：872.08 - 1000 = -127.92（计算正确）✓

## 预防措施
1. **保持简洁配置**：不要使用 `.babelrc` 文件，除非确实需要 Babel 插件
2. **定期清理缓存**：在遇到构建或启动问题时，优先尝试清理 `.next` 目录
3. **使用 webpack 而非 Turbopack**：在开发环境中，`scripts/dev.sh` 使用 `--webpack` 标志避免 Turbopack 的工作目录检测问题
4. **使用 `coze dev`**：而不是直接运行 `npx next dev`，以确保正确的环境配置

## 关键文件
- `scripts/dev.sh`：使用 `npx next dev --webpack --port 5000`
- `next.config.ts`：保持简洁配置，不需要 Turbopack 相关配置
- `.babelrc.bak`：已禁用的 Babel 配置文件（备份）

## 已知问题
- Turbopack 在当前环境中无法正确工作（工作目录检测错误）
- `pnpm run build`（生产构建）使用 Turbopack，可能会失败
- 解决方案：生产构建需要修复 Turbopack 配置或使用环境变量跳过 Turbopack

---

## 第二次问题：Missing Required Error Components（2026-02-04）

### 错误现象
- 浏览器显示："missing required error components, refreshing..."
- 服务返回 500 Internal Server Error
- 日志显示两个主要错误：
  1. `Cannot find module 'next/dist/compiled/next-server/app-page.runtime.dev.js'`
  2. `Module not found: Error: Can't resolve 'next/dist/pages/_app'`

### 根本原因
1. **npx 缓存损坏**：全局 npx 缓存 `/root/.npm/_npx` 中的 Next.js 模块与本地 node_modules 中的版本不一致
2. **编译输出不完整**：`.next` 目录中缺少必要的运行时文件
3. **模块解析错误**：Next.js 试图加载 Pages Router 的 `_app` 模块，但项目使用的是 App Router

### 解决方案
1. **清理所有缓存**：
   ```bash
   pkill -f "next dev"
   rm -rf .next node_modules tsconfig.tsbuildinfo
   rm -rf /root/.npm/_npx
   ```

2. **重新安装依赖**：
   ```bash
   pnpm install
   ```

3. **启动开发服务器**：
   ```bash
   coze dev
   ```

### 验证结果
- ✅ Next.js 服务返回 200 OK
- ✅ API 调用正常
- ✅ 所有功能正常工作

### 关键步骤
**清理 npx 缓存是关键**：`rm -rf /root/.npm/_npx`

这个缓存包含了全局安装的 npx 模块，当它损坏时会导致 Next.js 编译器无法正确解析模块。
