"""Build the free G1 practice sheet PDF from the approved question bank.

Usage: python scripts/g1_build_pdf.py
Requires: reportlab, PyMuPDF (fitz). Output: public/g1/g1-practice-sheet.pdf

Selection is deterministic: follow the mock blueprint topic counts and take
evenly spaced questions from each topic's id-sorted list. No question text is
altered.
"""
import io
import json
import random
from pathlib import Path
from urllib.parse import quote

import fitz
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (Image, KeepTogether, PageBreak, Paragraph,
                                SimpleDocTemplate, Spacer, Table, TableStyle)
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "g1"
SIGNS = ROOT / "public" / "g1" / "signs"
OUT = ROOT / "public" / "g1" / "g1-practice-sheet.pdf"

questions = json.loads((DATA / "questions.json").read_text(encoding="utf-8"))
signs = {s["id"]: s for s in json.loads((DATA / "signs.json").read_text(encoding="utf-8"))}
blueprint = json.loads((DATA / "blueprint.json").read_text(encoding="utf-8"))
manifest = json.loads((DATA / "manifest.json").read_text(encoding="utf-8"))

install_cfg = json.loads((ROOT / "src" / "lib" / "g1-install.json").read_text(encoding="utf-8"))
_c = install_cfg["campaigns"]["pdf"]
INSTALL_URL = install_cfg["playBase"] + "&referrer=" + quote(
    f"utm_source={_c['source']}&utm_medium={_c['medium']}&utm_campaign={_c['campaign']}", safe="")
APP_NAME = install_cfg["appName"]
REPORT_EMAIL = install_cfg["reportEmail"]
PLATFORM = install_cfg["platformLabel"]


