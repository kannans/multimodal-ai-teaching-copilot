"""Stitch vertically-scrolled viewport screenshots into one full-length image.

Given screenshots captured at known scrollY offsets plus the target element's
top/bottom in CSS px and the viewport height, this removes overlaps and crops
to the element bounds, producing a single clean image of a tall UI panel.
"""

import sys
from pathlib import Path

from PIL import Image

SHOTS = Path("/var/folders/3p/72qw2gnd6p914xdmq9pn2swc0000gp/T/cursor/screenshots")


def stitch(shots: list[tuple[str, int]], top: int, bottom: int, viewport_h: int, output: str) -> None:
    images = [(Image.open(SHOTS / name).convert("RGB"), scroll) for name, scroll in shots]
    scale = images[0][0].height / viewport_h  # device px per CSS px

    pieces: list[Image.Image] = []
    prev_end = top  # CSS coordinate already consumed
    for img, scroll in images:
        view_top = scroll
        view_bottom = scroll + viewport_h
        crop_top_css = max(prev_end, view_top)
        crop_bottom_css = min(bottom, view_bottom)
        if crop_bottom_css <= crop_top_css:
            continue
        y0 = round((crop_top_css - view_top) * scale)
        y1 = round((crop_bottom_css - view_top) * scale)
        pieces.append(img.crop((0, y0, img.width, y1)))
        prev_end = crop_bottom_css

    width = pieces[0].width
    total_h = sum(p.height for p in pieces)
    canvas = Image.new("RGB", (width, total_h), (255, 255, 255))
    y = 0
    for piece in pieces:
        canvas.paste(piece, (0, y))
        y += piece.height
    canvas.save(SHOTS / output)
    print(f"Wrote {SHOTS / output} ({canvas.size[0]}x{canvas.size[1]})")


SPECS = {
    "gen-output-full.png": {
        "shots": [("gen-a.png", 715), ("gen-b.png", 1285)],
        "top": 715,
        "bottom": 2105,
        "viewport_h": 820,
    },
    "voice-output-full.png": {
        "shots": [("voice-out-a.png", 715), ("voice-out-b.png", 1397)],
        "top": 715,
        "bottom": 2217,
        "viewport_h": 820,
    },
}


if __name__ == "__main__":
    key = sys.argv[1] if len(sys.argv) > 1 else "gen-output-full.png"
    spec = SPECS[key]
    stitch(spec["shots"], spec["top"], spec["bottom"], spec["viewport_h"], key)
