// 在首屏绘制前落定主题，否则深色下会先闪一帧白底。
//
// 独立成文件而不是内联在 index.html 里，是为了让 CSP 的 script-src 能用严格的
// 'self'：内联脚本要么放行 'unsafe-inline'（等于把 CSP 对 XSS 的兜底废掉），
// 要么得为它维护一个哈希——而 Vite 会改写内联脚本，哈希会随构建产物变化，
// 是个改了 index.html 却忘了同步的静默陷阱。
//
// 它放在 public/ 下，构建时原样发布，因此没有指纹。Caddyfile 给它设了较短的
// 缓存时间，避免改了这里用户迟迟拿不到新版本。
(function () {
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.dataset.theme = saved;
    }
  } catch (error) {
    /* 隐私模式下 localStorage 不可用，跟随系统即可 */
  }
})();
