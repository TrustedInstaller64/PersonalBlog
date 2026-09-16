#!/usr/bin/env python3
"""从设计稿描摹品牌字标，产出 web/src/components/TopBar/brandMark.ts 里的路径。

依赖 PIL：pip install pillow

用法（在仓库根目录执行）：

    python3 docs/design/trace-mark.py docs/design/home-mockup.jpg \\
        /tmp/mark.svg /tmp/compare.png 700 180 1536 400

末尾四个数是首页大字在设计稿里的裁剪框（左 上 右 下），换设计稿时先调它。
输出目录里会同时生成一张对比图（上=描摹结果，下=设计稿原样），据此判断
THRESHOLD 是否合适——160~180 之间最接近设计稿的笔画粗细。

描完要更新两处，它们必须是同一份轮廓：

    web/src/components/TopBar/brandMark.ts   页面内联用（把路径贴进数组）
    web/public/brand-mark.svg                独立文件，也作为 /brand-mark.svg 对外提供

做法是沿像素边界走一圈：对每个前景像素，凡某一侧邻居是背景，就沿那条边
加一段有向边，保证前进方向左侧恒为背景。这样外轮廓与内孔（e、a、d 的封闭
空间）方向相反，用 fill-rule=evenodd 就能正确镂空。之后用 Douglas-Peucker
压掉共线的点。

两个参数值得知道：UPSCALE 决定轮廓的亚像素精度，不做放大描出来的是锯齿状
多段线；THRESHOLD 决定笔画胖瘦。产出的路径直接贴回 brandMark.ts，
不要手工改坐标。
"""

import sys

from PIL import Image

THRESHOLD = 165
# 容差活在放大空间里：2.5 约等于原始尺度的 0.6 像素
TOLERANCE = 2.5
# 先放大再描摹：原图 1 像素的阶梯，放大后变成 1/UPSCALE 像素，
# 描出来的轮廓就不再是锯齿状的多段线。最后把坐标除回去即可。
UPSCALE = 4


def binarize(img, box):
    from PIL import ImageFilter

    crop = img.crop(box)
    w, h = crop.size
    big = crop.resize((w * UPSCALE, h * UPSCALE), Image.LANCZOS)
    # 放大后的边缘带着插值振铃，硬阈值会把振铃描成毛刺。
    # 先高斯模糊再取阈值，等值线就落回笔画真正的边缘上。
    big = big.filter(ImageFilter.GaussianBlur(UPSCALE * 0.75))
    px = big.load()
    w, h = big.size
    grid = [[1 if px[x, y] < THRESHOLD else 0 for x in range(w)] for y in range(h)]
    return grid, w, h


def tight_bbox(grid, w, h):
    xs = [x for y in range(h) for x in range(w) if grid[y][x]]
    ys = [y for y in range(h) for x in range(w) if grid[y][x]]
    if not xs:
        raise SystemExit("区域内没有找到前景像素，阈值可能不对")
    return min(xs), min(ys), max(xs), max(ys)


def at(grid, w, h, x, y):
    if x < 0 or y < 0 or x >= w or y >= h:
        return 0
    return grid[y][x]


def build_edges(grid, w, h):
    """返回 {起点: [终点, ...]}，坐标是像素格点。"""
    edges = {}
    for y in range(h):
        for x in range(w):
            if not grid[y][x]:
                continue
            # 上边：向右走，背景在上，前进方向右侧是前景
            if at(grid, w, h, x, y - 1) == 0:
                edges.setdefault((x, y), []).append((x + 1, y))
            # 右边：向下走
            if at(grid, w, h, x + 1, y) == 0:
                edges.setdefault((x + 1, y), []).append((x + 1, y + 1))
            # 下边：向左走
            if at(grid, w, h, x, y + 1) == 0:
                edges.setdefault((x + 1, y + 1), []).append((x, y + 1))
            # 左边：向上走
            if at(grid, w, h, x - 1, y) == 0:
                edges.setdefault((x, y + 1), []).append((x, y))
    return edges


def turn_rank(incoming, outgoing):
    """相对来向的转角，越小越接近直行；用于在对角相接处选边，避免串轮廓。"""
    dx1 = incoming[1][0] - incoming[0][0], incoming[1][1] - incoming[0][1]
    dx2 = outgoing[1][0] - outgoing[0][0], outgoing[1][1] - outgoing[0][1]
    cross = dx1[0] * dx2[1] - dx1[1] * dx2[0]
    dot = dx1[0] * dx2[0] + dx1[1] * dx2[1]
    if cross > 0:
        return 1  # 右转
    if cross < 0:
        return 3  # 左转
    return 2 if dot > 0 else 4  # 直行 / 掉头


