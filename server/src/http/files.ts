/**
 * 拼 Content-Disposition。同时给出 ASCII 兜底名和 RFC 5987 的 UTF-8 名，
 * 中文文件名才不会在旧客户端上变成乱码。
 *
 * 注意 encodeURIComponent 不编码 ! ' ( ) * 这几个字符，而单引号在
 * RFC 5987 里是定界符，必须自己补上——中文文件名的 bug 基本都出在这里。
 */
export function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*!]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
