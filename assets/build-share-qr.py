#!/usr/bin/env python3
"""Build or check the inline QR for the public share section (MIT)."""
import argparse
from pathlib import Path
from reportlab.graphics.barcode.qr import QrCodeWidget

URL = "https://telemed.tw/tools/first-week-care#share-intro"

def build_svg():
    qr = QrCodeWidget(URL, barLevel="M").qr
    qr.make()
    side = qr.getModuleCount() + 8
    path = "".join(f"M{x+4} {y+4}h1v1h-1z"
                   for y, row in enumerate(qr.modules) for x, on in enumerate(row) if on)
    return (f'<svg id="share-qr-code" xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-labelledby="share-qr-title" viewBox="0 0 {side} {side}" '
            f'width="{side*5}" height="{side*5}" shape-rendering="crispEdges">'
            '<title id="share-qr-title">掃碼開啟照顧第一週分享區</title>'
            f'<rect width="{side}" height="{side}" fill="#fff"/>'
            f'<path fill="#000" d="{path}"/></svg>')

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", type=Path, help="verify an embedded SVG matches the fixed public URL")
    args = parser.parse_args()
    svg = build_svg()
    if args.check:
        assert args.check.read_text(encoding="utf-8").count(svg)==1, "QR is missing or stale"
        print("PASS fixed public share QR")
    else:
        print(svg)
