"""
Align and floor-lock Nano Banana 3 background Frame 2 against Frame 0:
1. assets/sprites/bg_circus_tent_2.png (960x540, green floor locked 100% to Frame 0)
2. scripts/bg_anim_check.png (Frame 0, Frame 1, and 3x diff heatmap)
3. scripts/bg_crowd_preview.gif (260ms/frame animated GIF preview of cheering crowd)
"""

from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
F0_PATH = ROOT / "assets" / "sprites" / "bg_circus_tent.png"
F2_RAW_PATH = ROOT / "assets" / "raw" / "bg_circus_tent_frame2_raw.png"
OUT_F2 = ROOT / "assets" / "sprites" / "bg_circus_tent_2.png"
OUT_CHECK = ROOT / "scripts" / "bg_anim_check.png"
OUT_GIF = ROOT / "scripts" / "bg_crowd_preview.gif"


def find_best_shift(f0: Image.Image, f2: Image.Image) -> tuple[int, int]:
    w, h = f0.size
    p0 = f0.load()
    p2 = f2.load()

    # Sample static architecture rows: top tent wall (y=4..36) & wooden bleacher ledge (y=150..174)
    sample_ys = list(range(4, 37, 4)) + list(range(150, 175, 2))
    sample_xs = list(range(16, w - 16, 6))

    best_err = float("inf")
    best_dx, best_dy = 0, 0

    for dy in range(-6, 7):
        for dx in range(-8, 9):
            err = 0
            count = 0
            for y in sample_ys:
                sy = y - dy
                if sy < 0 or sy >= h:
                    continue
                for x in sample_xs:
                    sx = x - dx
                    if sx < 0 or sx >= w:
                        continue
                    r0, g0, b0 = p0[x, y]
                    r2, g2, b2 = p2[sx, sy]
                    err += abs(r0 - r2) + abs(g0 - g2) + abs(b0 - b2)
                    count += 1
            mean_err = err / max(1, count)
            if mean_err < best_err:
                best_err = mean_err
                best_dx, best_dy = dx, dy

    print(f"Best alignment shift: dx={best_dx}, dy={best_dy}, mean_err={best_err:.2f}")
    return best_dx, best_dy


def main() -> None:
    f0 = Image.open(F0_PATH).convert("RGB")
    f2_raw = Image.open(F2_RAW_PATH).convert("RGB").resize(f0.size, Image.Resampling.BOX)

    dx, dy = find_best_shift(f0, f2_raw)
    shifted = f0.copy()
    shifted_f2 = ImageChops.offset(f2_raw, dx, dy)

    # Composite crowd/bunting/doorway band (y=0..176) onto Frame 0, locking green floor (y=177..540)
    crowd_band = shifted_f2.crop((0, 0, f0.width, 177))
    shifted.paste(crowd_band, (0, 0))
    shifted.save(OUT_F2, "PNG")
    print("Saved aligned Frame 2:", OUT_F2, shifted.size)

    # Build 3-panel verification image (top 195px each: F0, F1, 3x amplified diff)
    panel_h = 195
    top0 = f0.crop((0, 0, f0.width, panel_h))
    top1 = shifted.crop((0, 0, f0.width, panel_h))
    diff = ImageChops.difference(top0, top1).point(lambda v: min(255, v * 3))

    check = Image.new("RGB", (f0.width, panel_h * 3), (0, 0, 0))
    check.paste(top0, (0, 0))
    check.paste(top1, (0, panel_h))
    check.paste(diff, (0, panel_h * 2))
    check.save(OUT_CHECK, "PNG")
    print("Saved verification check:", OUT_CHECK)

    # Export animated GIF of top 210px banner
    banner0 = f0.crop((0, 0, f0.width, 210)).convert("P", palette=Image.Palette.ADAPTIVE)
    banner1 = shifted.crop((0, 0, f0.width, 210)).convert("P", palette=Image.Palette.ADAPTIVE)
    banner0.save(
        OUT_GIF,
        save_all=True,
        append_images=[banner1],
        duration=260,
        loop=0,
    )
    print("Saved crowd preview GIF:", OUT_GIF)


if __name__ == "__main__":
    main()
