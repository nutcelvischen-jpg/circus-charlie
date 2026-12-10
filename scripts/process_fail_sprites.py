"""
Process the 2 Nano Banana 3 comical fail sprites into clean transparent PNGs:
- assets/sprites/sprite_clown_lion_fail.png (max dim 230, pad 4)
- assets/sprites/sprite_clown_fail.png (max dim 170, pad 4)
- scripts/fail_sprites_check.png (visual verification sheet)
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
OUT_DIR = ROOT / "assets" / "sprites"
CHECK_PATH = ROOT / "scripts" / "fail_sprites_check.png"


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


def trim_and_resize(rgba: Image.Image, target_max_dim: int, pad: int = 4) -> Image.Image:
    bbox = rgba.getbbox()
    if bbox is None:
        return rgba
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    scale = target_max_dim / max(cw, ch)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.BOX)
    canvas = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    canvas.paste(resized, (pad, pad))
    return canvas


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("sprite_clown_lion_fail_raw.png", "sprite_clown_lion_fail.png", 230),
        ("sprite_clown_fail_raw.png", "sprite_clown_fail.png", 170),
    ]
    processed = []
    for raw_name, out_name, max_dim in specs:
        im = Image.open(RAW_DIR / raw_name).convert("RGB")
        bg = sample_corner_bg(im)
        rgba = remove_all_bg_green(im, bg)
        rgba = suppress_green_spill(rgba)
        final_im = trim_and_resize(rgba, max_dim, pad=4)
        final_im.save(OUT_DIR / out_name, "PNG")
        processed.append((out_name, final_im))
        print(f"Saved {out_name}: {final_im.size}")

    sheet = Image.new("RGBA", (520, 260), (24, 28, 38, 255))
    draw = ImageDraw.Draw(sheet)
    for y in range(0, 260, 16):
        for x in range(0, 520, 16):
            even = (x // 16 + y // 16) % 2 == 0
            if y >= 150:
                col = (26, 128, 26, 255) if even else (18, 108, 18, 255)
            else:
                col = (36, 42, 58, 255) if even else (24, 28, 38, 255)
            draw.rectangle([x, y, x + 15, y + 15], fill=col)

    x_cursor = 24
    for _, sp in processed:
        y_pos = (260 - sp.height) // 2
        sheet.alpha_composite(sp, (x_cursor, y_pos))
        x_cursor += sp.width + 44

    sheet.save(CHECK_PATH, "PNG")
    print("Saved verification sheet:", CHECK_PATH)


if __name__ == "__main__":
    main()
