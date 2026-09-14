/**
 * 资源文件的类型按扩展名推断，不信客户端给的 Content-Type——
 * 那是可以随便写的，而它最终会成为下载响应里的一行头。
 */
const MIME_BY_EXTENSION: Record<string, string> = {
  zip: "application/zip",
  "7z": "application/x-7z-compressed",
  rar: "application/vnd.rar",
  tar: "application/x-tar",
  gz: "application/gzip",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  sh: "text/x-shellscript",
  json: "application/json",
  dmg: "application/x-apple-diskimage",
  exe: "application/vnd.microsoft.portable-executable",
  apk: "application/vnd.android.package-archive",
};

const FALLBACK_MIME = "application/octet-stream";
const FALLBACK_EXTENSION = "bin";

/** 只取一小段合法字符，避免把路径分隔符之类的带进磁盘文件名 */
export function extensionOf(fileName: string): string {
  const match = /\.([a-z0-9]{1,10})$/i.exec(fileName.trim());
  return match?.[1]?.toLowerCase() ?? FALLBACK_EXTENSION;
}

export function mimeForExtension(extension: string): string {
  return MIME_BY_EXTENSION[extension] ?? FALLBACK_MIME;
}
