import { sendJson } from "./http.ts";

/**
 * 诱饵登录。请求打到 /api/admin/session，那个接口只记录，永远不会放行。
 *
 * 失败信息由服务端给出，与真登录一字不差，所以这里不做任何特殊处理——
 * 界面上要表现得就像"密码打错了"。
 */
export async function submitDecoyCredentials(username: string, password: string): Promise<void> {
  await sendJson<unknown>("POST", "/api/admin/session", { username, password });
}
