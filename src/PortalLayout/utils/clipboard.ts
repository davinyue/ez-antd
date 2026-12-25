/**
 * 复制文本到剪贴板
 *
 * 优先使用现代 Clipboard API；在非安全上下文或不支持时降级为 textarea 复制。
 *
 * @param text 待复制的文本内容
 * @returns 是否复制成功
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 降级到传统复制方式，兼容非安全上下文或权限拒绝场景
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- 非安全上下文或不支持 Clipboard API 时的降级复制实现
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
