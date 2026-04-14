from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[2]
TMP_DIR = ROOT / "tmp" / "pdfs"
ASSET_DIR = ROOT / "marketing-site" / "assets"
TMP_DIR.mkdir(parents=True, exist_ok=True)
ASSET_DIR.mkdir(parents=True, exist_ok=True)

BRAND_INK = colors.HexColor("#16202A")
BRAND_MUTED = colors.HexColor("#58626A")
BRAND_ACCENT = colors.HexColor("#E76A36")
BRAND_GREEN = colors.HexColor("#1F7064")
PAPER = colors.HexColor("#FBF3E8")
PANEL = colors.HexColor("#F6F0E6")
LINE = colors.HexColor("#D7CDC1")

BUSINESS = {
    "name": "RebateOps",
    "email": "hello@rebateops.co",
    "website": "rebateops.co",
    "descriptor": "Paperwork support for HVAC rebate contractors",
}


def draw_page_frame(pdf: canvas.Canvas):
    pdf.setFillColor(PAPER)
    pdf.rect(0, 0, 8.5 * inch, 11 * inch, fill=1, stroke=0)


def draw_header(pdf: canvas.Canvas, title: str, subtitle: str, page_label: str):
    draw_page_frame(pdf)
    pdf.setFillColor(PANEL)
    pdf.roundRect(0.72 * inch, 9.15 * inch, 7.06 * inch, 1.45 * inch, 18, fill=1, stroke=0)

    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(0.98 * inch, 10.25 * inch, BUSINESS["name"].upper())

    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica-Bold", 26)
    pdf.drawString(0.98 * inch, 9.84 * inch, title)

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 11)
    pdf.drawString(0.98 * inch, 9.52 * inch, subtitle)

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9.5)
    pdf.drawRightString(7.46 * inch, 10.22 * inch, BUSINESS["descriptor"])
    pdf.drawRightString(7.46 * inch, 10.00 * inch, BUSINESS["website"])
    pdf.drawRightString(7.46 * inch, 9.78 * inch, BUSINESS["email"])
    pdf.drawRightString(7.46 * inch, 9.40 * inch, page_label)


def draw_section_title(pdf: canvas.Canvas, x: float, y: float, title: str):
    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(x, y, title.upper())
    pdf.setStrokeColor(LINE)
    pdf.line(x, y - 6, 7.5 * inch, y - 6)


def draw_paragraph(
    pdf: canvas.Canvas,
    text: str,
    x: float,
    y: float,
    width: float,
    font_name: str = "Helvetica",
    font_size: float = 11,
    line_height: float = 15,
    color=BRAND_INK,
):
    pdf.setFillColor(color)
    pdf.setFont(font_name, font_size)
    cursor_y = y
    for line in simpleSplit(text, font_name, font_size, width):
        pdf.drawString(x, cursor_y, line)
        cursor_y -= line_height
    return cursor_y


def draw_bullets(pdf: canvas.Canvas, items: list[str], x: float, y: float, width: float):
    cursor_y = y
    for item in items:
        wrapped = simpleSplit(item, "Helvetica", 10.5, width - 14)
        pdf.setFillColor(BRAND_GREEN)
        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(x, cursor_y, "•")
        pdf.setFillColor(BRAND_INK)
        pdf.setFont("Helvetica", 10.5)
        line_y = cursor_y
        for line in wrapped:
            pdf.drawString(x + 14, line_y, line)
            line_y -= 14
        cursor_y = line_y - 4
    return cursor_y


def draw_card(pdf: canvas.Canvas, x: float, y_top: float, width: float, height: float, eyebrow: str, title: str, body: str):
    pdf.setFillColor(colors.white)
    pdf.setStrokeColor(LINE)
    pdf.roundRect(x, y_top - height, width, height, 14, fill=1, stroke=1)
    pdf.setFillColor(BRAND_GREEN)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(x + 14, y_top - 20, eyebrow.upper())
    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(x + 14, y_top - 42, title)
    draw_paragraph(pdf, body, x + 14, y_top - 62, width - 28, font_size=10.5, line_height=14)


