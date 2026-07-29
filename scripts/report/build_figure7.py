"""Render the end-to-end smoke verification output as a terminal-style PNG (Figure 7)."""

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "docs" / "assets" / "figure7-smoke.png"

BG = (30, 33, 43)
TITLE_BAR = (45, 49, 61)
TEXT = (220, 223, 228)
GREEN = (126, 211, 135)
CYAN = (94, 196, 214)
DIM = (140, 146, 158)
MARGIN = 28
LINE_H = 30
FONT_SIZE = 22


def mono_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        "/System/Library/Fonts/Menlo.ttc",
        "/System/Library/Fonts/Monaco.ttf",
        "/System/Library/Fonts/Courier.ttc",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def color_for(line: str) -> tuple[int, int, int]:
    stripped = line.strip()
    if stripped.startswith("OK"):
        return GREEN
    if "passed" in stripped.lower() or "PASS" in stripped:
        return GREEN
    if stripped.startswith("[") and "]" in stripped:
        return CYAN
    if stripped.endswith("checks:") or stripped.startswith("Running"):
        return TEXT
    return TEXT


def main() -> None:
    result = subprocess.run(
        ["./scripts/dev.sh", "verify"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    raw = (result.stdout + result.stderr).strip("\n")
    lines = ["$ make verify", ""] + raw.split("\n")

    font = mono_font(FONT_SIZE)
    bold = mono_font(FONT_SIZE)

    max_w = max(font.getlength(line) for line in lines)
    width = int(max_w) + MARGIN * 2
    title_h = 44
    height = title_h + MARGIN * 2 + LINE_H * len(lines)

    img = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(img)

    draw.rectangle([0, 0, width, title_h], fill=TITLE_BAR)
    for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        draw.ellipse([18 + i * 26, 15, 32 + i * 26, 29], fill=c)
    draw.text((width // 2, title_h // 2), "end-to-end verification", font=font, fill=DIM, anchor="mm")

    y = title_h + MARGIN
    for line in lines:
        color = color_for(line)
        if line.startswith("$"):
            color = DIM
        draw.text((MARGIN, y), line, font=bold, fill=color)
        y += LINE_H

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUTPUT)
    print(f"Wrote {OUTPUT} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    main()
