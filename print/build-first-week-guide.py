#!/usr/bin/env python3
"""Rebuild the A4 caregiver entry card from editable text (MIT code, CC BY 4.0 copy)."""
import argparse
from io import BytesIO
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget


ORIGIN = "https://telemed.tw"
HUB = ORIGIN + "/tools/first-week-care"
STEPS = [
    ("01", "還在醫院", "問清楚回家先做什麼、哪些情況要聯絡院方。", "/tools/discharge-60"),
    ("02", "回家第一晚", "把第一件事和聯絡方式，留給下一位家人。", "/tools/handoff-example#copy-handoff"),
    ("03", "快到第一次回診", "挑一件家裡的變化，再寫下最想問的一題。", "/tools/first-follow-up"),
    ("04", "已經回診", "記下這次確認的事、誰接手、何時要做。", "/tools/first-follow-up#after-visit"),
]
LABELS = {
    "brand": "Telemed.tw  /  家屬照顧工具",
    "title": "照顧第一週",
    "intro": "第一次接手照顧家人？從現在這一步開始就好。",
    "intro2": "不用登入，也不用從頭走完。",
    "action": "用手機開啟照顧工具",
    "action2": "掃右邊的 QR Code，或輸入下方網址：",
    "url": "telemed.tw/tools/first-week-care",
    "footer": "這張卡只幫忙整理問題與交接，照顧方式以院方說明為準。",
    "credit": "Telemed.tw／redwannil  ·  CC BY 4.0",
}


def font_bytes(path):
    if path.suffix.lower() == ".ttc":
        index = next(i for i, f in enumerate(TTCollection(path, lazy=True).fonts)
                     if "Noto Sans CJK TC" in f["name"].getDebugName(1))
        font = TTFont(path, fontNumber=index)
    else:
        font = TTFont(path)
    opts = subset.Options(retain_gids=True)
    sub = subset.Subsetter(options=opts)
    sub.populate(text="".join(LABELS.values()) + "".join("".join(row[:3]) for row in STEPS))
    sub.subset(font)
    result = BytesIO()
    font.save(result)
    return result.getvalue()


def transform_color(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def draw(output, font_path):
    doc = fitz.open()
    page = doc.new_page(width=595.2756, height=841.8898)
    data = font_bytes(font_path)
    metrics = fitz.Font(fontbuffer=data)
    page.insert_font(fontname="CareFont", fontbuffer=data)
    ink = transform_color("172F28")
    dark = transform_color("224B3F")
    muted = transform_color("465A52")
    border = transform_color("C6D6CF")
    pale = transform_color("F2F7F4")

    def text(s, x, y, size, color=ink, max_width=None):
        width = metrics.text_length(s, fontsize=size)
        if max_width is not None and width > max_width:
            raise ValueError(f"line exceeds {max_width}pt: {s}")
        page.insert_text((x, y), s, fontname="CareFont", fontsize=size, color=color)

    def rule(y):
        page.draw_line((48, y), (547, y), color=border, width=1)

    text(LABELS["brand"], 48, 66, 13, dark)
    page.draw_rect(fitz.Rect(48, 89, 101, 92), color=None, fill=dark)
    text(LABELS["title"], 47, 143, 40, ink)
    text(LABELS["intro"], 49, 180, 16, ink, 495)
    text(LABELS["intro2"], 49, 204, 14, muted)
    rule(233)
    for i, (number, title, desc, route) in enumerate(STEPS):
        top = 254 + i * 76
        page.draw_circle((66, top + 18), 17, color=border, fill=pale, width=1)
        text(number, 58, top + 23, 13, dark)
        text(title, 101, top + 17, 20, ink, 430)
        text(desc, 101, top + 44, 14, muted, 430)
        rule(top + 57)
        page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(48, top, 547, top + 52), "uri": ORIGIN + route})

    page.draw_rect(fitz.Rect(48, 592, 547, 743), color=border, fill=pale, width=1)
    text(LABELS["action"], 69, 632, 20, ink, 330)
    text(LABELS["action2"], 69, 661, 13, muted, 330)
    text(LABELS["url"], 69, 692, 14, dark, 330)
    page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(66, 673, 425, 706), "uri": HUB})
    # Four white modules around the black code; align the mark to whole points.
    qr = QrCodeWidget(HUB, barLevel="M").qr
    qr.make()
    mod = qr.getModuleCount()
    unit, x0, y0 = 3, 421, 612
    page.draw_rect(fitz.Rect(x0, y0, x0 + (mod + 8) * unit, y0 + (mod + 8) * unit),
                   color=None, fill=(1, 1, 1))
    shape = page.new_shape()
    for y, row in enumerate(qr.modules):
        for x, on in enumerate(row):
            if on:
                left, top = x0 + (x + 4) * unit, y0 + (y + 4) * unit
                shape.draw_rect(fitz.Rect(left, top, left + unit, top + unit))
    shape.finish(color=None, fill=(0, 0, 0))
    shape.commit()

    text(LABELS["footer"], 48, 776, 12, muted, 499)
    text(LABELS["credit"], 48, 801, 10, muted)
    doc.set_metadata({"title": "照顧第一週｜可列印入口卡", "author": "Telemed.tw／redwannil",
                      "subject": "出院到回診的家屬照顧工具入口"})
    doc.save(output, garbage=4, deflate=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--font", type=Path, default=Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"))
    cli.add_argument("--output", type=Path, default=Path(__file__).with_name("first-week-guide.pdf"))
    args = cli.parse_args()
    draw(args.output, args.font)
