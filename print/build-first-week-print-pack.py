#!/usr/bin/env python3
"""Combine three existing blank A4 sheets without changing their layouts (MIT)."""
import argparse
from pathlib import Path
import fitz

ROOT = Path(__file__).parent
SHEETS = [
    ("first-week-guide.pdf", "照顧第一週工具入口卡"),
    ("first-night-handoff.pdf", "回家第一晚交接單"),
    ("caregiver-week-plan.pdf", "本週照顧後援安排表"),
]
def verify(path):
    with fitz.open(path) as pack:
        assert len(pack) == len(SHEETS)
        assert [row[1] for row in pack.get_toc()] == [title for _, title in SHEETS]
        for i, (filename, title) in enumerate(SHEETS):
            with fitz.open(ROOT / filename) as source:
                assert len(source) == 1
                before, after = source[0], pack[i]
                assert abs(after.rect.width - 595.2756) < .1 and abs(after.rect.height - 841.8898) < .1
                assert before.rect == after.rect
                assert before.get_text() == after.get_text(), title
                # Compare rendered pages and URI links, not unstable object IDs.
                assert before.get_pixmap().samples == after.get_pixmap().samples, title
                def links(page):
                    return [(link["kind"], tuple(link["from"]), link.get("uri")) for link in page.get_links()]
                assert links(before) == links(after), title
    print("PASS three unchanged A4 sheets, bookmark order and preserved links")

def build(output):
    with fitz.open() as pack:
        for filename, _ in SHEETS:
            with fitz.open(ROOT / filename) as source:
                assert len(source) == 1
                pack.insert_pdf(source, links=True, annots=True)
        pack.set_toc([[1,title,i] for i,(_,title) in enumerate(SHEETS,1)])
        pack.set_metadata({"title":"照顧第一週｜三張 A4 紙本包","author":"Telemed.tw／redwannil",
                           "subject":"工具入口卡、第一晚交接單與本週後援表"})
        pack.save(output,garbage=4,deflate=True)
    verify(output)

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,default=ROOT/"first-week-print-pack.pdf")
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    verify(args.output) if args.check else build(args.output)
