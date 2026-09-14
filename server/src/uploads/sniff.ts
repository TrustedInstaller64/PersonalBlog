export interface ImageKind {
  mimeType: string;
  extension: string;
}

/**
 * 按文件头判断真实类型。客户端给的 Content-Type 与扩展名都可以随便写，
 * 只看它们等于没校验。
 *
 * 有意不支持 SVG：它可以内嵌脚本，同源展示等于存储型 XSS 的入口。
 * 要矢量图请事先导出成位图。
 */
export function sniffImage(head: Uint8Array): ImageKind | null {
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47], 0)) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (startsWith(head, [0xff, 0xd8, 0xff], 0)) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }
  if (startsWith(head, [0x47, 0x49, 0x46, 0x38], 0)) {
    return { mimeType: "image/gif", extension: "gif" };
  }
  // WebP 是 RIFF 容器，第 8 个字节起才是格式标识
  if (
    startsWith(head, [0x52, 0x49, 0x46, 0x46], 0) &&
    startsWith(head, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

/** 判断图片是否带 alpha 通道之外，还用于决定文件头要读多少字节 */
export const SNIFF_BYTES = 12;

function startsWith(data: Uint8Array, signature: readonly number[], offset: number): boolean {
  if (data.length < offset + signature.length) {
    return false;
  }
  return signature.every((byte, index) => data[offset + index] === byte);
}
