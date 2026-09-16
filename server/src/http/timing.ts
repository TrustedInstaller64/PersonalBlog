/**
 * 登录失败一律等这么久再回，把「用户名存不存在」的时间差压平——
 * 否则响应快的那次就等于告诉对方这个账号不存在。
 *
 * 蜜罐接口用同一个常量：它必须和真接口耗时一致，差一点点就能被看出来。
 */
export const FAILURE_DELAY_MS = 250;

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
