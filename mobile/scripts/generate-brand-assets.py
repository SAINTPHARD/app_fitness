"""Generate the System Fitness PNG assets using only the Python standard library."""

from math import ceil, floor
from pathlib import Path
import struct
import zlib

SIZE = 1024
SAMPLES = 4
TEAL = (15, 118, 110)
WHITE = (255, 255, 255)
OUTPUT = Path(__file__).resolve().parents[1] / "assets" / "images"
PLAY_OUTPUT = Path(__file__).resolve().parents[1] / "store" / "google-play"
BOLT = [(18.5, 6), (11, 17), (16.5, 17), (13.5, 26), (22, 14), (16.5, 14)]


def png_chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)


def render(filename, foreground, background, scale, size=SIZE, opaque_alpha=False, output=OUTPUT):
    points = [((x - 16) * scale + size / 2, (y - 16) * scale + size / 2) for x, y in BOLT]
    edges = list(zip(points, points[1:] + points[:1]))
    rows = bytearray()
    for y in range(size):
        coverage = [0.0] * size
        for sample in range(SAMPLES):
            scan_y = y + (sample + 0.5) / SAMPLES
            crossings = sorted(
                x1 + (scan_y - y1) * (x2 - x1) / (y2 - y1)
                for (x1, y1), (x2, y2) in edges
                if min(y1, y2) <= scan_y < max(y1, y2)
            )
            for left, right in zip(crossings[::2], crossings[1::2]):
                for x in range(max(0, floor(left)), min(size, ceil(right))):
                    coverage[x] += max(0, min(x + 1, right) - max(x, left)) / SAMPLES
        rows.append(0)
        for alpha in coverage:
            if background is None:
                rows.extend((*foreground, round(alpha * 255)))
            else:
                rows.extend(round(bg + (fg - bg) * alpha) for fg, bg in zip(foreground, background))
                if opaque_alpha:
                    rows.append(255)
    color_type = 6 if background is None or opaque_alpha else 2
    header = struct.pack(">IIBBBBB", size, size, 8, color_type, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", header) + png_chunk(b"IDAT", zlib.compress(rows, 9)) + png_chunk(b"IEND", b"")
    (output / filename).write_bytes(data)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    render("system-fitness-icon.png", WHITE, TEAL, 30)
    render("system-fitness-foreground.png", WHITE, None, 23)
    render("system-fitness-splash.png", TEAL, None, 26)
    PLAY_OUTPUT.mkdir(parents=True, exist_ok=True)
    render("icon-512.png", WHITE, TEAL, 15, size=512, opaque_alpha=True, output=PLAY_OUTPUT)
