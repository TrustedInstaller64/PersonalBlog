import type { SessionInfo } from "@trustedinstaller/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchSession, signIn as requestSignIn, signOut as requestSignOut } from "../data/sessionApi.ts";

interface SessionState {
  session: SessionInfo | null;
  /** 首次确认登录态期间为 true，此时既不能当已登录也不能当未登录 */
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchSession(controller.signal)
      .then((info) => {
        if (!controller.signal.aborted) {
          setSession(info);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    setSession(await requestSignIn(username, password));
  }, []);

  const signOut = useCallback(async () => {
    await requestSignOut();
    setSession(null);
  }, []);

  const value = useMemo<SessionState>(
    () => ({ session, loading, signIn, signOut }),
    [session, loading, signIn, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (value === null) {
    throw new Error("useSession 只能在 SessionProvider 内部使用");
  }
  return value;
}
