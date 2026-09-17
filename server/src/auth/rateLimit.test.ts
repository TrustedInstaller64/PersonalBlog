import assert from "node:assert/strict";
import { test } from "node:test";
import { ipPrefix } from "./rateLimit.ts";

test("IPv4 折到 /24，同一网段的不同地址同键", () => {
  assert.equal(ipPrefix("1.2.3.4"), "1.2.3");
  assert.equal(ipPrefix("1.2.3.4"), ipPrefix("1.2.3.200"));
});

test("相邻的 /24 不会撞到一起", () => {
  assert.notEqual(ipPrefix("1.2.3.4"), ipPrefix("1.2.4.4"));
});

test("IPv4-mapped IPv6 与点分形式同键", () => {
  // 不同键的话，同一台机器走 v4 和走 v6 就是两份额度
  assert.equal(ipPrefix("::ffff:1.2.3.4"), ipPrefix("1.2.3.4"));
});

test("IPv6 折到 /64", () => {
  assert.equal(ipPrefix("2001:db8::1"), "2001:db8:0:0");
  assert.equal(ipPrefix("2001:db8::1"), ipPrefix("2001:db8::ffff"));
});

test("IPv6 的前导零不影响归一", () => {
  assert.equal(ipPrefix("2001:0db8:0000:0000::1"), ipPrefix("2001:db8::1"));
});

test("完整写法的 IPv6 同样折到 /64", () => {
  assert.equal(ipPrefix("2001:db8:0:0:0:0:0:1"), "2001:db8:0:0");
});

test("相邻的 /64 不会撞到一起", () => {
  assert.notEqual(ipPrefix("2001:db8:1::1"), ipPrefix("2001:db8:2::1"));
  // 第七、八组不同不影响，它们本就在 /64 之内
  assert.equal(ipPrefix("2001:db8:0:0:aaaa::1"), ipPrefix("2001:db8:0:0:bbbb::1"));
});

test("认不出来的输入原样返回", () => {
  // 宁可退化成按单个地址计数，也不能猜错网段把不相干的人关在一起
  assert.equal(ipPrefix("not-an-ip"), "not-an-ip");
  assert.equal(ipPrefix("1.2.3"), "1.2.3");
  assert.equal(ipPrefix("1:2:3"), "1:2:3");
});
