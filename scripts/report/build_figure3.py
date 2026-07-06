"""Render Figure 3: end-to-end lesson planning workflow (request sequence).

Visualizes the seven-step request flow described in Section 4.1 of the
mid-sem report. Output: docs/assets/figure3-workflow.png
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "assets" / "figure3-workflow.png"

BLUE = "#1f4e79"
PINK = "#c0397b"
GREY = "#444444"
LIGHT_BLUE = "#eaf1f8"
LIGHT_PINK = "#fbeaf2"
LIGHT_GREY = "#f0f0f0"


def box(ax, cx, cy, w, h, step, title, subtitle, edge, fill):
    patch = FancyBboxPatch(
        (cx - w / 2, cy - h / 2), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.10",
        linewidth=1.6, edgecolor=edge, facecolor=fill,
    )
    ax.add_patch(patch)
    ax.text(cx - w / 2 + 0.28, cy, step, ha="center", va="center",
            fontsize=12, fontweight="bold", color=edge)
    ax.text(cx - w / 2 + 0.75, cy + h * 0.18, title, ha="left", va="center",
            fontsize=10.5, fontweight="bold", color=edge)
    ax.text(cx - w / 2 + 0.75, cy - h * 0.22, subtitle, ha="left", va="center",
            fontsize=8.5, color=GREY)


def down_arrow(ax, x, y1, y2, color=GREY):
    ap = FancyArrowPatch(
        (x, y1), (x, y2), arrowstyle="-|>", mutation_scale=14,
        linewidth=1.6, color=color, shrinkA=1, shrinkB=1,
    )
    ax.add_patch(ap)


def build():
    fig, ax = plt.subplots(figsize=(7.2, 8.6), dpi=220)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 16)
    ax.axis("off")

    cx, w, h = 5.0, 7.6, 1.25
    ys = [14.4, 12.5, 10.6, 8.7, 6.8, 4.9, 3.0]
    steps = [
        ("1", "Teacher submits request", "Text, voice, or reference material - Teacher Dashboard", PINK, LIGHT_PINK),
        ("2", "Pre-process request", "Lesson Orchestrator extracts intent and constraints", BLUE, LIGHT_BLUE),
        ("3", "Retrieve curriculum context", "RAG Index returns references, templates, rubrics", GREY, LIGHT_GREY),
        ("4", "Generate lesson plan", "LLM produces structured plan with grounded citations", BLUE, LIGHT_BLUE),
        ("5", "Pedagogical review", "Review Engine scores 7 dimensions + suggestions", BLUE, LIGHT_BLUE),
        ("6", "Display results", "Dashboard shows plan, scorecard, and suggestions", PINK, LIGHT_PINK),
        ("7", "Refine (text / voice)", "Each refinement is persisted and re-scored", PINK, LIGHT_PINK),
    ]
    for y, (step, title, sub, edge, fill) in zip(ys, steps):
        box(ax, cx, y, w, h, step, title, sub, edge, fill)

    for i in range(len(ys) - 1):
        down_arrow(ax, cx, ys[i] - h / 2, ys[i + 1] + h / 2)

    # Feedback loop: step 7 back to step 2 (re-generate / re-score)
    loop = FancyArrowPatch(
        (cx + w / 2, ys[-1]), (cx + w / 2, ys[1]),
        arrowstyle="-|>", mutation_scale=14, linewidth=1.6,
        color=PINK, linestyle="--",
        connectionstyle="arc3,rad=-0.55", shrinkA=2, shrinkB=2,
    )
    ax.add_patch(loop)
    ax.text(9.5, (ys[1] + ys[-1]) / 2, "refinement loop\n(re-generate &\nre-score)",
            ha="center", va="center", fontsize=8, color=PINK, style="italic")

    ax.text(cx, 15.5, "End-to-End Lesson Planning Workflow",
            ha="center", va="center", fontsize=13.5, fontweight="bold", color="#222222")
    ax.text(cx, 1.7,
            "Solid arrows: forward request path   |   Dashed arrow: teacher-driven refinement loop",
            ha="center", va="center", fontsize=8, color=GREY, style="italic")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUTPUT, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    build()
