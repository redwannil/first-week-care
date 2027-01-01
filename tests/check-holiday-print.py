#!/usr/bin/env python3
"""Check both cut cards independently. Raster simulation only, not a phone or printer."""
import argparse
from pathlib import Path
from runpy import run_path

import fitz
from PIL import Image

decode_qrs = run_path(str(Path(__file__).with_name("check-print-qr.py")))["decode_qrs"]
ROOT = Path(__file__).resolve().parents[1]
URL = "https://telemed.tw/tools/handoff-example#holiday-contact"
NFA = "https://www.nfa.gov.tw/cht/?code=list&ids=66"


def check(path):
    with fitz.open(path) as doc:
        assert len(doc) == 1 and not doc.is_form_pdf and not doc.embfile_count()
        page = doc[0]
        w, h = page.rect.width, page.rect.height
        assert abs(w - 595.2756) < .1 and abs(h - 841.8898) < .1
        assert len(page.get_links()) == 6
        assert len(page.search_for("沿虛線剪開")) == 1
        # Long horizontal writing rules must fit above and below the cut.
        lines = [item[1:] for obj in page.get_drawings() for item in obj["items"]
                 if item[0] == "l" and item[2].x - item[1].x > 100]
        for i, label in enumerate(("家中留存", "交給接手人")):
            top = i * h / 2
            part = fitz.Rect(0, top + 12, w, top + h / 2 - 12)
            text = page.get_text(clip=part)
            for field in (label, "出院後的假日聯絡卡", "情況緊急，直接打", "最後確認", "院所", "聯絡窗口",
                          "電話", "分機", "接聽時段", "沒人接時，院方交代的做法", "還要問什麼",
                          "誰再問", "何時問", "兩張一起更新", "只交給照顧者", "CC BY 4.0", URL[8:]):
                assert field in text, (label, field)
            assert "情況緊急，直接打119" in text.replace(" ", "").replace("\n", "")
            rows = {round(a.y - top) for a, b in lines if part.contains(a) and part.contains(b)}
            assert rows == set(range(160, 331, 34)), rows
            links = [link for link in page.get_links() if part.contains(link["from"])]
            assert all(link["kind"] == fitz.LINK_URI for link in links)
            assert sorted(link["uri"] for link in links) == sorted([URL, URL, NFA])
            for dpi in (150, 300):
                pix = page.get_pixmap(dpi=dpi, colorspace=fitz.csGRAY, alpha=False, clip=part)
                gray = Image.frombytes("L", (pix.width, pix.height), pix.samples)
                small = gray.resize((round(gray.width * .9), round(gray.height * .9)), Image.Resampling.LANCZOS)
                for raster in (gray, small.point(lambda px: 255 if px >= 128 else 0)):
                    assert decode_qrs(raster) == [URL], (label, dpi)
            print(f"PASS {label}: contact, fallback, owner, timestamp, seven rows, links and four QR simulations")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pdf", nargs="?", type=Path, default=ROOT / "print/holiday-contact.pdf")
    check(cli.parse_args().pdf)
