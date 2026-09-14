import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/**
 * scrypt 而不是 bcrypt：它是 Node 内置的，不需要原生依赖。
 *
 * maxmem 必须显式给足。默认上限是 32 MB，而 N=32768、r=8 这一组参数
 * 单次就需要约 32 MB，不给就会直接抛错——这是最容易踩的一个坑。
 */
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const ALGORITHM = "scrypt";

/** 存储格式：scrypt$N$r$p$salt$hash，参数随密码一起存，将来调参不影响老密码 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await derive(password, salt, KEY_LENGTH, PARAMS);
  return [
    ALGORITHM,
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  const [algorithm, rawN, rawR, rawP, saltText, hashText] = parts;
  if (parts.length !== 6 || algorithm !== ALGORITHM) {
    return false;
  }

  const salt = Buffer.from(saltText ?? "", "base64");
  const expected = Buffer.from(hashText ?? "", "base64");
  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  if (salt.length === 0 || expected.length === 0 || !Number.isFinite(N)) {
    return false;
  }

  const derived = await derive(password, salt, expected.length, {
    N,
    r,
    p,
    maxmem: PARAMS.maxmem,
  });

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function derive(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error !== null) {
        reject(error);
      } else {
        resolve(derivedKey);
      }
    });
  });
}
