"""
Process the 2x2 Nano Banana 3 lion running sheet into:
1. assets/sprites/sprite_clown_lion_sheet.png (960x200 horizontal 4-frame transparent PNG)
2. scripts/lion_anim_check.png (visual alignment verification strip)
3. scripts/lion_run_preview.gif (standalone animated GIF preview)
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "assets" / "raw" / "sprite_clown_lion_sheet_raw.png"
OUT_SHEET = ROOT / "assets" / "sprites" / "sprite_clown_lion_sheet.png"
OUT_CHECK = ROOT / "scripts" / "lion_anim_check.png"
OUT_GIF = ROOT / "scripts" / "lion_run_preview.gif"

CELL_W = 240
CELL_H = 200
MAX_CONTENT_W = 224
MAX_CONTENT_H = 186
BASELINE_Y = 194


def sample_corner_bg(im: Image.Image) -> tuple[int, int, int]:
    w, h = im.size
    pts = [(2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)]
    rs, gs, bs = [], [], []
    for x, y in pts:
        r, g, b = im.getpixel((x, y))[:3]
        rs.append(r)
        gs.append(g)
        bs.append(b)
    return (sum(rs) // 4, sum(gs) // 4, sum(bs) // 4)


def is_bg_green(r: int, g: int, b: int, bg: tuple[int, int, int]) -> bool:
    dr = r - bg[0]
    dg = g - bg[1]
    db = b - bg[2]
    dist_sq = dr * dr + dg * dg + db * db
    green_dominance = g - max(r, b)
    if dist_sq < 90 * 90 and green_dominance > 45:
        return True
    if g > 170 and green_dominance > 70 and r < 140 and b < 140:
        return True
    return False


def remove_all_bg_green(im: Image.Image, bg: tuple[int, int, int]) -> Image.Image:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if is_bg_green(r, g, b, bg):
                px[x, y] = (0, 0, 0, 0)
    return rgba


def suppress_green_spill(rgba: Image.Image) -> Image.Image:
    w, h = rgba.size
    px = rgba.load()
    for _ in range(2):
        to_clear = []
        to_clamp = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                has_trans_neighbor = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        has_trans_neighbor = True
                        break
                if has_trans_neighbor:
                    green_dom = g - max(r, b)
                    if green_dom > 55 and r < 130 and b < 130:
                        to_clear.append((x, y))
                    elif green_dom > 25:
                        to_clamp.append((x, y, r, max(r, b), b, a))
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)
        for x, y, r, ng, b, a in to_clamp:
            px[x, y] = (r, ng, b, a)
    return rgba


def find_split_valley(rgba: Image.Image) -> tuple[int, int]:
    """Find column x and row y with minimal opaque pixels in middle 20% band."""
    w, h = rgba.size
    px = rgba.load()

    x_start, x_end = int(w * 0.40), int(w * 0.60)
    best_x = w // 2
    best_x_count = h + 1
    for x in range(x_start, x_end):
        cnt = sum(1 for y in range(0, h, 2) if px[x, y][3] > 0)
        if cnt < best_x_count:
            best_x_count = cnt
            best_x = x

    y_start, y_end = int(h * 0.40), int(h * 0.60)
    best_y = h // 2
    best_y_count = w + 1
    for y in range(y_start, y_end):
        cnt = sum(1 for x in range(0, w, 2) if px[x, y][3] > 0)
        if cnt < best_y_count:
            best_y_count = cnt
            best_y = y

    return best_x, best_y


def main() -> None:
    im = Image.open(RAW_PATH).convert("RGB")
    bg = sample_corner_bg(im)
    rgba = remove_all_bg_green(im, bg)
    rgba = suppress_green_spill(rgba)

    w, h = rgba.size
    split_x, split_y = find_split_valley(rgba)
    print(f"Split valleys: x={split_x}, y={split_y}")

    quads = [
        rgba.crop((0, 0, split_x, split_y)),         # TL (0)
        rgba.crop((split_x, 0, w, split_y)),         # TR (1)
        rgba.crop((0, split_y, split_x, h)),         # BL (2)
        rgba.crop((split_x, split_y, w, h)),         # BR (3)
    ]

    cropped = []
    for idx, q in enumerate(quads):
        bbox = q.getbbox()
        if bbox is None:
            raise RuntimeError(f"Quadrant {idx} is empty!")
        c = q.crop(bbox)
        cropped.append(c)
        print(f"Frame {idx} raw crop size: {c.size}")

    max_cw = max(c.width for c in cropped)
    max_ch = max(c.height for c in cropped)
    scale = min(MAX_CONTENT_W / max_cw, MAX_CONTENT_H / max_ch)
    print(f"Uniform scale factor: {scale:.4f}")

    sheet = Image.new("RGBA", (CELL_W * 4, CELL_H), (0, 0, 0, 0))
    cells: list[Image.Image] = []

    for idx, c in enumerate(cropped):
        nw = max(1, round(c.width * scale))
        nh = max(1, round(c.height * scale))
        resized = c.resize((nw, nh), Image.Resampling.BOX)

        cell = Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))
        paste_x = (CELL_W - nw) // 2
        paste_y = BASELINE_Y - nh
        cell.paste(resized, (paste_x, paste_y))
        cells.append(cell)
        sheet.paste(cell, (idx * CELL_W, 0))

    OUT_SHEET.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_SHEET, "PNG")
    print("Saved sprite sheet:", OUT_SHEET, sheet.size)

    # Save visual alignment verification strip
    check = Image.new("RGBA", (CELL_W * 4, CELL_H), (24, 28, 38, 255))
    draw = ImageDraw.Draw(check)
    for y in range(0, CELL_H, 16):
        for x in range(0, CELL_W * 4, 16):
            even = (x // 16 + y // 16) % 2 == 0
            if y >= BASELINE_Y - 4:
                col = (26, 128, 26, 255) if even else (18, 108, 18, 255)
            else:
                col = (36, 42, 58, 255) if even else (24, 28, 38, 255)
            draw.rectangle([x, y, x + 15, y + 15], fill=col)

    check.alpha_composite(sheet, (0, 0))
    for i in range(1, 4):
        draw.line([(i * CELL_W, 0), (i * CELL_W, CELL_H)], fill=(96, 165, 250, 200), width=1)
    draw.line([(0, BASELINE_Y), (CELL_W * 4, BASELINE_Y)], fill=(239, 68, 68, 220), width=2)
    check.save(OUT_CHECK, "PNG")
    print("Saved verification strip:", OUT_CHECK)

    # Export animated preview GIF on classic arena green background
    gif_frames = []
    for cell in cells:
        bg_frame = Image.new("RGBA", (CELL_W, CELL_H), (22, 132, 22, 255))
        bg_draw = ImageDraw.Draw(bg_frame)
        bg_draw.rectangle([0, BASELINE_Y, CELL_W, CELL_H], fill=(16, 102, 16, 255))
        bg_frame.alpha_composite(cell, (0, 0))
        gif_frames.append(bg_frame.convert("P", palette=Image.Palette.ADAPTIVE))

    gif_frames[0].save(
        OUT_GIF,
        save_all=True,
        append_images=gif_frames[1:],
        duration=105,
        loop=0,
    )
    print("Saved preview GIF:", OUT_GIF)


if __name__ == "__main__":
    main()
