"""Render Figure 2: end-to-end lesson planning workflow for the mid-sem report.

Generates a page-fitted PNG from the actual service/route topology defined in
docs/architecture/app-servers-flow.md. Output: docs/assets/figure2-workflow.png
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "assets" / "figure2-workflow.png"

BLUE = "#1f4e79"
PINK = "#c0397b"
GREY = "#444444"
LIGHT_BLUE = "#eaf1f8"
LIGHT_PINK = "#fbeaf2"
LIGHT_GREY = "#f0f0f0"


def box(ax, cx, cy, w, h, title, subtitle="", edge=BLUE, fill=LIGHT_BLUE, title_size=11, sub_size=8.5):
    patch = FancyBboxPatch(
        (cx - w / 2, cy - h / 2), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.12",
        linewidth=1.6, edgecolor=edge, facecolor=fill,
    )
    ax.add_patch(patch)
    if subtitle:
        ax.text(cx, cy + h * 0.16, title, ha="center", va="center",
                fontsize=title_size, fontweight="bold", color=edge)
        ax.text(cx, cy - h * 0.24, subtitle, ha="center", va="center",
                fontsize=sub_size, color=GREY)
    else:
        ax.text(cx, cy, title, ha="center", va="center",
                fontsize=title_size, fontweight="bold", color=edge)


def arrow(ax, x1, y1, x2, y2, label="", style="-", color=GREY, dashed=False, lw=1.5, rad=0.0):
    connection = f"arc3,rad={rad}"
    ap = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle="-|>", mutation_scale=14,
        linewidth=lw, color=color,
        linestyle="--" if dashed else "-",
        connectionstyle=connection,
        shrinkA=2, shrinkB=2,
    )
    ax.add_patch(ap)
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx + 0.15, my, label, ha="left", va="center",
                fontsize=7.5, color=color, style="italic")


def build():
    fig, ax = plt.subplots(figsize=(7.4, 7.4), dpi=220)
    ax.set_xlim(0, 10)
    ax.set_ylim(3.8, 14.4)
    ax.axis("off")

    # Tier 1: Teacher Dashboard
    box(ax, 5, 13.0, 8.4, 1.2, "Teacher Dashboard  (React + Vite) — :5173",
        "Generate · Review · Voice Transcribe · Refine · History · Resources",
        edge=BLUE, fill=LIGHT_BLUE, title_size=11.5)

    # Tier 2: API Gateway
    box(ax, 5, 10.6, 8.4, 1.5, "API Gateway  (Node.js + Express) — :8000",
        "POST /v1/lesson-plans/generate · /review · /refine\n"
        "POST /v1/voice/transcribe · /teaching-resources/generate · GET /v1/conversations/:id",
        edge=PINK, fill=LIGHT_PINK, title_size=11.5, sub_size=8)

    # Tier 3: Services
    box(ax, 1.9, 7.9, 3.0, 1.5, "Lesson Orchestrator", ":8001\npreprocess · generate\nrefine · resources",
        edge=BLUE, fill=LIGHT_BLUE, title_size=10, sub_size=8)
    box(ax, 5.0, 7.9, 2.8, 1.5, "Review Engine", ":8002\n7-dimension\npedagogical scorecard",
        edge=BLUE, fill=LIGHT_BLUE, title_size=10, sub_size=8)
    box(ax, 8.1, 7.9, 3.0, 1.5, "Voice Runtime", ":8003\nspeech-to-text\n(STT)",
        edge=BLUE, fill=LIGHT_BLUE, title_size=10, sub_size=8)

    # Tier 4: Data
    box(ax, 2.0, 5.2, 2.9, 1.2, "RAG Index", "rag_index.json\ncurriculum · rubrics",
        edge=GREY, fill=LIGHT_GREY, title_size=10.5, sub_size=8)
    box(ax, 5.0, 5.2, 2.9, 1.2, "Conversation Store", "SQLite\norchestrator.db",
        edge=GREY, fill=LIGHT_GREY, title_size=10.5, sub_size=8)

    # Offline pipeline
    box(ax, 8.2, 5.2, 2.9, 1.2, "LLM Provider", "Ollama adapter\n+ local fallback",
        edge=GREY, fill=LIGHT_GREY, title_size=10.5, sub_size=8)

    # Arrows: Dashboard -> Gateway
    arrow(ax, 5, 12.4, 5, 11.35, label="REST /v1/*", color=GREY, lw=1.8)

    # Gateway -> services
    arrow(ax, 4.2, 9.85, 2.4, 8.65, color=PINK)
    arrow(ax, 5.0, 9.85, 5.0, 8.65, color=PINK)
    arrow(ax, 5.8, 9.85, 7.6, 8.65, color=PINK)

    # Orchestrator -> data
    arrow(ax, 2.0, 7.15, 2.0, 5.8, color=BLUE)
    arrow(ax, 2.6, 7.15, 4.5, 5.8, color=BLUE)
    arrow(ax, 2.7, 7.6, 7.0, 5.6, color=BLUE, dashed=True)

    # Review -> Gateway (scorecard + suggestions) feedback
    arrow(ax, 5.9, 8.65, 6.2, 9.85, color=BLUE, dashed=True, rad=-0.3,
          label="scorecard +\nsuggestions")

    # Title / caption
    ax.text(5, 13.85, "End-to-End Lesson Planning Workflow",
            ha="center", va="center", fontsize=13.5, fontweight="bold", color="#222222")

    # Legend
    ax.text(5, 4.2,
            "Solid arrows: request path   |   Dashed arrows: review / grounding / feedback",
            ha="center", va="center", fontsize=8, color=GREY, style="italic")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUTPUT, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    build()
