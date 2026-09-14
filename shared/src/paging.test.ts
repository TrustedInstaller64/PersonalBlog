import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, buildPage, resolvePaging } from "./paging.ts";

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
