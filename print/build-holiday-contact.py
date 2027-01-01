#!/usr/bin/env python3
"""Two cut-apart holiday contact cards. Code MIT; original blank form CC BY 4.0."""
import argparse
from io import BytesIO
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget

URL = "https://telemed.tw/tools/handoff-example#holiday-contact"
NFA = "https://www.nfa.gov.tw/cht/?code=list&ids=66"
PAPER = (595.2756, 841.8898)
HALF = PAPER[1] / 2
INK = (.06, .16, .14)
GREEN = (.06, .31, .26)
NOTE = (.21, .30, .27)
RULE = (.39, .48, .45)
ALERT = (.48, .12, .08)
LABELS = ("家中留存", "交給接手人")
# One shared layout for both cards. Coordinates are in points, within each half.
WORDS = [
    (34, 56, 23, INK, "出院後的假日聯絡卡"),
    (389, 54, 14, ALERT, "情況緊急，直接打"),
    (510, 56, 22, ALERT, "119"),
    (35, 84, 12, NOTE, "依出院說明或院方回覆填寫。只知道門診時間，還不能確定假日該找誰。"),
    (45, 117, 13, GREEN, "院方確認的聯絡方式"),
    (260, 117, 12, INK, "最後確認"),
    (363, 117, 12, INK, "年"),
    (421, 117, 12, INK, "月"),
    (477, 117, 12, INK, "日"),
    (539, 117, 12, INK, "時"),
    (35, 156, 13, INK, "院所"),
    (284, 156, 13, INK, "聯絡窗口"),
    (35, 190, 13, INK, "電話"),
    (399, 190, 13, INK, "分機"),
    (35, 224, 13, INK, "接聽時段"),
    (35, 258, 13, INK, "沒人接時，院方交代的做法"),
    (35, 292, 13, GREEN, "還要問什麼"),
    (35, 326, 13, GREEN, "誰再問"),
    (284, 326, 13, GREEN, "何時問"),
    (35, 352, 11.5, INK, "兩張一起更新，劃掉舊資料。填好的卡只交給照顧者。"),
    (35, 372, 10, NOTE, "119 來源：內政部消防署「119、112」"),
    (260, 372, 10, NOTE, "掃右側 QR Code 或點下方網址，看提問範例"),
    (35, 390, 9.5, NOTE, "Telemed.tw／redwannil    CC BY 4.0"),
    (260, 390, 9.5, NOTE, URL.removeprefix("https://")),
]
LINES = [
    (314, 120, 357), (381, 120, 415), (439, 120, 471), (495, 120, 533),
    (74, 160, 263), (350, 160, 560),
    (74, 194, 379), (438, 194, 560),
    (100, 228, 560), (203, 262, 560),
    (113, 296, 560), (87, 330, 263), (336, 330, 560),
]
CUT = "沿虛線剪開"


def subset_font(path):
    if path.suffix.lower() == ".ttc":
        idx = next(i for i, f in enumerate(TTCollection(path, lazy=True).fonts)
                   if "Noto Sans CJK TC" in f["name"].getDebugName(1))
        face = TTFont(path, fontNumber=idx)
    else:
        face = TTFont(path)
    # Keep Noto CJK CFF glyph IDs stable across PDF readers.
    sub = subset.Subsetter(options=subset.Options(retain_gids=True))
    sub.populate(text=CUT + "".join(LABELS) + "".join(row[-1] for row in WORDS))
    sub.subset(face)
    out = BytesIO()
    face.recalcTimestamp = False
    face.save(out)
    return out.getvalue()


def draw_qr(page, top):
    qr = QrCodeWidget(URL, barLevel="M").qr
    qr.make()
    unit = 69 / (qr.getModuleCount() + 8)
    shape = page.new_shape()
    for i, row in enumerate(qr.modules):
        for j, on in enumerate(row):
            if on:
                x, y = 495 + (4 + j) * unit, top + (4 + i) * unit
                shape.draw_rect(fitz.Rect(x, y, x + unit, y + unit))
    shape.finish(color=None, fill=(0, 0, 0))
    shape.commit()
    page.insert_link({"kind": fitz.LINK_URI, "uri": URL, "from": fitz.Rect(495, top, 564, top + 69)})


def build(output, font):
    with fitz.open() as doc:
        page = doc.new_page(width=PAPER[0], height=PAPER[1])
        data = subset_font(font)
        page.insert_font(fontname="CareTC", fontbuffer=data)
        metrics = fitz.Font(fontbuffer=data)

        def put(x, y, size, color, words, strong=False):
            assert x + metrics.text_length(words, fontsize=size) < 565, words
            page.insert_text((x, y), words, fontname="CareTC", fontsize=size,
                             color=color, render_mode=2 if strong else 0, border_width=.018)

        for i, label in enumerate(LABELS):
            y = i * HALF
            page.draw_rect((253, y + 34, 340, y + 62), color=GREEN, width=.85)
            put((593 - metrics.text_length(label, fontsize=12)) / 2, y + 52, 12, GREEN, label)
            page.draw_rect((376, y + 28, 560, y + 66), color=ALERT, width=1.3)
            page.draw_rect((35, y + 96, 560, y + 129), color=None, fill=(.92, .96, .94))
            page.draw_rect((35, y + 96, 38, y + 129), color=None, fill=GREEN)
            for x, row, size, color, words in WORDS:
                put(x, y + row, size, color, words, size > 13 or row == 117 and x == 45)
            for left, row, right in LINES:
                page.draw_line((left, y + row), (right, y + row), color=RULE, width=.7)
            draw_qr(page, y + 334)
            page.insert_link({"kind": fitz.LINK_URI, "uri": NFA,
                              "from": fitz.Rect(33, y + 358, 231, y + 376)})
            page.insert_link({"kind": fitz.LINK_URI, "uri": URL,
                              "from": fitz.Rect(258, y + 358, 493, y + 396)})
        for a, b in ((30, 260), (335, 565)):
            page.draw_line((a, HALF), (b, HALF), color=RULE, dashes="[4 3] 0", width=.75)
        put((PAPER[0] - metrics.text_length(CUT, fontsize=10))/2, HALF + 3, 10, NOTE, CUT)
        doc.set_metadata({"title": "出院後的假日聯絡卡｜一張 A4 兩份",
                          "author": "Telemed.tw／redwannil", "subject": "照顧第一週｜家中留存與照顧交接"})
        doc.save(output, garbage=4, deflate=True, no_new_id=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--font", type=Path, default=Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"))
    cli.add_argument("--output", type=Path, default=Path(__file__).with_name("holiday-contact.pdf"))
    args = cli.parse_args()
    build(args.output, args.font)
