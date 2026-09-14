import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import { dirname } from "node:path";
import type { Readable } from "node:stream";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

export class UploadTooLargeError extends Error {
  constructor() {
    super("文件超过大小上限");
    this.name = "UploadTooLargeError";
  }
}

export interface ReceivedFile {
  byteSize: number;
  sha256: string;
}

/**
 * 把请求体流式写到临时文件，同时统计字节数与摘要。
 *
 * 全程不把文件读进内存，所以上限只受磁盘约束，几百兆的资源也没问题。
 * 字节数取自实际写入量而不是 Content-Length——后者由客户端提供，
 * 可以撒谎，而"文件大小自动提取"必须是真的。
 *
 * 先写临时文件，交给调用方决定最终名字后再改名，保证对外服务的那一侧
 * 永远看不到写了一半的文件。
 */
export async function receiveToTemp(
  source: Readable,
  tempPath: string,
  maxBytes: number,
): Promise<ReceivedFile> {
  await mkdir(dirname(tempPath), { recursive: true });

  const hash = createHash("sha256");
  let byteSize = 0;

  const meter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      byteSize += chunk.length;
      if (byteSize > maxBytes) {
        callback(new UploadTooLargeError());
        return;
      }
      hash.update(chunk);
      callback(null, chunk);
    },
  });

  try {
    await pipeline(source, meter, createWriteStream(tempPath));
  } catch (error) {
    await unlink(tempPath).catch(() => undefined);
    throw error;
  }

  return { byteSize, sha256: hash.digest("hex") };
}
