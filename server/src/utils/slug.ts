/**
 * 从标题生成 slug。
 *
 * 中文标题没法音译，直接保留原字并剔掉不适合出现在地址里的符号，
 * 地址栏里会以百分号编码显示，可读性尚可，也好过一串无意义的拼音。
 */
export function slugify(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{Letter}\p{Number}-]/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
