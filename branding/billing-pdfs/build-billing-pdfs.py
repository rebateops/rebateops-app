from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[2]
TMP_DIR = ROOT / "tmp" / "pdfs"
ASSET_DIR = ROOT / "founder-collateral" / "assets"
TMP_DIR.mkdir(parents=True, exist_ok=True)
ASSET_DIR.mkdir(parents=True, exist_ok=True)

BRAND_INK = colors.HexColor("#16202A")
BRAND_MUTED = colors.HexColor("#58626A")
BRAND_ACCENT = colors.HexColor("#E76A36")
BRAND_GREEN = colors.HexColor("#1F7064")
PANEL = colors.HexColor("#F6F0E6")
LINE = colors.HexColor("#D7CDC1")

BUSINESS = {
    "name": "RebateOps",
    "email": "hello@rebateops.co",
    "website": "rebateops.co",
    "descriptor": "Submission-readiness workflow for HVAC rebate paperwork",
}


def draw_header(pdf: canvas.Canvas, title: str, subtitle: str):
    pdf.setFillColor(PANEL)
    pdf.roundRect(0.75 * inch, 9.25 * inch, 7.0 * inch, 1.5 * inch, 18, fill=1, stroke=0)

    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 15)
    pdf.drawString(1.0 * inch, 10.35 * inch, BUSINESS["name"].upper())

    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica-Bold", 28)
    pdf.drawString(1.0 * inch, 9.92 * inch, title)

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 11)
    pdf.drawString(1.0 * inch, 9.55 * inch, subtitle)

    pdf.setFont("Helvetica", 10)
    pdf.drawRightString(7.5 * inch, 10.32 * inch, BUSINESS["descriptor"])
    pdf.drawRightString(7.5 * inch, 10.08 * inch, BUSINESS["website"])
    pdf.drawRightString(7.5 * inch, 9.86 * inch, BUSINESS["email"])


def draw_label_value(pdf: canvas.Canvas, x: float, y: float, label: str, value: str):
    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(x, y, label.upper())
    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica", 11)
    pdf.drawString(x, y - 14, value)


def draw_section_title(pdf: canvas.Canvas, x: float, y: float, title: str):
    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(x, y, title.upper())
    pdf.setStrokeColor(LINE)
    pdf.line(x, y - 6, 7.5 * inch, y - 6)


def draw_amount(pdf: canvas.Canvas, x: float, y: float, amount: str, label: str):
    pdf.setStrokeColor(BRAND_GREEN)
    pdf.setFillColor(colors.white)
    pdf.roundRect(x, y, 2.05 * inch, 1.2 * inch, 14, fill=1, stroke=1)
    pdf.setFillColor(BRAND_GREEN)
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(x + 16, y + 52, label.upper())
    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica-Bold", 24)
    pdf.drawString(x + 16, y + 20, amount)


def draw_line_items(pdf: canvas.Canvas, rows: list[tuple[str, str, str]], top_y: float):
    left = 1.0 * inch
    right = 7.5 * inch
    widths = [3.9 * inch, 1.1 * inch, 1.1 * inch]
    labels = ["Description", "Qty", "Amount"]

    pdf.setFillColor(PANEL)
    pdf.roundRect(left, top_y - 24, right - left, 26, 10, fill=1, stroke=0)

    cursor_x = left + 12
    for label, width in zip(labels, widths):
        pdf.setFillColor(BRAND_MUTED)
        pdf.setFont("Helvetica-Bold", 9)
        pdf.drawString(cursor_x, top_y - 14, label.upper())
        cursor_x += width

    y = top_y - 48
    for description, qty, amount in rows:
        pdf.setStrokeColor(LINE)
        pdf.line(left, y - 6, right, y - 6)
        cursor_x = left + 12
        pdf.setFillColor(BRAND_INK)
        pdf.setFont("Helvetica", 10.5)
        pdf.drawString(cursor_x, y + 4, description)
        cursor_x += widths[0]
        pdf.drawString(cursor_x, y + 4, qty)
        cursor_x += widths[1]
        pdf.drawRightString(right - 12, y + 4, amount)
        y -= 28
    return y


def draw_notes(pdf: canvas.Canvas, x: float, y: float, title: str, lines: list[str], height: float = 1.95 * inch):
    pdf.setFillColor(colors.white)
    pdf.setStrokeColor(LINE)
    pdf.roundRect(x, y - height, 3.25 * inch, height, 14, fill=1, stroke=1)
    pdf.setFillColor(BRAND_ACCENT)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(x + 14, y - 20, title.upper())
    pdf.setFillColor(BRAND_INK)
    pdf.setFont("Helvetica", 10)
    line_y = y - 42
    for line in lines:
        wrapped = simpleSplit(line, "Helvetica", 10, 3.25 * inch - 28)
        for wrapped_line in wrapped:
            pdf.drawString(x + 14, line_y, wrapped_line)
            line_y -= 16


