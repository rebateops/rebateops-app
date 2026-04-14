from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "marketing-site" / "assets"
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
    pdf.roundRect(0.72 * inch, 9.12 * inch, 7.06 * inch, 1.5 * inch, 18, fill=1, stroke=0)

    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(0.98 * inch, 10.25 * inch, BUSINESS["name"].upper())

    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica-Bold", 26)
    pdf.drawString(0.98 * inch, 9.82 * inch, title)

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 11)
    pdf.drawString(0.98 * inch, 9.50 * inch, subtitle)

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
        "Founding Pilot",
        "A bounded 30-day pilot for HVAC offices that need cleaner rebate packets and tighter follow-up.",
        "Page 1",
    )

    draw_section_title(pdf, 0.98 * inch, 8.45 * inch, "What the pilot is for")
    draw_paragraph(
        pdf,
        "RebateOps is built for the point where the install is real but the paperwork is still scattered, blocked, or missing the last few items needed for review. The pilot keeps the next blocker visible so the office can move faster without overclaiming what has been filed or approved.",
        1.02 * inch,
        8.12 * inch,
        6.25 * inch,
    )

    draw_card(
        pdf,
        1.0 * inch,
        6.62 * inch,
        3.12 * inch,
        1.45 * inch,
        "Pilot terms",
        "Indicative fee: $1,500",
        "30 days, up to 10 active jobs, one designated primary office contact, and a weekly operating review.",
    )
    draw_card(
        pdf,
        4.38 * inch,
        6.62 * inch,
        3.12 * inch,
        1.45 * inch,
        "Free first step",
        "Start with 2 redacted packet examples",
        "Most teams start with one approved packet and one rejected or corrected packet before deciding whether the paid pilot makes sense.",
    )

    draw_section_title(pdf, 0.98 * inch, 4.72 * inch, "Included in the pilot")
    draw_bullets(
        pdf,
        [
            "Structured intake for packet cleanup and review.",
            "Packet review support and blocker tracking.",
            "Missing-item chase support and upload requests.",
            "Draft follow-up and correction responses.",
            "A cleaner office rhythm around packet prep and next actions.",
        ],
        1.02 * inch,
        4.42 * inch,
        6.2 * inch,
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(
        1.0 * inch,
        0.78 * inch,
        "Final price, scope, and terms are confirmed in the signed pilot agreement.",
    )


def scope_page(pdf: canvas.Canvas):
    draw_header(
        pdf,
        "Scope And Boundaries",
        "What the founding pilot supports, and what it does not claim.",
        "Page 2",
    )

    draw_section_title(pdf, 1.0 * inch, 8.35 * inch, "What success should feel like")
    draw_bullets(
        pdf,
        [
            "The office can see what is missing and what still blocks packet review.",
            "Follow-up requests are narrower, clearer, and easier to send.",
            "Packet correction loops start earlier instead of surfacing late.",
            "Contractor and office teams have a cleaner view of what comes next.",
        ],
        1.04 * inch,
        8.05 * inch,
        6.2 * inch,
    )

    draw_section_title(pdf, 1.0 * inch, 5.55 * inch, "Boundaries that stay in place")
    draw_card(
        pdf,
        1.0 * inch,
        5.18 * inch,
        3.12 * inch,
        1.52 * inch,
        "Claims boundary",
        "No risky promises",
        "RebateOps does not guarantee approval, guarantee submission timing, or promise autonomous filing.",
    )
    draw_card(
        pdf,
        4.38 * inch,
        5.18 * inch,
        3.12 * inch,
        1.52 * inch,
        "Data handling",
        "Redacted first, authorized if needed",
        "Start with redacted packet examples. If live work needs unredacted files, explicit authorization and a data-processing agreement come first.",
    )

    draw_section_title(pdf, 1.0 * inch, 3.12 * inch, "Next step")
    draw_paragraph(
        pdf,
        "Email hello@rebateops.co to ask for a pilot conversation or start with a free review using 2 redacted packet examples. Cameron Sprenger replies directly and keeps the first conversation focused on fit, paperwork friction, and the right next step.",
        1.04 * inch,
        2.82 * inch,
        6.2 * inch,
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(
        1.0 * inch,
        0.78 * inch,
        f"For pilot questions or packet review: {BUSINESS['email']}  •  https://{BUSINESS['website']}/pilot-offer/",
    )


def build():
    output_path = ASSET_DIR / "RebateOps-Founding-Pilot.pdf"
    pdf = canvas.Canvas(str(output_path), pagesize=letter)
    pdf.setTitle("RebateOps Founding Pilot")
    pdf.setAuthor("RebateOps")
    pdf.setSubject("RebateOps founding pilot offer")

    cover_page(pdf)
    pdf.showPage()
    scope_page(pdf)
    pdf.save()
    print(f"Wrote {output_path}")


if __name__ == "__main__":
    build()
