import { badRequest } from "./errors.ts";

/** 请求体校验。字段都是外部输入，越界与类型不符在这里一次挡掉。 */

export function requireString(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string") {
    throw badRequest(`${label}必须是文本`);
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    throw badRequest(`${label}不能为空`);
  }
  if (trimmed.length > maxLength) {
    throw badRequest(`${label}过长，最多 ${maxLength} 个字符`);
  }
  return trimmed;
}

/** 允许为空的多行文本，正文与描述用这个 */
export function optionalText(value: unknown, label: string, maxLength: number): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw badRequest(`${label}必须是文本`);
  }
  if (value.length > maxLength) {
    throw badRequest(`${label}过长，最多 ${maxLength} 个字符`);
  }
  return value;
}

export function optionalString(value: unknown, label: string, maxLength: number): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return requireString(value, label, maxLength);
}

export function requireId(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw badRequest(`${label}无效`);
  }
  return value;
}

export function readId(value: unknown): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest("标识无效");
  }
  return parsed;
}

export function readStatus(value: unknown): "draft" | "published" {
  if (value === "draft" || value === "published") {
    return value;
  }
  throw badRequest("状态只能是草稿或已发布");
}

export function readTagList(value: unknown, maxCount: number, maxLength: number): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw badRequest("标签必须是数组");
  }
  if (value.length > maxCount) {
    throw badRequest(`标签最多 ${maxCount} 个`);
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item !== "")
    .map((item) => {
      if (item.length > maxLength) {
        throw badRequest(`单个标签最多 ${maxLength} 个字符`);
      }
      return item;
    });
}