def cover_page(pdf: canvas.Canvas):
    draw_header(
        pdf,
        "Proof Overview",
        "A contractor-facing summary of what RebateOps can already show clearly today.",
        "Page 1",
    )

    draw_section_title(pdf, 0.98 * inch, 8.45 * inch, "What this proof covers")
    draw_bullets(
        pdf,
        [
            "Visible blockers and next actions before anything is represented as filed or approved.",
            "Cleaner missing-document requests and status surfaces that reduce office confusion.",
            "Packet and workflow language that stays inside safe claims boundaries.",
        ],
        1.02 * inch,
        8.16 * inch,
        6.2 * inch,
    )

    draw_section_title(pdf, 0.98 * inch, 6.42 * inch, "What the product can already prove")
    draw_card(
        pdf,
        1.0 * inch,
        6.08 * inch,
        3.12 * inch,
        1.38 * inch,
        "Visible blockers",
        "Show the next missing item",
        "RebateOps keeps the next blocker, missing document, and owner-visible follow-up in one place instead of scattered across inboxes and notes.",
    )
    draw_card(
        pdf,
        4.38 * inch,
        6.08 * inch,
        3.12 * inch,
        1.38 * inch,
        "Cleaner requests",
        "Narrow each ask",
        "The workflow can turn packet friction into one clear request instead of a vague back-office checklist.",
    )
    draw_card(
        pdf,
        1.0 * inch,
        4.38 * inch,
        3.12 * inch,
        1.38 * inch,
        "Cleaner packets",
        "Prepare before filing",
        "The system helps teams organize, review, and draft toward a cleaner packet before anyone overclaims filing outcomes.",
    )
    draw_card(
        pdf,
        4.38 * inch,
        4.38 * inch,
        3.12 * inch,
        1.38 * inch,
        "Human-guided",
        "Assist without overclaiming",
        "RebateOps drafts, tracks, and assists. It does not promise approval, fixed timing, or autonomous filing.",
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(
        1.0 * inch,
        0.78 * inch,
        "This overview is meant to clarify what RebateOps supports today without stretching into program or approval claims.",
    )


def sample_views_page(pdf: canvas.Canvas):
    draw_header(
        pdf,
        "Sample Views",
        "These are the three surfaces most useful when explaining how the workflow works.",
        "Page 2",
    )

    sections = [
        (
            "Status view",
            "A read-only contractor-facing status page can show packet progress, recent coordination, and blocker context without dropping the contractor into an internal ops system.",
            [
                "Useful for showing what is still missing.",
                "Keeps recent follow-up visible.",
                "Provides a cleaner trust surface than a spreadsheet or email thread.",
            ],
        ),
        (
            "Missing-document request",
            "The workflow can package one focused request for a missing item so the next ask is concrete, easy to reply to, and clearly tied to packet progress.",
            [
                "Reduces vague back-and-forth.",
                "Supports homeowner, tech, or office follow-up.",
                "Keeps the next action narrow and operational.",
            ],
        ),
        (
            "Structured proof overview",
            "A concise summary like this one makes the workflow easier to explain and keeps the conversation aligned with what the system can support today.",
            [
                "Useful after an intro call or email exchange.",
                "Reinforces blocker visibility and cleaner packet prep.",
                "Avoids risky claims about approvals or end-to-end filing.",
            ],
        ),
    ]

    top = 8.25 * inch
    for title, body, bullets in sections:
        draw_section_title(pdf, 1.0 * inch, top, title)
        after_body = draw_paragraph(pdf, body, 1.04 * inch, top - 24, 6.0 * inch)
        after_bullets = draw_bullets(pdf, bullets, 1.08 * inch, after_body - 8, 6.0 * inch)
        top = after_bullets - 0.32 * inch

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(
        1.0 * inch,
        0.78 * inch,
        "Public proof on rebateops.co stays inside claims-safe boundaries until live customer proof is available.",
    )


def boundaries_page(pdf: canvas.Canvas):
    draw_header(
        pdf,
        "Claims Boundary",
        "Trust goes up when the language stays exact about what the workflow does and does not do.",
        "Page 3",
    )

    draw_section_title(pdf, 1.0 * inch, 8.35 * inch, "Language RebateOps can use")
    draw_bullets(
        pdf,
        [
            "Prepare cleaner packets.",
            "Track blockers and next actions.",
            "Collect missing documents.",
            "Draft follow-up and correction responses.",
            "Assist office teams with packet prep and review.",
        ],
        1.04 * inch,
        8.04 * inch,
        3.0 * inch,
    )

    draw_section_title(pdf, 4.42 * inch, 8.35 * inch, "Language RebateOps should avoid")
    draw_bullets(
        pdf,
        [
            "Guarantee approval.",
            "Guarantee submission timing.",
            "Promise autonomous filing.",
            "Promise rebate recovery outcomes.",
            "Imply the human review step disappears.",
        ],
        4.46 * inch,
        8.04 * inch,
        3.0 * inch,
    )

    draw_section_title(pdf, 1.0 * inch, 5.88 * inch, "Why this matters in a first pilot")
    draw_paragraph(
        pdf,
        "The strongest early proof story is not that everything is automated. It is that the office gets a clearer operating rhythm around packet prep, missing paperwork, and the next blocker.",
        1.04 * inch,
        5.58 * inch,
        6.1 * inch,
    )
    draw_paragraph(
        pdf,
        "That lets RebateOps be both more credible and more useful in a first pilot conversation.",
        1.04 * inch,
        5.00 * inch,
        6.1 * inch,
    )

    draw_card(
        pdf,
        1.0 * inch,
        4.18 * inch,
        6.5 * inch,
        1.36 * inch,
        "Best use",
        "A follow-up proof summary",
        "Use this PDF after an intro conversation, alongside the pilot offer or sample status page, to show how RebateOps frames proof without stretching into risky claims.",
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(
        1.0 * inch,
        0.78 * inch,
        f"For live questions or pilot follow-up: {BUSINESS['email']}  •  https://{BUSINESS['website']}",
    )


def build():
    output_path = ASSET_DIR / "RebateOps-Proof-Overview.pdf"
    pdf = canvas.Canvas(str(output_path), pagesize=letter)
    pdf.setTitle("RebateOps Proof Overview")
    pdf.setAuthor("RebateOps")
    pdf.setSubject("Claims-safe proof overview for early pilot conversations")

    cover_page(pdf)
    pdf.showPage()
    sample_views_page(pdf)
    pdf.showPage()
    boundaries_page(pdf)
    pdf.save()
    print(f"Wrote {output_path}")


if __name__ == "__main__":
    build()
