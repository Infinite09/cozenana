import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.infinite09.qingsuan',
  appName: '轻算',
  webDir: 'out',
  android: {
    // 只加载本地打包进 APK 的静态资源
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
