"""Render Figure 2: runtime service architecture and deployment topology.

Purple tier-band layout (matching the dissertation style) with left gutter labels
and architecture flows aligned to docs/architecture/app-servers-flow.md.

Output: docs/assets/figure2-arch.png
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, Rectangle

OUTPUT = Path(__file__).resolve().parents[2] / "docs" / "assets" / "figure2-arch.png"

PURPLE = "#6b4c9a"
PURPLE_DARK = "#4a3568"
GREY = "#4a4a4a"
GREEN = "#2e7d32"
PINK = "#9b3d6b"

BOX_FILL = "#ebe4f7"
TIER_A = "#e6dbf2"
TIER_B = "#f4eff9"
TIER_EDGE = "#cfc0e4"
GUTTER = 1.45
WIDTH = 11.0
CONTENT_L = GUTTER + 0.12
CONTENT_W = WIDTH - CONTENT_L - 0.35
CX = CONTENT_L + CONTENT_W / 2


def tier_band(ax, y, h, label, fill):
    ax.add_patch(
        Rectangle(
            (GUTTER, y - h / 2),
            WIDTH - GUTTER - 0.1,
            h,
            linewidth=0.9,
            edgecolor=TIER_EDGE,
            facecolor=fill,
            zorder=0,
        )
    )
    ax.text(
        GUTTER * 0.52,
        y,
        label,
        ha="center",
        va="center",
        fontsize=7.8,
        fontweight="bold",
        color=PURPLE_DARK,
        rotation=90,
        zorder=1,
    )


def box(ax, cx, cy, w, h, title, subtitle="", title_size=8.6, sub_size=6.6):
    patch = FancyBboxPatch(
        (cx - w / 2, cy - h / 2),
        w,
        h,
        boxstyle="round,pad=0.02,rounding_size=0.09",
        linewidth=1.35,
        edgecolor=PURPLE,
        facecolor=BOX_FILL,
        zorder=2,
    )
    ax.add_patch(patch)
    if subtitle:
        ax.text(
            cx, cy + h * 0.15, title,
            ha="center", va="center",
            fontsize=title_size, fontweight="bold", color=PURPLE_DARK, zorder=3,
        )
        ax.text(
            cx, cy - h * 0.22, subtitle,
            ha="center", va="center",
            fontsize=sub_size, color=GREY, zorder=3,
        )
    else:
        ax.text(
            cx, cy, title,
            ha="center", va="center",
            fontsize=title_size, fontweight="bold", color=PURPLE_DARK, zorder=3,
        )


def polyline(ax, points, color=GREY, dashed=False, lw=1.25, shrink_b=6):
    """Orthogonal route: plain lines between waypoints, one arrowhead on the last segment."""
    style = (0, (4, 3)) if dashed else "solid"
    for i in range(len(points) - 2):
        x1, y1 = points[i]
        x2, y2 = points[i + 1]
        ax.plot(
            [x1, x2], [y1, y2],
            color=color, linewidth=lw, linestyle=style,
            solid_capstyle="round", zorder=1,
        )
    x1, y1 = points[-2]
    x2, y2 = points[-1]
    ax.add_patch(
        FancyArrowPatch(
            (x1, y1),
            (x2, y2),
            arrowstyle="-|>",
            mutation_scale=11,
            linewidth=lw,
            color=color,
            linestyle=style,
            shrinkA=0,
            shrinkB=shrink_b,
            zorder=1,
        )
    )


def polyline_plain(ax, points, color=GREY, dashed=False, lw=1.25):
    """Draw route as plain lines only (no arrowheads)."""
    style = (0, (4, 3)) if dashed else "solid"
    for i in range(len(points) - 1):
        x1, y1 = points[i]
        x2, y2 = points[i + 1]
        ax.plot(
            [x1, x2], [y1, y2],
            color=color, linewidth=lw, linestyle=style,
            solid_capstyle="round", zorder=1,
        )


def arrow(ax, x1, y1, x2, y2, color=GREY, dashed=False, lw=1.25):
    ax.add_patch(
        FancyArrowPatch(
            (x1, y1),
            (x2, y2),
            arrowstyle="-|>",
            mutation_scale=10,
            linewidth=lw,
            color=color,
            linestyle=(0, (4, 3)) if dashed else "-",
            shrinkA=4,
            shrinkB=4,
            zorder=1,
        )
    )


def build():
    fig, ax = plt.subplots(figsize=(11.0, 10.2), dpi=240)
    ax.set_xlim(0, WIDTH)
    ax.set_ylim(0.1, 9.6)
    ax.axis("off")

    ax.text(
        CX,
        9.28,
        "Runtime Service Architecture and Deployment Topology",
        ha="center",
        va="center",
        fontsize=12.5,
        fontweight="bold",
        color="#1a1a1a",
    )

    # Tier centres (top → bottom).
    y_cli, h_cli = 8.35, 1.05
    y_gw, h_gw = 7.15, 0.92
    y_svc, h_svc = 5.95, 1.05
    y_inf, h_inf = 4.8, 0.88
    y_dat, h_dat = 3.55, 1.05
    y_off, h_off = 2.15, 0.95

    tier_band(ax, y_cli, h_cli, "Client Tier", TIER_A)
    tier_band(ax, y_gw, h_gw, "Gateway Tier", TIER_B)
    tier_band(ax, y_svc, h_svc, "Services Tier", TIER_A)
    tier_band(ax, y_inf, h_inf, "Inference Tier", TIER_B)
    tier_band(ax, y_dat, h_dat, "Data Tier (Local)", TIER_A)
    tier_band(ax, y_off, h_off, "Offline Pipeline", TIER_B)

    bh = 0.62
    bh_sm = 0.58
    bw = 2.05
    bw_sm = 1.85

    x_admin, x_teacher = CONTENT_L + 1.55, CONTENT_L + CONTENT_W - 1.55
    x_lo, x_re, x_vr = CONTENT_L + 1.55, CX, CONTENT_L + CONTENT_W - 1.55
    x_rag, x_db, x_bench = CONTENT_L + 2.05, CX, CONTENT_L + CONTENT_W - 2.05
    x_corpus, x_idx = CONTENT_L + 1.55, CONTENT_L + 3.75

    box(ax, x_admin, y_cli, bw, bh, "Admin Dashboard", "React + Vite  :5174")
    box(ax, x_teacher, y_cli, bw, bh, "Teacher Dashboard", "React + Vite  :5173")
    box(ax, CX, y_gw, CONTENT_W - 0.5, bh, "API Gateway", "Node.js + Express  :8000")
    box(ax, x_lo, y_svc, bw_sm, bh, "Lesson Orchestrator", ":8001")
    box(ax, x_re, y_svc, bw_sm, bh, "Review Engine", ":8002")
    box(ax, x_vr, y_svc, bw_sm, bh, "Voice Runtime", ":8003")
    box(ax, CX, y_inf, 2.6, bh, "Ollama (llama3.2)", ":11434")
    box(
        ax, x_rag, y_dat, bw, bh,
        "RAG Index", "data/processed/rag_index.json",
        title_size=8.0, sub_size=6.2,
    )
    box(
        ax, x_db, y_dat, bw, bh,
        "Conversation Store", "data/orchestrator.db",
        title_size=8.0, sub_size=6.2,
    )
    box(
        ax, x_bench, y_dat, bw, bh,
        "Benchmark Artefacts", "artifacts/benchmark-results/",
        title_size=7.6, sub_size=6.0,
    )
    box(
        ax, x_corpus, y_off, bw_sm, bh_sm,
        "Curriculum, Rubrics,\nTemplates", "data/curated/",
        title_size=7.4, sub_size=6.2,
    )
    box(ax, x_idx, y_off, bw_sm, bh_sm, "RAG Indexer", "make rag-index")

    cli_bot = y_cli - bh / 2
    gw_top, gw_bot = y_gw + bh / 2, y_gw - bh / 2
    svc_top, svc_bot = y_svc + bh / 2, y_svc - bh / 2
    inf_top, inf_bot = y_inf + bh / 2, y_inf - bh / 2
    dat_top, dat_bot = y_dat + bh / 2, y_dat - bh / 2
    off_top = y_off + bh_sm / 2
    rag_bus = dat_bot - 0.22

    # Clients → gateway.
    arrow(ax, x_admin, cli_bot, x_admin, gw_top, color=PURPLE)
    arrow(ax, x_teacher, cli_bot, x_teacher, gw_top, color=PURPLE)
    ax.text(
        (x_admin + CX) / 2, y_gw + 0.44,
        "/v1/admin/corpus/*",
        ha="center", va="center", fontsize=6.8, color=GREY, style="italic",
    )
    ax.text(
        (x_teacher + CX) / 2, y_gw + 0.44,
        "REST /v1/*",
        ha="center", va="center", fontsize=6.8, color=GREY, style="italic",
    )

    # Gateway → services.
    bus_y = gw_bot - 0.26
    polyline(ax, [(CX, gw_bot), (CX, bus_y), (x_lo, bus_y), (x_lo, svc_top)], color=PURPLE)
    polyline(ax, [(CX, bus_y), (x_re, bus_y), (x_re, svc_top)], color=PURPLE)
    polyline(ax, [(CX, bus_y), (x_vr, bus_y), (x_vr, svc_top)], color=PURPLE)

    # Orchestrator → RAG index (feeds shared bus, one arrow into box).
    polyline_plain(ax, [
        (x_lo - 0.35, svc_bot),
        (x_lo - 0.35, rag_bus),
        (x_rag, rag_bus),
    ], color=PURPLE)

    # Orchestrator → conversation store.
    polyline(ax, [
        (x_lo + 0.45, svc_bot),
        (x_lo + 0.45, inf_bot - 0.42),
        (x_db, inf_bot - 0.42),
        (x_db, dat_bot),
    ], color=PURPLE, shrink_b=0)

    # LLM inference — orchestrator + review only (voice uses faster-whisper locally).
    arrow(ax, x_lo, svc_bot, CX - 0.55, inf_top, color=GREEN, dashed=True)
    arrow(ax, x_re, svc_bot, CX + 0.55, inf_top, color=GREEN, dashed=True)
    ax.text(x_re + 0.55, (svc_bot + inf_top) / 2, "score plans",
            ha="left", va="center", fontsize=6.5, color=GREEN, style="italic")

    # Offline: corpus → indexer → shared RAG bus (one arrow into box).
    polyline(ax, [
        (x_corpus + bw_sm / 2, y_off),
        (x_idx - bw_sm / 2, y_off),
    ], color=GREY)
    polyline_plain(ax, [
        (x_idx, off_top),
        (x_idx, rag_bus),
        (x_rag, rag_bus),
    ], color=GREY)
    arrow(ax, x_rag, rag_bus, x_rag, dat_bot, color=PURPLE)

    # Admin reindex via gateway → indexer (enters top-centre).
    polyline(ax, [
        (x_admin, gw_bot),
        (x_admin - 0.72, gw_bot),
        (x_admin - 0.72, off_top + 0.12),
        (x_idx, off_top + 0.12),
        (x_idx, off_top),
    ], color=PINK, dashed=True, shrink_b=0)
    ax.text(x_admin - 0.72, (y_gw + y_off) / 2, "reindex",
            ha="center", va="center", fontsize=6.5, color=PINK, style="italic")

    # Gateway reads benchmark artefacts for reports (dashed).
    polyline(ax, [
        (x_bench, dat_top),
        (x_bench, inf_bot - 0.2),
        (WIDTH - 0.55, inf_bot - 0.2),
        (WIDTH - 0.55, y_gw),
        (CX + bw, y_gw),
    ], color=PINK, dashed=True)
    ax.text(WIDTH - 0.48, (y_gw + y_inf) / 2, "reports\nread",
            ha="left", va="center", fontsize=6.5, color=PINK, style="italic")

    ax.text(
        CX,
        0.62,
        "Deployment: fully containerized (Docker Compose) — gateway, 3 backends, "
        "both dashboards, and Ollama with RAG index memory caching",
        ha="center",
        va="center",
        fontsize=7.0,
        color=GREY,
    )
    ax.text(
        CX,
        0.36,
        "Solid arrows: runtime requests   |   Dashed arrows: LLM inference or artefact read",
        ha="center",
        va="center",
        fontsize=6.8,
        color=GREY,
        style="italic",
    )

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUTPUT, dpi=240, facecolor="white", bbox_inches="tight", pad_inches=0.45)
    plt.close(fig)
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    build()
