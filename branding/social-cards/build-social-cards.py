from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "marketing-site" / "assets"
ASSET_DIR.mkdir(parents=True, exist_ok=True)

WIDTH = 1200
HEIGHT = 630
BG = (251, 243, 232)
INK = (17, 34, 44)
MUTED = (91, 104, 114)
ACCENT = (227, 106, 47)
GREEN = (31, 112, 100)
PANEL = (246, 240, 230)
GOLD = (185, 142, 75)


def load_font(size: int, bold: bool = False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial Bold.ttf" if bold else "/Library/Fonts/Arial.ttf",
    ]

    for candidate in candidates:
        path = Path(candidate)
        if path.exists():
            return ImageFont.truetype(str(path), size=size)

    return ImageFont.load_default()


FONT_SMALL = load_font(28, bold=True)
FONT_BODY = load_font(30)
FONT_LABEL = load_font(24, bold=True)


def wrap(text: str, font: ImageFont.FreeTypeFont, width: int):
    words = text.split()
    lines = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        if font.getlength(candidate) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_card(name: str, eyebrow: str, title: str, detail: str, label: str):
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)

    draw.rounded_rectangle((50, 38, 1150, 592), radius=36, fill=(255, 251, 245), outline=(227, 220, 210), width=2)
    draw.rounded_rectangle((82, 72, 1118, 206), radius=30, fill=PANEL)
    draw.rounded_rectangle((850, 368, 1090, 520), radius=28, outline=GREEN, width=3)

    draw.text((104, 98), "REBATEOPS", font=FONT_SMALL, fill=ACCENT)
    draw.text((104, 145), eyebrow, font=FONT_LABEL, fill=GREEN)

    head_font = load_font(74, bold=True)
    title_lines = wrap(title, head_font, 700)
    for size in [74, 68, 62, 56, 52, 48]:
        candidate_font = load_font(size, bold=True)
        candidate_lines = wrap(title, candidate_font, 700)
        candidate_height = len(candidate_lines) * (candidate_font.size + 12)
        if len(candidate_lines) <= 4 and candidate_height <= 250:
            head_font = candidate_font
            title_lines = candidate_lines
            break

    line_height = head_font.size + 12
    y = 236
    for line in title_lines:
        draw.text((104, y), line, font=head_font, fill=INK)
        y += line_height

    body_y = y + 18
    for line in wrap(detail, FONT_BODY, 700):
        draw.text((104, body_y), line, font=FONT_BODY, fill=MUTED)
        body_y += 38

    draw.text((884, 398), label.upper(), font=FONT_LABEL, fill=GREEN)
    draw.text((884, 440), "rebateops.co", font=FONT_BODY, fill=INK)
    draw.text((884, 484), "hello@rebateops.co", font=FONT_SMALL, fill=MUTED)

    draw.line((104, 566, 820, 566), fill=GOLD, width=3)
    draw.text((104, 580), "Paperwork support for HVAC rebate contractors", font=FONT_SMALL, fill=MUTED)

    image.save(ASSET_DIR / name)
    print(f"Wrote {ASSET_DIR / name}")


def build():
    draw_card(
        "og-home.png",
        "Field-to-office paperwork support",
        "Cleaner rebate packets for HVAC offices.",
        "Prepare cleaner packets, chase missing documents faster, and keep the next office action clear.",
        "Website",
    )
    draw_card(
        "og-pilot-offer.png",
        "Founding pilot",
        "$1,500 for 30 days of rebate packet review.",
        "A focused pilot for up to 10 active jobs, centered on missing-item chase and cleaner packet prep.",
        "Pilot offer",
    )
    draw_card(
        "og-proof.png",
        "Free review",
        "Visible blockers and next actions without overclaiming automation.",
        "Show what the office gets back from a free packet review before you commit to a pilot.",
        "Proof",
    )
    draw_card(
        "og-billing-kit.png",
        "Billing kit",
        "Keep billing touchpoints aligned with the live offer.",
        "Use branded specimen assets so payment touchpoints feel as disciplined as the pitch.",
        "Billing",
    )
    draw_card(
        "og-press-kit.png",
        "Press kit",
        "One clean brand reference for partners and platforms.",
        "Use the logos, boilerplate, quick facts, and founder contact path from one branded source.",
        "Press kit",
    )


if __name__ == "__main__":
    build()
