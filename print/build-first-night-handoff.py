#!/usr/bin/env python3
"""Rebuild the blank first-night A4 handoff (MIT code, CC BY 4.0 copy)."""
import argparse
from io import BytesIO
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont

INK, NOTE, LINE = (0.12,) * 3, (0.32,) * 3, (0.62,) * 3
BOX, FRAME = (0.16,) * 3, (0.34,) * 3
LEFT, RIGHT = 44, 551

# x, baseline, size, colour, text
TEXT = [
    (44, 57, 11, NOTE, "照顧第一週　／　02"),
    (44, 101, 33, INK, "回家第一晚｜交接單"),
    (44, 130, 12, NOTE, "把醫護交代的重點放在一張紙上。只記今晚真正需要的事。"),
    (44, 215, 11, INK, "今晚的第一步"),
    (357, 215, 11, INK, "要在什麼時候做"),
    (44, 286, 10.7, NOTE, "只抄出院說明或醫護已確認的事項。不確定的地方，請問醫護。"),
    (49, 316, 11, INK, "事項"),
    (396, 316, 11, INK, "何時"),
    (510, 316, 11, INK, "完成"),
    (44, 441, 11, INK, "下一次用藥（照出院說明或藥袋）"),
    (396, 441, 11, INK, "何時"),
    (44, 506, 14, INK, "情況緊急時，直接打 119，不用先找窗口。"),
    (44, 531, 11, INK, "醫護交代：哪些情況要聯絡院方？"),
    (44, 603, 11, INK, "白天｜窗口／電話"),
    (44, 631, 11, INK, "夜間／假日｜窗口／電話"),
    (44, 697, 11, INK, "下一件事／誰接手／何時"),
    (44, 764, 9.7, NOTE, "這不是醫囑，也不代替出院說明。照顧方式及何時求助，由醫護團隊確認。"),
    (44, 781, 9.7, NOTE, "本表供手寫留在家中。不要公開有個資的填寫版。"),
    (44, 804, 9, NOTE, "Telemed.tw"),
]
# top of the numbered box, title
SECTIONS = [(167, "先做這件事"), (245, "今晚還有哪幾件事"),
            (464, "什麼情況要聯絡？找誰？"), (653, "明天接什麼")]
# x0, x1, y
WRITE_LINES = [(134, 340, 219), (460, RIGHT, 219), (LEFT, RIGHT, 357), (LEFT, RIGHT, 387),
               (LEFT, RIGHT, 417), (216, 380, 445), (426, RIGHT, 445), (LEFT, RIGHT, 555),
               (LEFT, RIGHT, 579), (140, RIGHT, 607), (172, RIGHT, 635), (172, RIGHT, 701),
               (LEFT, RIGHT, 727)]


def font_bytes(path):
    if path.suffix.lower() == ".ttc":
        font = next(f for f in TTCollection(path, lazy=True).fonts
                    if "Noto Sans CJK TC" in f["name"].getDebugName(1))
    else:
        font = TTFont(path)
    sub = subset.Subsetter(options=subset.Options(retain_gids=True))
    sub.populate(text="1234" + "".join(t[4] for t in TEXT) + "".join(s[1] for s in SECTIONS))
    sub.subset(font)
    result = BytesIO()
    font.save(result)
    return result.getvalue()


def draw(output, font_path):
    doc = fitz.open()
    page = doc.new_page(width=595.2756, height=841.8898)
    page.insert_font(fontname="CareFont", fontbuffer=font_bytes(font_path))

    def text(x, y, size, color, s):
        page.insert_text((x, y), s, fontname="CareFont", fontsize=size, color=color)

    page.draw_line((LEFT, 150), (RIGHT, 150), color=FRAME, width=1)
    page.draw_line((LEFT, 327), (RIGHT, 327), color=FRAME, width=0.55)
    page.draw_line((LEFT, 746), (RIGHT, 746), color=FRAME, width=0.55)
    for x0, x1, y in WRITE_LINES:
        page.draw_line((x0, y), (x1, y), color=LINE, width=0.55)
    for y in (337, 367, 397):
        page.draw_rect(fitz.Rect(513, y, 525, y + 12), color=(0.42,) * 3, width=0.55)
    for number, (top, title) in enumerate(SECTIONS, 1):
        page.draw_rect(fitz.Rect(44, top, 64, top + 20), color=None, fill=BOX)
        text(50, top + 15, 10, (1, 1, 1), str(number))
        text(75, top + 15, 16, INK, title)
    for row in TEXT:
        text(*row)
    doc.set_metadata({"title": "回家第一晚｜交接單", "author": "Telemed.tw",
                      "subject": "照顧第一週：出院交接"})
    doc.save(output, garbage=4, deflate=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--font", type=Path, default=Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"))
    cli.add_argument("--output", type=Path, default=Path(__file__).with_name("first-night-handoff.pdf"))
    args = cli.parse_args()
    draw(args.output, args.font)
