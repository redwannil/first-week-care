#!/usr/bin/env python3
"""Rebuild a blank A4 family caregiver support plan (MIT code, CC BY 4.0 text)."""
import argparse
from io import BytesIO
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont

INK = (0.12,) * 3
NOTE = (0.32,) * 3
LINE = (0.55,) * 3
LIGHT = (0.96,) * 3
LEFT, RIGHT = 42, 553
REST_SHIFT_URL = "https://telemed.tw/tools/caregiver-backup#rest-shift"
TEXT = [
    (42, 57, 11, NOTE, "照顧第一週　／　家庭後援"),
    (42, 99, 30, INK, "本週照顧後援安排表"),
    (42, 129, 12, NOTE, "不必每天排滿。先安排需要幫忙的幾段時間，留一點休息給自己。"),
    (42, 155, 12, INK, "本週日期：               月        日 至        月        日"),
    (50, 189, 11, INK, "日期／起訖時間"),
    (179, 189, 11, INK, "接手的事"),
    (345, 189, 11, INK, "誰接"),
    (433, 189, 11, INK, "待確認／已確認"),
    (42, 663, 12, INK, "還沒人接的事／下一次確認時間"),
    (42, 739, 11, NOTE, "先確認對方答應；若需有人在場，等對方到場並交接後再離開。"),
    (42, 759, 11, NOTE, "有異動就重新確認。只寫分工，不記病歷、診斷或個人聯絡資料。"),
    (42, 784, 10, NOTE, "Telemed.tw／redwannil　CC BY 4.0　只分享空白表"),
    (42, 802, 10, NOTE, "手機邀請範本：" + REST_SHIFT_URL),
]

def font_bytes(path):
    if path.suffix.lower() == ".ttc":
        face = next(f for f in TTCollection(path, lazy=True).fonts
                    if "Noto Sans CJK TC" in f["name"].getDebugName(1))
    else:
        face = TTFont(path)
    sub = subset.Subsetter(options=subset.Options(retain_gids=True))
    sub.populate(text="".join(row[4] for row in TEXT))
    sub.subset(face)
    result = BytesIO()
    face.save(result)
    return result.getvalue()

def draw(output, font):
    doc = fitz.open()
    page = doc.new_page(width=595.2756, height=841.8898)
    page.insert_font(fontname="CareFont", fontbuffer=font_bytes(font))
    page.draw_rect(fitz.Rect(LEFT, 170, RIGHT, 200), fill=LIGHT, color=None)
    page.draw_rect(fitz.Rect(LEFT,170,RIGHT,634), color=LINE, width=.7)
    for x in (171,337,425):
        page.draw_line((x,170),(x,634),color=LINE,width=.6)
    for y in range(200,635,62):
        page.draw_line((LEFT,y),(RIGHT,y),color=LINE,width=.6)
    for y in (687,710):
        page.draw_line((LEFT,y),(RIGHT,y),color=LINE,width=.6)
    page.draw_line((LEFT,725),(RIGHT,725),color=LINE,width=.8)
    for x, y, size, color, text in TEXT:
        page.insert_text((x,y),text,fontname="CareFont",fontsize=size,color=color)
    # A PDF viewer need not guess the URL or fragment. Mark the printed address explicitly.
    matches = page.search_for(REST_SHIFT_URL)
    if len(matches) != 1:
        raise ValueError("Expected one visible rest-shift link")
    address = matches[0]
    page.draw_line((address.x0, 806), (address.x1, 806), color=NOTE, width=.5)
    page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(address.x0-2, address.y0-1,
                      address.x1+2, address.y1+2), "uri": REST_SHIFT_URL})
    doc.set_metadata({"title":"本週照顧後援安排表","author":"Telemed.tw／redwannil","subject":"照顧第一週：家庭後援分工"})
    doc.save(output,garbage=4,deflate=True)

if __name__ == "__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--font",type=Path,default=Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"))
    cli.add_argument("--output",type=Path,default=Path(__file__).with_name("caregiver-week-plan.pdf"))
    args=cli.parse_args()
    draw(args.output,args.font)
