#!/usr/bin/env python3

import json
import sys
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def build_lines(payload):
    job = payload["job"]
    missing_items = job.get("missingItems", [])
    communications = job.get("communications", [])[-5:]
    checklist = job.get("checklist", [])
    notes = job.get("notes", [])

    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph("RebateOps Packet Summary", styles["Title"]))
    story.append(Spacer(1, 12))
    story.append(
        Paragraph(
            f"{job['customer']} | {job['contractor']} | {job['packetTarget']}",
            styles["Heading2"],
        )
    )
    story.append(Spacer(1, 12))

    overview = [
        ["Job ID", job["id"]],
        ["City", job["city"]],
        ["Status", job["status"].replace("_", " ")],
        ["Readiness", f"{job['readinessScore']}%"],
        ["Due window", job["dueWindow"]],
        ["Equipment", job["equipment"]],
        ["Blocker", job["blocker"]],
        ["Exported", payload["exportedAt"]],
    ]
    table = Table(overview, colWidths=[120, 360])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eef2f5")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#10161f")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d3dae2")),
                ("PADDING", (0, 0), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Checklist", styles["Heading3"]))
    checklist_rows = [[item["label"], "Done" if item["done"] else "Open"] for item in checklist]
    if not checklist_rows:
      checklist_rows = [["No checklist items", ""]]
    checklist_table = Table(checklist_rows, colWidths=[380, 100])
    checklist_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d3dae2")),
                ("PADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(checklist_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Missing Items", styles["Heading3"]))
    if missing_items:
        for item in missing_items:
            story.append(
                Paragraph(
                    f"{item['label']} ({item['owner']} / {item['severity']}): {item['note']}",
                    styles["BodyText"],
                )
            )
            story.append(Spacer(1, 6))
    else:
        story.append(Paragraph("No missing items remain.", styles["BodyText"]))
    story.append(Spacer(1, 16))

    story.append(Paragraph("Recent Communications", styles["Heading3"]))
    if communications:
        for entry in communications:
            summary = entry.get("subject") or entry["summary"]
            story.append(
                Paragraph(
                    f"{entry['direction']} {entry['channel']} to {entry['contact']} ({entry.get('sendState', 'logged')}): {summary}",
                    styles["BodyText"],
                )
            )
            story.append(Spacer(1, 6))
    else:
        story.append(Paragraph("No communication logged yet.", styles["BodyText"]))
    story.append(Spacer(1, 16))

    if notes:
        story.append(Paragraph("Operator Notes", styles["Heading3"]))
        for note in notes:
            story.append(Paragraph(note, styles["BodyText"]))
            story.append(Spacer(1, 6))

    return story


def main():
    if len(sys.argv) != 3:
        raise SystemExit("Usage: generate-packet-pdf.py <output-path> <payload-json>")

    output_path = Path(sys.argv[1])
    payload_path = Path(sys.argv[2])
    payload = json.loads(payload_path.read_text())

    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(output_path), pagesize=letter, rightMargin=42, leftMargin=42)
    story = build_lines(payload)
    doc.build(story)


if __name__ == "__main__":
    main()