def select():
    chosen = []
    for section in ("rules", "signs"):
        for topic in blueprint["sections"][section]["topics"]:
            pool = sorted(
                (q for q in questions if q["topicId"] == topic["topicId"]),
                key=lambda q: q["id"],
            )
            n = topic["count"]
            chosen += [pool[i * len(pool) // n] for i in range(n)]
    # Source order skews toward b; reorder choices with a seed per question id so the key is not guessable.
    for q in chosen:
        q["choices"] = random.Random(q["id"]).sample(q["choices"], len(q["choices"]))
    return chosen


selected = select()
assert len(selected) == 40 and len({q["id"] for q in selected}) == 40

INK = colors.HexColor("#1a1a1a")
MUTED = colors.HexColor("#555555")
ACCENT = colors.HexColor("#b45309")
base = ParagraphStyle("base", fontName="Helvetica", fontSize=10.5, leading=14, textColor=INK)
small = ParagraphStyle("small", parent=base, fontSize=8.5, leading=11.5, textColor=MUTED)
h1 = ParagraphStyle("h1", parent=base, fontName="Helvetica-Bold", fontSize=22, leading=26, spaceAfter=6)
h2 = ParagraphStyle("h2", parent=base, fontName="Helvetica-Bold", fontSize=14, leading=18,
                    textColor=ACCENT, spaceBefore=10, spaceAfter=6)
qstyle = ParagraphStyle("q", parent=base, fontName="Helvetica-Bold", spaceAfter=4)
choice = ParagraphStyle("c", parent=base, leftIndent=18, firstLineIndent=-18, spaceAfter=2)
ans = ParagraphStyle("a", parent=base, fontSize=9.5, leading=12.5, spaceAfter=1)


def sign_image(sign_id):
    svg = SIGNS / Path(signs[sign_id]["svgPath"]).name
    page = fitz.open(str(svg))[0]
    scale = 220 / max(page.rect.width, page.rect.height)
    png = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False).tobytes("png")
    ratio = page.rect.width / page.rect.height
    h = 1.15 * inch
    return Image(io.BytesIO(png), width=h * ratio, height=h, hAlign="LEFT")


def p(text, style=base):
    return Paragraph(escape(text), style)


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    text = f"{PLATFORM} app: {APP_NAME} on Google Play  |  amrita-labs.com/g1"
    canvas.drawString(0.75 * inch, 0.5 * inch, text)
    canvas.linkURL(INSTALL_URL, (0.75 * inch, 0.45 * inch,
                                 0.75 * inch + canvas.stringWidth(text, "Helvetica", 8), 0.62 * inch))
    canvas.drawString(0.75 * inch, 0.36 * inch, "Amrita Labs  |  Unofficial study aid")
    canvas.drawRightString(letter[0] - 0.75 * inch, 0.5 * inch, f"Page {doc.page}")
    canvas.restoreState()


def qr(size):
    widget = QrCodeWidget(INSTALL_URL)
    x0, y0, x1, y1 = widget.getBounds()
    d = Drawing(size, size, transform=[size / (x1 - x0), 0, 0, size / (y1 - y0), 0, 0])
    d.add(widget)
    return d


def report_line(q):
    subject = f"G1 PDF: wrong answer report {q['id']} (v{manifest['contentVersion']})"
    body = (f"Question ID: {q['id']}\nContent version: {manifest['contentVersion']}\n"
            f"Handbook section: {q['source']['section']}\nSource: {q['source']['url']}\n"
            f"Printed as: G1 practice sheet\n\nWhat is wrong (and a handbook reference if you have one):\n")
    href = f"mailto:{REPORT_EMAIL}?subject={quote(subject, safe='')}&body={quote(body, safe='')}"
    return Paragraph(
        f"Wrong answer? <a href=\"{escape(href)}\" color=\"#1a56c4\">Report {escape(q['id'])}</a> "
        f"to {REPORT_EMAIL} (content v{escape(manifest['contentVersion'])}).", small)


def install_block():
    link = ParagraphStyle("lnk", parent=base, textColor=colors.HexColor("#1a56c4"))
    text = [
        Paragraph(f"Get the {escape(PLATFORM)} app", ParagraphStyle("ih", parent=h2, spaceBefore=0)),
        Paragraph(f"Keep practising on your phone with {escape(APP_NAME)} on Google Play. "
                  f"Available for {escape(PLATFORM)} only. Scan the code, tap "
                  f"<a href=\"{escape(INSTALL_URL)}\">Get it on Google Play</a>, or visit "
                  f"<a href=\"https://amrita-labs.com/g1/\">amrita-labs.com/g1</a>.", link),
    ]
    t = Table([[qr(1.3 * inch), text]], colWidths=[1.5 * inch, None])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#f5b800")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    return t


story = [
    p("Ontario G1 practice sheet", h1),
    p("40 practice questions: 20 Rules and 20 Signs, with an answer key and handbook sources.", base),
    Spacer(1, 8),
    p("How to use it", h2),
    p("Answer every question before you look at the answer key. Score each part out of 20 (the G1 Practice "
      "mock uses 16 of 20 per part as its pass mark), then review the handbook section listed beside each "
      "answer you missed.", base),
    Spacer(1, 6),
    p(f"Think an answer is wrong? Email {REPORT_EMAIL} with the question ID printed under each answer in "
      f"the answer key (for example {selected[0]['id']}) and content version {manifest['contentVersion']}. "
      f"Include the handbook page you checked if you can.", base),
    Spacer(1, 6),
    p("This sheet is an independent study aid by Amrita Labs. It is not affiliated with the Government of "
      "Ontario, the Ministry of Transportation, ServiceOntario, or DriveTest. Rules can change: check the "
      "current Official MTO Driver's Handbook on ontario.ca before your test.", small),
    Spacer(1, 6),
    p(f"Questions come from the approved G1 Practice question bank, content version "
      f"{manifest['contentVersion']}. Sign artwork is Ontario Traffic Manual artwork in the public domain "
      f"(Wikimedia Commons); see the answer key for each sign's code.", small),
    Spacer(1, 14),
    install_block(),
]

for section, title in (("rules", "Part 1: Rules (questions 1 to 20)"), ("signs", "Part 2: Signs (questions 21 to 40)")):
    story += [PageBreak(), p(title, h2)]
    for number, q in enumerate(selected, 1):
        if q["section"] != section:
            continue
        block = [p(f"{number}. {q['prompt']}", qstyle)]
        if q.get("signId"):
            block.append(sign_image(q["signId"]))
            block.append(Spacer(1, 4))
        for c in q["choices"]:
            block.append(p(f"{c['id'].upper()}.  {c['text']}", choice))
        block.append(Spacer(1, 9))
        story.append(KeepTogether(block))

story += [PageBreak(), p("Answer key, explanations and sources", h1),
          Paragraph(f"Get the {escape(PLATFORM)} app: <a href=\"{escape(INSTALL_URL)}\" color=\"#1a56c4\">{escape(APP_NAME)} on Google Play</a> "
                    f"(<a href=\"https://amrita-labs.com/g1/\" color=\"#1a56c4\">amrita-labs.com/g1</a>).", small), Spacer(1, 6)]
for number, q in enumerate(selected, 1):
    correct = next(c for c in q["choices"] if c["id"] == q["correctChoiceId"])
    src = q["source"]
    lines = [
        p(f"{number}. Answer {q['correctChoiceId'].upper()}: {correct['text']}", ParagraphStyle(
            "ak", parent=ans, fontName="Helvetica-Bold")),
        p(q["explanation"], ans),
        p(f"Source: {src['section']} ({src['url']}), handbook edition {src['edition']}.", small),
    ]
    if q.get("signId"):
        art = signs[q["signId"]]["artwork"]
        lines.append(p(f"Sign artwork: Ontario Traffic Manual {art['otmCode']}, public domain.", small))
    lines.append(report_line(q))
    lines.append(Spacer(1, 7))
    story.append(KeepTogether(lines))

story += [Spacer(1, 10), KeepTogether([install_block()])]
doc = SimpleDocTemplate(
    str(OUT), pagesize=letter, leftMargin=0.75 * inch, rightMargin=0.75 * inch,
    topMargin=0.75 * inch, bottomMargin=0.8 * inch,
    title="Ontario G1 practice sheet - 40 questions with answers and sources",
    author="Amrita Labs", subject="G1 practice sheet", creator="Amrita Labs",
)
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
print("ids:", ",".join(q["id"] for q in selected))
