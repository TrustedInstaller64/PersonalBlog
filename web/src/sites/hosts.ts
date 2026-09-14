/**
 * 各站点的规范主机名。开发和线上分开写，是为了让本地也能走真实的
 * hostname 判定路径——浏览器把 *.localhost 解析到回环地址，
 * 无需改 /etc/hosts 就能访问 downloads.localhost:5173。
 */
export const SITE_HOSTS = {
  main: {
    production: "main.trustedinstaller.top",
    development: "localhost",
  },
  downloads: {
    production: "downloads.trustedinstaller.top",
    development: "downloads.localhost",
  },
} as const;
