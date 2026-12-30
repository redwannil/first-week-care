#!/usr/bin/env python3
"""Check the actual PDF entry-card QR after simulated grayscale and bilevel printing.

Requires PyMuPDF, Pillow and the system libzbar library. This is a raster
simulation, not a test of a printer, convenience-store kiosk, or phone camera.
"""
import ctypes as C
from ctypes.util import find_library
from pathlib import Path
import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = "https://telemed.tw/tools/first-week-care"
library = find_library("zbar")
if library is None:
    raise SystemExit("Install libzbar (e.g. libzbar0 on Debian/Ubuntu).")
zbar = C.CDLL(library)


def bind(name, args, result):
    fn = getattr(zbar, name)
    fn.argtypes, fn.restype = args, result
    return fn


ptr, uint = C.c_void_p, C.c_uint
new_scanner = bind("zbar_image_scanner_create", [], ptr)
free_scanner = bind("zbar_image_scanner_destroy", [ptr], None)
new_image = bind("zbar_image_create", [], ptr)
free_image = bind("zbar_image_destroy", [ptr], None)
set_format = bind("zbar_image_set_format", [ptr, C.c_ulong], None)
set_size = bind("zbar_image_set_size", [ptr, uint, uint], None)
set_data = bind("zbar_image_set_data", [ptr, ptr, C.c_ulong, ptr], None)
scan = bind("zbar_scan_image", [ptr, ptr], C.c_int)
first = bind("zbar_image_first_symbol", [ptr], ptr)
next_symbol = bind("zbar_symbol_next", [ptr], ptr)
symbol_data = bind("zbar_symbol_get_data", [ptr], ptr)
symbol_length = bind("zbar_symbol_get_data_length", [ptr], uint)
symbol_type = bind("zbar_symbol_get_type", [ptr], C.c_int)


def decode_qrs(gray):
    pixels = C.create_string_buffer(gray.tobytes())
    scanner, image = new_scanner(), new_image()
    try:
        assert scanner and image
        set_format(image, int.from_bytes(b"Y800", "little"))
        set_size(image, gray.width, gray.height)
        # Keep the Python buffer alive until the C image is destroyed. No
        # cleanup callback: libzbar must not free Python-owned storage.
        set_data(image, C.cast(pixels, ptr), gray.width * gray.height, None)
        assert scan(scanner, image) >= 0, "QR decoder failed"
        found = []
        symbol = first(image)
        while symbol:
            if symbol_type(symbol) == 64:  # ZBAR_QRCODE
                found.append(C.string_at(symbol_data(symbol), symbol_length(symbol)).decode("utf-8"))
            symbol = next_symbol(symbol)
        return found
    finally:
        if image:
            free_image(image)
        if scanner:
            free_scanner(scanner)


def check(path):
    with fitz.open(path) as pdf:
        page = pdf[0]
        for dpi in (150, 300):
            pix = page.get_pixmap(dpi=dpi, colorspace=fitz.csGRAY, alpha=False)
            gray = Image.frombytes("L", (pix.width, pix.height), pix.samples)
            small = gray.resize((round(gray.width * .9), round(gray.height * .9)), Image.Resampling.LANCZOS)
            framed = Image.new("L", gray.size, 255)
            framed.paste(small, ((gray.width-small.width)//2, (gray.height-small.height)//2))
            for name, raster in (
                ("grayscale", gray),
                ("90%-scale bilevel", framed.point(lambda px: 255 if px >= 128 else 0)),
            ):
                assert decode_qrs(raster) == [EXPECTED], f"{path.name}: {dpi}dpi {name}"
                print(f"PASS {path.name}: {dpi}dpi {name} -> {EXPECTED}")


if __name__ == "__main__":
    for filename in ("first-week-guide.pdf", "first-week-print-pack.pdf"):
        check(ROOT / "print" / filename)
