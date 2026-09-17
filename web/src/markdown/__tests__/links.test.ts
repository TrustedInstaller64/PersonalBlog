import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import ReactMarkdown from "react-markdown";
import { renderToStaticMarkup } from "react-dom/server";
import { prepareSource, rehypePlugins, remarkPlugins } from "../pipeline.ts";

/**
 * 链接与图片的协议白名单。
 *
 * 这是整条渲染链上唯一没被渗透测试覆盖到的面——对方进不去后台，没法发一篇
 * 带恶意链接的文章来试。
 *
 * 渲染的是 ReactMarkdown 而不是 MarkdownView 组件：后者 import 了 katex 的 CSS，
 * 而 Node 的类型擦除既处理不了 CSS 也处理不了 JSX。两者的插件数组是同一份，
 * 而 URL 处理发生在 react-markdown 内部（`urlTransform`），与插件无关，
 * 所以覆盖得到。
 *
 * 一个必须写下来的约束：**MarkdownView 不要给 ReactMarkdown 传 urlTransform**。
 * 留空时走库的默认白名单，危险协议会被剥成空串；一旦自己覆盖，这层保护就没了，
 * 而下面的断言也拦不住——它测的正是"默认行为"。
 */
function render(source: string): string {
  return renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins, rehypePlugins }, prepareSource(source)),
  );
}

/**
 * 只检查 href/src 的值。
 *
 * 不能在整段 HTML 里搜 "javascript:"——`title` 是纯文本属性，里面出现这个串
 * 是无害的（`<a href="…" title="javascript:…">` 什么都不会执行），
 * 那样写会得到一个假警报，然后有人会去"修"一个并不存在的问题。
 */
function assertNoDangerousUrl(html: string, label: string): void {
  for (const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
    const url = match[1] ?? "";
    assert.ok(
      !/^\s*(?:javascript|data|vbscript):/i.test(url),
      `${label}：出现了可执行的地址「${url}」—— ${html}`,
    );
  }
}

test("javascript: 协议的链接被剥掉地址", () => {
  const html = render("[点我](javascript:alert(1))");
  assertNoDangerousUrl(html, "链接");
});

test("javascript: 协议的图片被剥掉地址", () => {
  const html = render("![图](javascript:alert(1))");
  assertNoDangerousUrl(html, "图片");
});

test("data: 协议的链接被剥掉", () => {
  const html = render("[点我](data:text/html,<b>x</b>)");
  assertNoDangerousUrl(html, "data: 链接");
});

test("大小写混写的协议同样被剥掉", () => {
  const html = render("[点我](JaVaScRiPt:alert(1))");
  assertNoDangerousUrl(html, "混写协议");
});

test("正常协议与站内相对路径不受影响", () => {
  const html = render("[站内](/articles) [外链](https://example.com/) [邮件](mailto:a@b.c)");
  assert.ok(html.includes('href="/articles"'), html);
  assert.ok(html.includes('href="https://example.com/"'), html);
  assert.ok(html.includes('href="mailto:a@b.c"'), html);
});

test("链接标题里的内容不会跑进 href", () => {
  const html = render('[点我](https://example.com/ "javascript:alert(1)")');
  assertNoDangerousUrl(html, "带标题的链接");
  // 标题本身按纯文本处理，出现这个串是无害的，留着是为了说明上面那条断言为什么这么写
  assert.ok(html.includes("https://example.com/"), html);
});
