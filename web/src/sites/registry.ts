import { DOWNLOADS_SITE } from "./downloads.tsx";
import { MAIN_SITE } from "./main.tsx";
import type { SiteDefinition } from "./types.ts";

/** 站点清单。新增站点只需在这里加一条，并给出一条路由定义。 */
export const SITES: readonly SiteDefinition[] = [MAIN_SITE, DOWNLOADS_SITE];

/**
 * 兜底站点。服务器刚装好、DNS 还没生效时人会直接用 IP 访问，
 * 未知子域也会落到这里，总比白屏强。
 */
export const FALLBACK_SITE = MAIN_SITE;

export function resolveSite(hostname: string): SiteDefinition {
  const host = normalizeHost(hostname);
  const matched = SITES.find((site) =>
    site.hosts.some((candidate) => normalizeHost(candidate) === host),
  );
  if (matched !== undefined) {
    return matched;
  }

  if (import.meta.env.DEV) {
    // 用不了 *.localhost 的场合（比如端口被占用换了域名）可以强制指定
    const forced = new URLSearchParams(window.location.search).get("site");
    const byId = SITES.find((site) => site.id === forced);
    if (byId !== undefined) {
      return byId;
    }
  }

  return FALLBACK_SITE;
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "");
}
