import type { NextConfig } from 'next';

const isStaticExport = process.env.STATIC_EXPORT === '1';

// GitHub Pages 项目站点部署在 /<仓库名>/ 子路径下，需要设置 basePath
const rawBasePath = process.env.BASE_PATH?.trim();
const basePath = rawBasePath
  ? `/${rawBasePath.replace(/^\/+|\/+$/g, '')}`
  : '';

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ['*.dev.coze.site'],
  ...(isStaticExport
    ? {
        // 手机版：输出纯静态文件到 out/，可直接部署到任意静态托管
        output: 'export' as const,
        images: { unoptimized: true },
        trailingSlash: true,
        ...(basePath ? { basePath, assetPrefix: basePath } : {}),
      }
    : {
        images: {
          remotePatterns: [
            {
              protocol: 'https',
              hostname: 'lf-coze-web-cdn.coze.cn',
              pathname: '/**',
            },
          ],
        },
      }),
};

export default nextConfig;
