# 在线定投计算器

这是一个基于 [Next.js 16](https://nextjs.org) + [shadcn/ui](https://ui.shadcn.com) 的在线定投计算器，支持基于天天基金真实数据计算基金定投收益。

## 功能特性

- ✅ 支持每日、每周、每月定投
- ✅ 一级市场净值数据（天天基金）
- ✅ 二级市场交易价格数据（ETF）
- ✅ 溢价率计算与显示
- ✅ 环比分析功能
- ✅ 收益率趋势图表
- ✅ 基金份额分拆处理
- ✅ QDII 溢价率 T+1 修正

## 手机版：纯前端静态部署（本副本）

本副本已改造为**纯前端版本**：净值、ETF 行情都在浏览器里直接请求东方财富接口，不再需要 Node 服务端、`/api` 路由或 Python 数据服务。

```bash
# 本地浏览器使用
pnpm dev

# 生成纯静态文件（输出到 out/）
pnpm build:static
```

把 `out/` 目录上传到任意静态托管（Cloudflare Pages、Vercel、Netlify、GitHub Pages、对象存储等）即可获得一个固定网址。手机浏览器打开该网址后，用浏览器菜单里的「添加到主屏幕」就能像 App 一样使用。

### 部署到 GitHub Pages

仓库里已准备好工作流 `.github/workflows/deploy.yml`，推送后自动构建部署：

1. 在 GitHub 新建一个仓库（建议 public，不要勾选初始化 README）。
2. 在本目录初始化并推送：
   ```bash
   git init
   git add .
   git commit -m "fund calculator mobile"
   git branch -M main
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 打开仓库 `Settings → Pages`，把 `Build and deployment` 的 Source 选为 **GitHub Actions**。
4. 等 Actions 跑完，访问 `https://<用户名>.github.io/<仓库名>/`。
5. 手机浏览器打开该地址，菜单里选择「添加到主屏幕」。

说明：
- 工作流会自动把 `/<仓库名>` 设为 `BASE_PATH`（项目站点子路径），并生成 `.nojekyll`。
- 如果仓库名是 `<用户名>.github.io`（用户站点），请把工作流里的 `BASE_PATH` 改成 `''`。
- 私有仓库使用 Pages 通常需要 GitHub 付费计划。
- 也可以在本地执行 `pnpm build:static` 后，把 `out/` 推到 `gh-pages` 分支手动部署。

注意：
- 历史记录保存在各自设备的浏览器 localStorage 中，手机和电脑不互通。
- 分红拆分页面无法跨域读取，一次性投入的拆分系数固定为 1。
- 数据依赖天天基金接口，需要手机网络能正常访问 `fund.eastmoney.com` 与 `push2his.eastmoney.com`。

## 快速开始

### 前置要求

1. **安装 Python 依赖**（ETF 二级市场数据服务）
```bash
pip3 install akshare fastapi uvicorn
```

2. **启动 Python 数据服务**（端口 9001）
```bash
python3 etf_service.py
```

该服务使用 AkShare 获取 ETF 二级市场交易数据，如果未启动，系统会自动降级到东方财富接口。

### 本地调试（不使用 coze CLI）

在本地（macOS）直接用 pnpm 运行即可，无需 coze CLI：

```bash
# 安装依赖（已安装可跳过）
pnpm install

# 启动开发服务器
pnpm dev
```

> ⚠️ **macOS 端口冲突**：系统的“隔空播放接收器（AirPlay Receiver）”会占用 5000 端口，
> 导致 `pnpm dev` 报 `EADDRINUSE: address already in use :::5000`。
> 解决办法：改用其他端口，或在“系统设置 → 通用 → 隔空投送与接力”中关闭“隔空播放接收器”。
>
> ```bash
> DEPLOY_RUN_PORT=3000 pnpm dev   # 访问 http://localhost:3000
> ```

开发服务器支持热更新，修改代码后页面会自动刷新。`pnpm dev` 会同时尝试启动 Python ETF 数据服务；
未安装 Python 依赖时不影响启动，二级市场数据会自动降级到东方财富接口。

### 启动开发服务器（coze CLI）

```bash
coze dev
```

启动后，在浏览器中打开 [http://localhost:5000](http://localhost:5000) 查看应用。

开发服务器支持热更新，修改代码后页面会自动刷新。

### 构建生产版本

```bash
coze build
```

### 启动生产服务器

```bash
coze start
```

## 项目结构

```
src/
├── app/                      # Next.js App Router 目录
│   ├── layout.tsx           # 根布局组件
│   ├── page.tsx             # 首页
│   ├── globals.css          # 全局样式（包含 shadcn 主题变量）
│   └── [route]/             # 其他路由页面
├── components/              # React 组件目录
│   └── ui/                  # shadcn/ui 基础组件（优先使用）
│       ├── button.tsx
│       ├── card.tsx
│       └── ...
├── lib/                     # 工具函数库
│   └── utils.ts            # cn() 等工具函数
└── hooks/                   # 自定义 React Hooks（可选）
```

## 核心开发规范

### 1. 组件开发

**优先使用 shadcn/ui 基础组件**

本项目已预装完整的 shadcn/ui 组件库，位于 `src/components/ui/` 目录。开发时应优先使用这些组件作为基础：

```tsx
// ✅ 推荐：使用 shadcn 基础组件
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function MyComponent() {
  return (
    <Card>
      <CardHeader>标题</CardHeader>
      <CardContent>
        <Input placeholder="输入内容" />
        <Button>提交</Button>
      </CardContent>
    </Card>
  );
}
```

**可用的 shadcn 组件清单**

- 表单：`button`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `slider`
- 布局：`card`, `separator`, `tabs`, `accordion`, `collapsible`, `scroll-area`
- 反馈：`alert`, `alert-dialog`, `dialog`, `toast`, `sonner`, `progress`
- 导航：`dropdown-menu`, `menubar`, `navigation-menu`, `context-menu`
- 数据展示：`table`, `avatar`, `badge`, `hover-card`, `tooltip`, `popover`
- 其他：`calendar`, `command`, `carousel`, `resizable`, `sidebar`

详见 `src/components/ui/` 目录下的具体组件实现。

### 2. 路由开发

Next.js 使用文件系统路由，在 `src/app/` 目录下创建文件夹即可添加路由：

```bash
# 创建新路由 /about
src/app/about/page.tsx

# 创建动态路由 /posts/[id]
src/app/posts/[id]/page.tsx

# 创建路由组（不影响 URL）
src/app/(marketing)/about/page.tsx

# 创建 API 路由
src/app/api/users/route.ts
```

**页面组件示例**

```tsx
// src/app/about/page.tsx
import { Button } from '@/components/ui/button';

export const metadata = {
  title: '关于我们',
  description: '关于页面描述',
};

export default function AboutPage() {
  return (
    <div>
      <h1>关于我们</h1>
      <Button>了解更多</Button>
    </div>
  );
}
```

**动态路由示例**

```tsx
// src/app/posts/[id]/page.tsx
export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <div>文章 ID: {id}</div>;
}
```

**API 路由示例**

```tsx
// src/app/api/users/route.ts
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ users: [] });
}

export async function POST(request: Request) {
  const body = await request.json();
  return NextResponse.json({ success: true });
}
```

### 3. 依赖管理

**必须使用 pnpm 管理依赖**

```bash
# ✅ 安装依赖
pnpm install

# ✅ 添加新依赖
pnpm add package-name

# ✅ 添加开发依赖
pnpm add -D package-name

# ❌ 禁止使用 npm 或 yarn
# npm install  # 错误！
# yarn add     # 错误！
```

项目已配置 `preinstall` 脚本，使用其他包管理器会报错。

### 4. 样式开发

**使用 Tailwind CSS v4**

本项目使用 Tailwind CSS v4 进行样式开发，并已配置 shadcn 主题变量。

```tsx
// 使用 Tailwind 类名
<div className="flex items-center gap-4 p-4 rounded-lg bg-background">
  <Button className="bg-primary text-primary-foreground">
    主要按钮
  </Button>
</div>

// 使用 cn() 工具函数合并类名
import { cn } from '@/lib/utils';

<div className={cn(
  "base-class",
  condition && "conditional-class",
  className
)}>
  内容
</div>
```

**主题变量**

主题变量定义在 `src/app/globals.css` 中，支持亮色/暗色模式：

- `--background`, `--foreground`
- `--primary`, `--primary-foreground`
- `--secondary`, `--secondary-foreground`
- `--muted`, `--muted-foreground`
- `--accent`, `--accent-foreground`
- `--destructive`, `--destructive-foreground`
- `--border`, `--input`, `--ring`

### 5. 表单开发

推荐使用 `react-hook-form` + `zod` 进行表单开发：

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const formSchema = z.object({
  username: z.string().min(2, '用户名至少 2 个字符'),
  email: z.string().email('请输入有效的邮箱'),
});

export default function MyForm() {
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { username: '', email: '' },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    console.log(data);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Input {...form.register('username')} />
      <Input {...form.register('email')} />
      <Button type="submit">提交</Button>
    </form>
  );
}
```

### 6. 数据获取

**服务端组件（推荐）**

```tsx
// src/app/posts/page.tsx
async function getPosts() {
  const res = await fetch('https://api.example.com/posts', {
    cache: 'no-store', // 或 'force-cache'
  });
  return res.json();
}

export default async function PostsPage() {
  const posts = await getPosts();

  return (
    <div>
      {posts.map(post => (
        <div key={post.id}>{post.title}</div>
      ))}
    </div>
  );
}
```

**客户端组件**

```tsx
'use client';

import { useEffect, useState } from 'react';

export default function ClientComponent() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(setData);
  }, []);

  return <div>{JSON.stringify(data)}</div>;
}
```

## 常见开发场景

### 添加新页面

1. 在 `src/app/` 下创建文件夹和 `page.tsx`
2. 使用 shadcn 组件构建 UI
3. 根据需要添加 `layout.tsx` 和 `loading.tsx`

### 创建业务组件

1. 在 `src/components/` 下创建组件文件（非 UI 组件）
2. 优先组合使用 `src/components/ui/` 中的基础组件
3. 使用 TypeScript 定义 Props 类型

### 添加全局状态

推荐使用 React Context 或 Zustand：

```tsx
// src/lib/store.ts
import { create } from 'zustand';

