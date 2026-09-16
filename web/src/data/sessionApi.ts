import type { SessionInfo } from "@trustedinstaller/shared";
import { getJson, sendJson, setCsrfToken } from "./http.ts";

/**
 * 登录态存在 HttpOnly Cookie 里，前端只能问服务端"我是谁"。
 * 顺带把 CSRF 令牌取回来——刷新页面后它必须重新拿一次。
 */
export async function fetchSession(signal?: AbortSignal): Promise<SessionInfo | null> {
  const session = await getJson<SessionInfo | null>("/api/session", signal);
  setCsrfToken(session?.csrfToken ?? null);
  return session;
}

export async function signIn(username: string, password: string): Promise<SessionInfo> {
  const session = await sendJson<SessionInfo>("POST", "/api/session", { username, password });
  setCsrfToken(session.csrfToken);
  return session;
}

export async function signOut(): Promise<void> {
  await sendJson<{ ok: boolean }>("DELETE", "/api/session");
  setCsrfToken(null);
}
