#!/usr/bin/env python3
"""Offline large-type discharge questions. MIT code, CC BY 4.0 original text."""
import argparse
import html
import re
from io import BytesIO
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTCollection
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

HERE = Path(__file__).resolve().parent
SIZE = (360, 572)
TABS = ["離院前", "第一晚", "用藥", "聯絡", "支援"]
# Natural line breaks only. Do not edit the clinical questions separately here.
LINES = [
    ["有哪些事要先學", "或先準備？", "", "能不能示範一次？"],
    ["需要先做哪幾件事？", "", "能請你們寫在", "出院說明上嗎？"],
    ["哪些藥是新加、", "停用或改量？", "", "家裡原本的藥", "還要吃嗎？", "", "下一次何時吃？"],
    ["哪些情況要聯絡院方？", "", "白天、晚上或假日", "要找誰？"],
    ["如果我一個人", "照顧不來，", "院內有哪個窗口", "能幫忙安排後續支援？"],
]
INK, GREEN, MUTED = "#122E27", "#13553F", "#3C5850"
PAPER, SOFT, EDGE = "#FFFFFF", "#EEF5F0", "#ABC6B8"
ALERT, TINT = "#812C1C", "#FFF1EA"
CREDIT = "Telemed.tw／redwannil   ·   CC BY 4.0"
REFERENCE = "119 來源：內政部消防署"
NOTE = "照顧與用藥請依醫護說明。"
TITLE = "出院前 60 秒"


def source():
    web = (HERE.parent / "cards/discharge-60.html").read_text(encoding="utf8")
    fields = re.findall(r'<h2>([^<]+)</h2><p class="q">([^<]+)</p>', web)
    if len(fields) != len(LINES):
        raise ValueError("Check the number of questions")
    for i, (_, prompt) in enumerate(fields):
        if html.unescape(prompt) != "".join(LINES[i]):
            raise ValueError(f"Check the line breaks against the current wording for question {i+1}")
    urgent = re.search(r'<p class="urgent" id="urgent">([^<]+)</p>', web)[1]
    return fields, urgent


def embedded_font(directory, weight, chars):
    # ReportLab requires TrueType outlines. Convert only the used glyphs from
    # Noto's TC face in memory, keeping Adobe's copyright and OFL notice.
    path = directory / ("NotoSansCJK-" + weight + ".ttc")
    faces = TTCollection(path, lazy=True)
    face = next(f for f in faces.fonts if f["name"].getDebugName(1) == "Noto Sans CJK TC")
    source_glyphs, table = face.getGlyphSet(), face.getBestCmap()
    cmap = {ord(c): table[ord(c)] for c in sorted(set(chars))}
    order = [".notdef", *sorted(set(cmap.values()))]
    glyphs = {}
    for name in order:
        pen = TTGlyphPen(None)
        source_glyphs[name].draw(Cu2QuPen(pen, max_err=.7, reverse_direction=True))
        glyphs[name] = pen.glyph()
    fb = FontBuilder(face["head"].unitsPerEm, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({name: face["hmtx"][name] for name in order})
    fb.setupHorizontalHeader(ascent=880, descent=-120)
    name = "CareCardTC-" + weight
    fb.setupNameTable({"familyName": "CareCardTC", "styleName": weight, "psName": name,
                       "fullName": name, "copyright": face["name"].getDebugName(0),
                       "licenseDescription": face["name"].getDebugName(13),
                       "licenseInfoURL": face["name"].getDebugName(14)})
    fb.setupOS2(sTypoAscender=880, sTypoDescender=-120, usWinAscent=1160, usWinDescent=288)
    fb.setupPost()
    fb.font.recalcTimestamp = False
    fb.font["head"].created = fb.font["head"].modified = face["head"].modified
    buf = BytesIO()
    fb.save(buf)
    buf.seek(0)
    pdfmetrics.registerFont(TTFont(name, buf))
    return name


def build(dest, fonts):
    cards, urgent = source()
    light = embedded_font(fonts, "Regular", CREDIT + REFERENCE + NOTE + "第 12345 題／共 5 題")
    heavy = embedded_font(fonts, "Bold", TITLE + urgent + "".join(TABS) +
                          "".join(t + q for t, q in cards))
    pdf = Canvas(str(dest), pagesize=SIZE, pageCompression=1, invariant=1, lang="zh-Hant-TW",
                 initialFontName=light)
    pdf.setTitle("出院前 60 秒｜離線大字五問")
    pdf.setCreator("Telemed.tw / first-week-care")
    # Use the card edition date rather than ReportLab’s dummy invariant timestamp.
    pdf.setDateFormatter(lambda *args: "D:20270102")
    pdf.setAuthor("Telemed.tw／redwannil")
    pdf.setSubject("每頁一題。網頁版與資料來源：https://telemed.tw/tools/discharge-60")
    width, height = SIZE

    def label(text, x, y, size, color=INK, font=heavy, align="left"):
        dim = pdfmetrics.stringWidth(text, font, size)
        left = x - (dim / 2 if align == "center" else dim if align == "right" else 0)
        if left < 12 or left + dim > width - 12:
            raise ValueError("Text outside margins: " + text)
        pdf.setFillColor(HexColor(color))
        pdf.setFont(font, size)
        pdf.drawString(left, height - y, text)

    for i, (topic, _) in enumerate(cards):
        pdf.bookmarkPage(f"p{i}")
        pdf.addOutlineEntry(topic, f"p{i}", level=0)
        label(TITLE, 22, 37, 17, GREEN)
        label(f"第 {i+1} 題／共 5 題", 338, 36, 13, MUTED, light, "right")
        for j, tab in enumerate(TABS):
            x = 20 + j * 65
            active = i == j
            pdf.setStrokeColor(HexColor(GREEN if active else EDGE))
            pdf.setFillColor(HexColor(GREEN if active else SOFT))
            pdf.roundRect(x, height - 100, 60, 45, 7, stroke=1, fill=1)
            label(tab, x + 30, 83, 14, PAPER if active else GREEN, heavy, "center")
            if not active:
                pdf.linkAbsolute(tab, f"p{j}", Rect=(x, height - 100, x + 60, height - 55), thickness=0)
        pdf.setFillColor(HexColor(GREEN))
        pdf.rect(22, height - 155, 4, 22, stroke=0, fill=1)
        label(topic, 36, 152, 20, GREEN)
        pos = 209
        for line in LINES[i]:
            if line:
                label(line, 22, pos, 29)
                pos += 41
            else:
                pos += 14
        if pos > 449:
            raise ValueError("Prompt too tall")
        label(NOTE, 22, 446, 14, MUTED, light)
        pdf.setFillColor(HexColor(TINT))
        pdf.roundRect(20, height - 506, 320, 43, 7, fill=1, stroke=0)
        label(urgent, 180, 490, 14.5, ALERT, heavy, "center")
        label(REFERENCE, 180, 528, 11, MUTED, light, "center")
        label(CREDIT, 180, 550, 11, MUTED, light, "center")
        pdf.showPage()
    pdf.save()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--fonts", type=Path, default=Path("/usr/share/fonts/opentype/noto"))
    cli.add_argument("--output", type=Path, default=HERE / "discharge-cards.pdf")
    args = cli.parse_args()
    build(args.output, args.fonts)
