#!/usr/bin/env python3
"""Crop each rebus out of pictogram.pdf as its own PNG.
Layout: image sits above its "N." label; "Answer:" is just below the label.
So question N's image = band from the previous Answer line down to N's label.
"""
import subprocess, re, os, glob
from PIL import Image, ImageChops

PDF = 'pictogram.pdf'
OUT = os.environ.get('OUTDIR', '/tmp/claude-1000/-home-bartmoss/caa6c7e5-9939-49be-a0be-f1dbcf27da0e/scratchpad/pics')
DPI = 200
SCALE = DPI / 72.0
os.makedirs(OUT, exist_ok=True)

# --- 1. bbox: find each "N." label and each "Answer:" line, per page ---
xml = subprocess.check_output(['pdftotext', '-bbox', PDF, '-'], text=True)
pages = re.split(r'<page\b', xml)[1:]
crop = {}  # n -> (page, x0, y0, x1, y1) in PDF points
for pi, pg in enumerate(pages, start=1):
    wm = re.search(r'width="([\d.]+)" height="([\d.]+)"', pg)
    if not wm:
        continue
    W, H = float(wm.group(1)), float(wm.group(2))
    words = re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', pg)
    words = [(float(a), float(b), float(c), float(d), t) for a, b, c, d, t in words]
    labels = sorted([(y0, t) for (x0, y0, x1, y1, t) in words if re.match(r'^\d+\.$', t.strip())])
    ans_bottoms = sorted([y1 for (x0, y0, x1, y1, t) in words if t.strip() == 'Answer:'])
    for (ly0, lt) in labels:
        n = int(lt.strip().rstrip('.'))
        above = [b for b in ans_bottoms if b <= ly0]
        top = max(above) if above else 24.0        # first on page: page top margin
        crop[n] = (pi, 18.0, top + 2, W - 18.0, ly0 - 2)

print(f'located {len(crop)} question regions')

# --- 2. render every page once ---
subprocess.run(['pdftoppm', '-png', '-r', str(DPI), PDF, f'{OUT}/page'], check=True)
page_png = {}
for f in glob.glob(f'{OUT}/page-*.png'):
    m = re.search(r'page-0*(\d+)\.png$', f)
    if m:
        page_png[int(m.group(1))] = f

def trim(im, pad=10):
    rgb = im.convert('RGB')
    bg = Image.new('RGB', rgb.size, (255, 255, 255))
    bbox = ImageChops.difference(rgb, bg).getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    l, t = max(0, l - pad), max(0, t - pad)
    r, b = min(im.width, r + pad), min(im.height, b + pad)
    return im.crop((l, t, r, b))

# --- 3. crop + trim each region ---
made = 0
for n, (page, x0, y0, x1, y1) in sorted(crop.items()):
    im = Image.open(page_png[page])
    box = (int(x0 * SCALE), int(y0 * SCALE), int(x1 * SCALE), int(y1 * SCALE))
    tile = trim(im.crop(box))
    # skip degenerate crops
    if tile.width < 20 or tile.height < 20:
        print(f'  WARN q{n}: tiny crop {tile.size}, skipping')
        continue
    tile.save(f'{OUT}/pictogram_{n:02}.png')
    made += 1
print(f'cropped {made} pictograms into {OUT}')
