"""
Process raw Nano Banana 3 assets into clean transparent game sprites and background.
- Flood-fill chroma key from edges (and center for sprite_fire_ring.png)
- Green-spill suppression on boundary pixels adjacent to transparency
- Tight auto-trim with transparent padding (square padded for sprite_circus_ball.png)
- Saves processed sprites to assets/sprites/ and generates scripts/preview_check.png
"""

from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
OUT_DIR = ROOT / "assets" / "sprites"
PREVIEW_PATH = ROOT / "scripts" / "preview_check.png"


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
    # Green chroma check that protects cyan (high B), yellow/orange (high R), and white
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
    """Remove exterior AND small enclosed pockets of chroma-key green while protecting cyan/yellow."""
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
    # Clean 1-2px green anti-aliased fringe adjacent to transparent pixels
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


def trim_and_resize(
    rgba: Image.Image, target_max_dim: int, pad: int = 4, force_square: bool = False
) -> Image.Image:
    bbox = rgba.getbbox()
    if bbox is None:
        return rgba
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size

    if force_square:
        side = max(cw, ch)
        square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        square.paste(cropped, ((side - cw) // 2, (side - ch) // 2))
        cropped = square
        cw, ch = side, side

    scale = target_max_dim / max(cw, ch)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    # LANCZOS gives crisp downscaling from 2048px while preserving pixel block sharpness via NEAREST or BILINEAR;
    # Use NEAREST? Wait: raw is 2048x2048 upscaled pixel art with slight JPG compression, BOX/BILINEAR -> actually
    # BOX downsampling from 2048 -> ~160-240 averages each big pixel cleanly without jaggedness!
    resized = cropped.resize((nw, nh), Image.Resampling.BOX)

    # Re-clean any semi-transparent green fringes introduced by resize? No, alpha stays clean,
    # and we add uniform transparent padding.
    canvas = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    canvas.paste(resized, (pad, pad))
    return canvas


def process_background() -> None:
    im = Image.open(RAW_DIR / "bg_circus_tent.png").convert("RGB")
    # Resize cleanly to 960x540 (matching game canvas height/aspect 16:9)
    bg = im.resize((960, 540), Image.Resampling.BOX)
    bg.save(OUT_DIR / "bg_circus_tent.png", "PNG")
    print("Saved bg_circus_tent.png:", bg.size)


def process_sprites() -> None:
    specs = [
        ("sprite_clown_lion.png", 220, False, False),
        ("sprite_clown_standing.png", 180, False, False),
        ("sprite_fire_ring.png", 300, True, False),
        ("sprite_fire_pot.png", 160, False, False),
        ("sprite_circus_ball.png", 140, False, True),
    ]
    processed = {}
    for filename, max_dim, _hollow_center, force_square in specs:
        im = Image.open(RAW_DIR / filename).convert("RGB")
        bg = sample_corner_bg(im)

        rgba = remove_all_bg_green(im, bg)
        rgba = suppress_green_spill(rgba)
        final_im = trim_and_resize(rgba, max_dim, pad=4, force_square=force_square)
        final_im.save(OUT_DIR / filename, "PNG")
        processed[filename] = final_im
        print(f"Saved {filename}: {final_im.size}")

    # Create verification contact sheet over dark slate & arena green checkerboard
    sheet_w, sheet_h = 1100, 420
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (24, 28, 38, 255))
    draw = ImageDraw.Draw(sheet)
    # Draw subtle checkerboard in lower half (arena green)
    for y in range(0, sheet_h, 20):
        for x in range(0, sheet_w, 20):
            if (x // 20 + y // 20) % 2 == 0:
                c = (34, 40, 54, 255) if y < 210 else (28, 128, 28, 255)
            else:
                c = (24, 28, 38, 255) if y < 210 else (20, 108, 20, 255)
            draw.rectangle([x, y, x + 19, y + 19], fill=c)

    x_cursor = 25
    for filename, _, _, _ in specs:
        sp = processed[filename]
        y_pos = (sheet_h - sp.height) // 2
        sheet.alpha_composite(sp, (x_cursor, y_pos))
        x_cursor += sp.width + 28

    sheet.save(PREVIEW_PATH, "PNG")
    print("Saved preview_check.png:", sheet.size)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    process_background()
    process_sprites()


if __name__ == "__main__":
    main()