interface Store {
  count: number;
  increment: () => void;
}

export const useStore = create<Store>((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

### 集成数据库

推荐使用 Prisma 或 Drizzle ORM，在 `src/lib/db.ts` 中配置。

## 技术栈

- **框架**: Next.js 16.1.1 (App Router)
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **样式**: Tailwind CSS v4
- **表单**: React Hook Form + Zod
- **图标**: Lucide React
- **字体**: Geist Sans & Geist Mono
- **包管理器**: pnpm 9+
- **TypeScript**: 5.x

## 参考文档

- [Next.js 官方文档](https://nextjs.org/docs)
- [shadcn/ui 组件文档](https://ui.shadcn.com)
- [Tailwind CSS 文档](https://tailwindcss.com/docs)
- [React Hook Form](https://react-hook-form.com)

## ETF 二级市场数据服务

本应用集成了 ETF 二级市场交易数据，用于计算溢价率。

### 数据源

使用 **AkShare**（开源财经数据接口库）通过新浪财经接口获取 ETF 二级市场数据。

### 启动服务

```bash
# 启动 Python 服务（端口 9001）
nohup python3 etf_service.py > /app/work/logs/bypass/etf_service.log 2>&1 &

# 检查服务状态
curl http://localhost:9001/health
```

### API 文档

- **服务地址**: http://localhost:9001
- **API 文档**: http://localhost:9001/docs

### 使用说明

1. 在"定投计算"页面选择数据源为"二级市场"
2. 输入 ETF 基金代码（6位数字）
3. 系统会自动获取二级市场交易价格
4. **计算溢价率**：使用上一个交易日的净值与当日价格计算

### QDII 溢价率计算说明

**重要**：QDII 基金净值的更新采用 T+1 制度，溢价率计算使用上一个交易日的净值：

```
溢价率 = (当日二级市场价格 / 上一个交易日净值 - 1) × 100%
```

**示例**：
- 2024-12-02 的二级市场价格: 2.199
- 2024-11-29（上一个交易日）的净值: 2.0481
- 溢价率: (2.199 / 2.0481 - 1) × 100% = 7.37%

详细说明请参考 [QDII_PREMIUM_RATE_FIX.md](./QDII_PREMIUM_RATE_FIX.md)

### 测试示例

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

详细说明请参考 [AKSHARE_INTEGRATION.md](./AKSHARE_INTEGRATION.md)
