"""Compose labeled before/after comparison images of the dashboard features.

Builds one side-by-side comparison per feature (Generate, Review, Voice),
each showing the filled input (before) and the produced output (after).
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SHOTS = Path("/var/folders/3p/72qw2gnd6p914xdmq9pn2swc0000gp/T/cursor/screenshots")
ASSETS = Path(__file__).resolve().parent.parent / "docs" / "assets"

PANEL_W = 1000
TITLE_H = 64
HEADER_H = 64
GAP = 48
MARGIN = 40
BG = (244, 247, 255)
CARD_BORDER = (190, 204, 224)
TEXT = (22, 33, 62)
MUTED = (81, 96, 122)
ACCENT = (0, 95, 115)

COMPARISONS = [
    {
        "output": "compare-generate.png",
        "title": "Generate Lesson Plan (voice or text input)",
        "before": ("gen-before.png", "BEFORE", "Lesson details entered"),
        "after": ("gen-output-full.png", "AFTER", "Full output: plan + scorecard + suggestions + citations"),
    },
    {
        "output": "compare-review.png",
        "title": "Review Existing Plan",
        "before": ("review-before.png", "BEFORE", "Teacher-authored plan pasted in"),
        "after": ("review-out.png", "AFTER", "Pedagogical scorecard + improvement suggestions"),
    },
    {
        "output": "compare-voice.png",
        "title": "Voice Input -> speech-driven refinement of the lesson plan",
        "before": ("voice-step1.png", "STEP 1 - VOICE", "Spoken request transcribed to refinement text"),
        "after": ("voice-output-full.png", "STEP 2 - OUTPUT", "Applied on Generate tab: engagement 5 -> 8/10, logged in history"),
    },
]


def load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    names = (
        ["Arial Bold.ttf", "Arial.ttf"] if bold else ["Arial.ttf", "Arial Bold.ttf"]
    )
    roots = ["/System/Library/Fonts/Supplemental/", "/Library/Fonts/"]
    for root in roots:
        for name in names:
            path = Path(root) / name
            if path.exists():
                try:
                    return ImageFont.truetype(str(path), size)
                except OSError:
                    continue
    helvetica = Path("/System/Library/Fonts/Helvetica.ttc")
    if helvetica.exists():
        return ImageFont.truetype(str(helvetica), size)
    return ImageFont.load_default()


def scaled(name: str) -> Image.Image:
    img = Image.open(SHOTS / name).convert("RGB")
    ratio = PANEL_W / img.width
    return img.resize((PANEL_W, round(img.height * ratio)), Image.LANCZOS)


def build(comparison: dict) -> None:
    before = scaled(comparison["before"][0])
    after = scaled(comparison["after"][0])
    panel_h = max(before.height, after.height)

    canvas_w = MARGIN * 2 + PANEL_W * 2 + GAP
    canvas_h = MARGIN + TITLE_H + HEADER_H + panel_h + MARGIN
    canvas = Image.new("RGB", (canvas_w, canvas_h), BG)
    draw = ImageDraw.Draw(canvas)

    feature_font = load_font(44)
    label_font = load_font(34)
    sub_font = load_font(24, bold=False)

    draw.text((canvas_w // 2, MARGIN), comparison["title"], font=feature_font, fill=TEXT, anchor="ma")

    columns = [
        (MARGIN, comparison["before"], before),
        (MARGIN + PANEL_W + GAP, comparison["after"], after),
    ]

    header_top = MARGIN + TITLE_H
    panel_top = header_top + HEADER_H
    for x, (_, label, subtitle), img in columns:
        center_x = x + PANEL_W // 2
        draw.text((center_x, header_top + 4), label, font=label_font, fill=ACCENT, anchor="ma")
        draw.text((center_x, header_top + 40), subtitle, font=sub_font, fill=MUTED, anchor="ma")
        canvas.paste(img, (x, panel_top))
        draw.rectangle([x - 1, panel_top - 1, x + PANEL_W, panel_top + img.height], outline=CARD_BORDER, width=2)

    ASSETS.mkdir(parents=True, exist_ok=True)
    out_path = ASSETS / comparison["output"]
    canvas.save(out_path)
    print(f"Wrote {out_path} ({canvas.size[0]}x{canvas.size[1]})")


def main() -> None:
    for comparison in COMPARISONS:
        build(comparison)


if __name__ == "__main__":
    main()
