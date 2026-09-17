import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 开发期 API 与上传文件都走本机后端进程，前端代码里只出现相对路径，
// 因此不需要任何 CORS 配置。
const API_ORIGIN = "http://127.0.0.1:8787";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    host: true,
    // 浏览器把 *.localhost 解析到回环地址，用它就能在本地走真实的
    // hostname 判定路径，无需改 /etc/hosts。
    allowedHosts: [".localhost", ".trustedinstaller.local"],
    proxy: {
      "/api": API_ORIGIN,
      "/uploads": API_ORIGIN,
    },
  },
  css: {
    modules: {
      // 开发期保留可读类名，生产期用短哈希控制体积
      generateScopedName:
        mode === "production" ? "[hash:base64:6]" : "[name]__[local]",
    },
  },
  build: {
    // 生产不发布 sourcemap。Caddy 把构建产物整个静态发出去，带着 map 就等于
    // 把可读源码挂在网上——而「/admin 是诱饵」这件事，源码里写得很清楚。
    sourcemap: mode !== "production",
    rollupOptions: {
      output: {
        // 文件名用纯哈希，不带模块名。默认会按模块名生成 DecoyLoginPage-*.js、
        // AdminLayout-*.js 这类文件名——光看 assets 目录就能把后台结构和诱饵
        // 全列出来，上一轮渗透正是这么拿到 API 清单的。
        entryFileNames: "assets/[hash].js",
        chunkFileNames: "assets/[hash].js",
        assetFileNames: "assets/[hash][extname]",
      },
    },
  },
}));
