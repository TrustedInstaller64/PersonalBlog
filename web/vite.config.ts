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
    sourcemap: true,
  },
}));