def trace(edges):
    """把有向边串成闭环。"""
    remaining = {k: list(v) for k, v in edges.items()}
    loops = []
    for start in list(remaining):
        while remaining.get(start):
            loop = [start]
            current = start
            incoming = None
            while True:
                outs = remaining.get(current)
                if not outs:
                    break
                if incoming is None or len(outs) == 1:
                    nxt = outs.pop(0)
                else:
                    outs.sort(key=lambda o: turn_rank((incoming, current), (current, o)))
                    nxt = outs.pop(0)
                loop.append(nxt)
                incoming, current = current, nxt
                if current == start:
                    break
            if len(loop) > 3:
                loops.append(loop)
    return loops


def perpendicular_distance(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
    t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    px, py = x1 + t * dx, y1 + t * dy
    return ((x - px) ** 2 + (y - py) ** 2) ** 0.5


def simplify(points, tolerance):
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        worst, index = 0.0, -1
        for i in range(first + 1, last):
            d = perpendicular_distance(points[i], points[first], points[last])
            if d > worst:
                worst, index = d, i
        if worst > tolerance and index > 0:
            keep[index] = True
            stack.append((first, index))
            stack.append((index, last))
    return [p for p, k in zip(points, keep) if k]


def main():
    src, out_svg, out_preview = sys.argv[1], sys.argv[2], sys.argv[3]
    box = tuple(int(v) for v in sys.argv[4:8])

    img = Image.open(src).convert("L")
    grid, w, h = binarize(img, box)
    x0, y0, x1, y1 = tight_bbox(grid, w, h)
    print(f"紧致边界: ({x0},{y0}) - ({x1},{y1})  尺寸 {x1 - x0 + 1}x{y1 - y0 + 1}")

    grid = [[grid[y][x] for x in range(x0, x1 + 1)] for y in range(y0, y1 + 1)]
    w, h = x1 - x0 + 1, y1 - y0 + 1

    edges = build_edges(grid, w, h)
    loops = trace(edges)
    print(f"轮廓数: {len(loops)}（外轮廓 + 字母内孔）")

    simplified = [simplify(loop, TOLERANCE) for loop in loops]
    print(f"简化后顶点总数: {sum(len(s) for s in simplified)}")

    # 坐标从放大空间换回原始尺度，保留一位小数以留住亚像素精度
    def back(p):
        return round(p[0] / UPSCALE, 1), round(p[1] / UPSCALE, 1)

    simplified = [[back(p) for p in loop] for loop in simplified]
    vw, vh = round(w / UPSCALE, 1), round(h / UPSCALE, 1)

    parts = []
    for loop in simplified:
        pts = loop[:-1] if loop[0] == loop[-1] else loop
        if len(pts) < 3:
            continue
        parts.append("M" + " ".join(f"{p[0]} {p[1]}" for p in pts) + "Z")
    path = "".join(parts)

    with open(out_svg, "w") as f:
        f.write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}">'
            f'<path d="{path}" fill="currentColor" fill-rule="evenodd"/></svg>'
        )
    print(f"SVG 已写出: {out_svg}  路径长度 {len(path)} 字符")

    from PIL import ImageDraw

    ow, oh = round((x1 - x0 + 1) / UPSCALE), round((y1 - y0 + 1) / UPSCALE)
    scale = 3
    traced = Image.new("RGB", (ow, oh), "white")
    dr = ImageDraw.Draw(traced)
    for loop in simplified:
        dr.polygon(loop, fill="black")
    traced = traced.resize((ow * scale, oh * scale), Image.LANCZOS)
    original = img.crop(
        (
            box[0] + x0 / UPSCALE,
            box[1] + y0 / UPSCALE,
            box[0] + (x1 + 1) / UPSCALE,
            box[1] + (y1 + 1) / UPSCALE,
        )
    )
    original = original.convert("RGB").resize((ow * scale, oh * scale), Image.LANCZOS)

    canvas = Image.new("RGB", (ow * scale, oh * scale * 2 + 20), "white")
    canvas.paste(traced, (0, 0))
    canvas.paste(original, (0, oh * scale + 20))
    canvas.save(out_preview)
    print(f"对比图已写出: {out_preview}（上=描摹结果，下=设计稿原样）")


if __name__ == "__main__":
    main()
