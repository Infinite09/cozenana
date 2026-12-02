import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const BOM = '\uFEFF';

/**
 * 导出 CSV
 *
 * - 网页端：Blob + 下载链接
 * - 原生端（Android WebView）：WebView 不支持 blob 下载，
 *   先写入缓存目录，再调起系统分享面板（可保存到文件 / 用 Excel、WPS 打开）
 */
export async function exportCsv(fileName: string, csvContent: string): Promise<void> {
  const content = BOM + csvContent;
  // Android 文件路径不允许这些字符，基金名称可能带进来
  const safeFileName = fileName.replace(/[\\/:*?"<>|]/g, '_');

  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: safeFileName,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: safeFileName,
      url: uri,
      dialogTitle: '导出 CSV',
    });
    return;
  }

  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFileName;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