def invoice_pdf(path: Path):
    pdf = canvas.Canvas(str(path), pagesize=letter)
    draw_header(
        pdf,
        "Founding Pilot Invoice",
        "Specimen billing format for the first RebateOps contractor pilot.",
    )

    draw_label_value(pdf, 1.0 * inch, 8.7 * inch, "Bill to", "Demo HVAC Contractor")
    draw_label_value(pdf, 3.3 * inch, 8.7 * inch, "Invoice number", "RO-INV-0001")
    draw_label_value(pdf, 5.3 * inch, 8.7 * inch, "Issue date", "April 6, 2026")
    draw_label_value(pdf, 1.0 * inch, 8.1 * inch, "Contact", "Office Operations Lead")
    draw_label_value(pdf, 3.3 * inch, 8.1 * inch, "Pilot window", "30 days")
    draw_label_value(pdf, 5.3 * inch, 8.1 * inch, "Due date", "Due on receipt")

    draw_section_title(pdf, 1.0 * inch, 6.65 * inch, "Included scope")
    draw_amount(pdf, 5.38 * inch, 6.25 * inch, "$1,500", "Total due")
    bottom_y = draw_line_items(
        pdf,
        [
            ("Founding pilot: up to 10 active jobs", "1", "$1,500"),
            ("Rebate packet review and blocker tracking", "-", "Included"),
            ("Missing-item chase support and upload requests", "-", "Included"),
            ("Draft correction and follow-up support", "-", "Included"),
        ],
        6.35 * inch,
    )

    draw_notes(
        pdf,
        1.0 * inch,
        bottom_y - 0.1 * inch,
        "Billing posture",
        [
            "Invoice against paperwork support and rebate packet review.",
            "Do not promise guaranteed approval or filing outcomes.",
            "Reply path stays with hello@rebateops.co.",
        ],
    )
    draw_notes(
        pdf,
        4.0 * inch,
        bottom_y - 0.1 * inch,
        "Next steps after payment",
        [
            "Confirm go-live checklist and active job count.",
            "Load the first packet or sample materials.",
            "Start the first office follow-up loop.",
        ],
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    footer = "Specimen format only. Align live Stripe invoice wording to the current pilot offer and safe-claims rules."
    pdf.drawString(1.0 * inch, 0.8 * inch, footer)
    pdf.save()


def receipt_pdf(path: Path):
    pdf = canvas.Canvas(str(path), pagesize=letter)
    draw_header(
        pdf,
        "Pilot Payment Receipt",
        "Specimen receipt format for a paid RebateOps founding pilot.",
    )

    draw_label_value(pdf, 1.0 * inch, 8.7 * inch, "Received from", "Demo HVAC Contractor")
    draw_label_value(pdf, 3.3 * inch, 8.7 * inch, "Receipt number", "RO-RCT-0001")
    draw_label_value(pdf, 5.3 * inch, 8.7 * inch, "Payment date", "April 6, 2026")
    draw_label_value(pdf, 1.0 * inch, 8.1 * inch, "Payment method", "Card via Stripe")
    draw_label_value(pdf, 3.3 * inch, 8.1 * inch, "Invoice", "RO-INV-0001")
    draw_label_value(pdf, 5.3 * inch, 8.1 * inch, "Status", "Paid in full")

    draw_section_title(pdf, 1.0 * inch, 6.65 * inch, "What this payment starts")
    draw_amount(pdf, 5.38 * inch, 6.25 * inch, "$1,500", "Amount received")
    bottom_y = draw_line_items(
        pdf,
        [
            ("30-day founding pilot access", "1", "Started"),
            ("Up to 10 active jobs under review", "-", "Included"),
            ("Packet review and blocker support", "-", "Included"),
            ("Office follow-up operating rhythm", "-", "Included"),
        ],
        6.35 * inch,
    )

    draw_notes(
        pdf,
        1.0 * inch,
        bottom_y - 0.1 * inch,
        "Operator handoff",
        [
            "Move directly into the go-live checklist.",
            "Confirm the first packet or sample-doc lane.",
            "Keep reply and invoice contact at hello@rebateops.co.",
        ],
    )
    draw_notes(
        pdf,
        4.0 * inch,
        bottom_y - 0.1 * inch,
        "Safe language reminder",
        [
            "Payment confirms paperwork support and rebate packet review.",
            "It does not guarantee approval, timing, or recovery.",
            "Keep all post-payment copy aligned with the pilot offer.",
        ],
    )

    pdf.setFillColor(BRAND_MUTED)
    pdf.setFont("Helvetica", 9)
    footer = "Specimen format only. Live Stripe receipts should keep the same sender, descriptor, and scope language."
    pdf.drawString(1.0 * inch, 0.8 * inch, footer)
    pdf.save()


def build():
    invoice_path = ASSET_DIR / "RebateOps-Founding-Pilot-Invoice-Specimen.pdf"
    receipt_path = ASSET_DIR / "RebateOps-Founding-Pilot-Receipt-Specimen.pdf"
    invoice_pdf(invoice_path)
    receipt_pdf(receipt_path)
    print(f"Wrote {invoice_path}")
    print(f"Wrote {receipt_path}")


if __name__ == "__main__":
    build()
