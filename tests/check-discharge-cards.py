#!/usr/bin/env python3
"""Verify text and internal navigation in a downloaded copy without network access."""
import argparse
import html
import re
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
LABELS = ["離院前", "第一晚", "用藥", "聯絡", "支援"]


def check(path):
    raw = (ROOT / "cards/discharge-60.html").read_text(encoding="utf8")
    questions = re.findall(r'<h2>([^<]+)</h2><p class="q">([^<]+)</p>', raw)
    urgent = re.search(r'<p class="urgent" id="urgent">([^<]+)</p>', raw)[1]
    doc = PdfReader(path, strict=True)
    assert not doc.is_encrypted and not doc.get_fields()
    assert len(doc.pages) == len(questions) == len(LABELS)
    assert "119" in urgent
    assert [p.title for p in doc.outline] == [html.unescape(t) for t, _ in questions]
    assert [doc.get_destination_page_number(p) for p in doc.outline] == list(range(5))
    for i, page in enumerate(doc.pages):
        assert page.mediabox.width == 360 and page.mediabox.height == 572
        topic, prompt = map(html.unescape, questions[i])
        text = page.extract_text().splitlines()
        assert text[:2] == ["出院前 60 秒", f"第 {i+1} 題／共 5 題"]
        assert text[2:7] == LABELS
        assert text[7] == topic
        assert "".join(text[8:-4]) == prompt, f"web and offline question {i+1} differ"
        assert text[-4] == "照顧與用藥請依醫護說明。"
        assert text[-3] == urgent and "消防署" in text[-2] and "CC BY 4.0" in text[-1]
        fonts = page["/Resources"]["/Font"].get_object().values()
        embedded = [f.get_object() for f in fonts if "/FontDescriptor" in f.get_object()]
        assert len(embedded) == 2
        assert all("/FontFile2" in f["/FontDescriptor"] and "/ToUnicode" in f for f in embedded)
        links = [a.get_object() for a in page["/Annots"]]
        assert len(links) == 4
        for link, j in zip(links, [n for n in range(5) if n != i]):
            assert link["/Subtype"] == "/Link" and "/A" not in link
            assert link["/Contents"] == LABELS[j]
            assert link["/Dest"][0].idnum == doc.pages[j].indirect_reference.idnum
            left = 20 + 65 * j
            assert link["/Rect"] == [left, 472, left + 60, 517]
    print("PASS five prompts matching HTML, embedded fonts, 119, five bookmarks and twenty internal links")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pdf", nargs="?", type=Path, default=ROOT / "print/discharge-cards.pdf")
    check(cli.parse_args().pdf)
