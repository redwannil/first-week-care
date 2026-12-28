#!/usr/bin/env python3
"""Check the blank weekly caregiver PDF, without opening a browser."""
import argparse
from pathlib import Path
import fitz

URL = "https://telemed.tw/tools/caregiver-backup#rest-shift"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("pdf", nargs="?", type=Path, default=Path(__file__).parents[1] / "print/caregiver-week-plan.pdf")
args = parser.parse_args()
with fitz.open(args.pdf) as doc:
    assert len(doc) == 1
    page = doc[0]
    assert abs(page.rect.width-595.2756)<0.1 and abs(page.rect.height-841.8898)<0.1
    text = page.get_text()
    for phrase in ("本週照顧後援安排表", "日期／起訖時間", "待確認／已確認", "只分享空白表", URL):
        assert phrase in text, phrase
    visible=page.search_for(URL)
    assert len(visible)==1
    links=page.get_links()
    assert len(links)==1 and links[0]["kind"]==fitz.LINK_URI and links[0]["uri"]==URL
    assert links[0]["from"].contains(visible[0]), "tap target must cover the printed address"
    assert page.rect.contains(links[0]["from"])
    rows = []
    for drawing in page.get_drawings():
        for item in drawing["items"]:
            if item[0]=="l":
                start,end=item[1:]
                if abs(start.x-42)<.1 and abs(end.x-553)<.1 and abs(start.y-end.y)<.1 and 199<=start.y<=635:
                    rows.append(round(start.y))
    assert sorted(rows)==list(range(200,635,62)), "all seven writing rows must remain"
print("PASS one A4 sheet, seven writing rows, blank-only notice, explicit rest-shift URI target")
