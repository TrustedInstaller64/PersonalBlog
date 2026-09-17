import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PAGE_SIZE, MAX_PAGE, MAX_PAGE_SIZE, buildPage, resolvePaging } from "./paging.ts";

test("参数缺省时落到第一页与默认页长", () => {
  const paging = resolvePaging(undefined, undefined);
  assert.equal(paging.page, 1);
  assert.equal(paging.pageSize, DEFAULT_PAGE_SIZE);
  assert.equal(paging.offset, 0);
});

test("参数不是数字时回落到默认值而不是抛错", () => {
  const paging = resolvePaging("abc", "xyz");
  assert.equal(paging.page, 1);
  assert.equal(paging.pageSize, DEFAULT_PAGE_SIZE);
});

test("页码小于 1 时收敛到 1", () => {
  assert.equal(resolvePaging("0", "10").page, 1);
  assert.equal(resolvePaging("-3", "10").page, 1);
});

test("页长超过上限时被截断，防止一次拉走整张表", () => {
  assert.equal(resolvePaging("1", "9999").pageSize, MAX_PAGE_SIZE);
});

test("offset 由页码与页长推出", () => {
  assert.equal(resolvePaging("3", "20").offset, 40);
});

test("页码大到超过安全整数时回落到第一页", () => {
  // parseInt 会把这一串解析成 1e20 这样的浮点值，乘上页长就是 1e21，
  // 远超 SQLite 能表示的整数上限，绑参会直接报错
  assert.equal(resolvePaging("99999999999999999999", "10").page, 1);
});

test("页码很大但仍是安全整数时夹到上限", () => {
  const paging = resolvePaging("999999999", "50");
  assert.equal(paging.page, MAX_PAGE);
  assert.ok(Number.isSafeInteger(paging.offset));
});

test("空结果仍有 1 页，分页控件不会退化成 0 页", () => {
  const page = buildPage([], 0, resolvePaging("1", "10"));
  assert.equal(page.totalPages, 1);
});

test("整除时页数不虚增", () => {
  assert.equal(buildPage([], 20, resolvePaging("1", "10")).totalPages, 2);
});

test("有余数时向上取整", () => {
  assert.equal(buildPage([], 21, resolvePaging("1", "10")).totalPages, 3);
});
