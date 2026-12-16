"""Add new artwork to the site: makes web-ready images and adds rows to images.csv.

Usage:  python3 tools/add_images.py path/to/folder project-slug
Needs:  pip install pillow

For each image it writes images/<id>-900.webp and images/<id>-<full>.webp
(smaller originals keep one size) plus a grid thumbnail, works out the main hue for the
home page slider, then appends a row to images.csv as type ART with year 20XX.
Ids look like <project-slug>-<file-name>. Fill in the "title" column in images.csv,
then reference the ids from data.js. Existing ids are skipped, so it's safe to rerun.
"""
import sys, os, csv, glob, re
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CSV = os.path.join(ROOT, 'images.csv')
FIELDS = ['id', 'type', 'title', 'year', 'date', 'project', 'home_grid', 'src', 'src_small', 'src_thumb', 'width', 'height', 'color', 'hue']
src_dir, project = sys.argv[1], sys.argv[2]

existing = set()
if os.path.exists(CSV):
    with open(CSV, newline='') as f:
        existing = {r['id'] for r in csv.DictReader(f)}

def strongest_hue(im):
    """The artwork's most prominent saturated hue, 0-359 (used by the home page color slider)."""
    hsv = im.convert('RGB').resize((80, 80)).convert('HSV')
    best, tot = None, [0.0] * 36
    px = list(hsv.get_flattened_data() if hasattr(hsv, 'get_flattened_data') else hsv.getdata())
    for h, s_, v in px:
        if v > 30: tot[h * 36 // 256] += (s_ / 255) * (v / 255)
    if max(tot) < 1: return ''
    k = tot.index(max(tot))
    hs = [(h, (s_ / 255) * (v / 255)) for h, s_, v in px if v > 30 and h * 36 // 256 == k]
    return round(sum(h * w for h, w in hs) / sum(w for _, w in hs) / 256 * 360) % 360

rows = []
for f in sorted(glob.glob(os.path.join(src_dir, '*'))):
    if not f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff')):
        continue
    name = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(os.path.basename(f))[0].lower()).strip('-')
    iid = f'{project}-{name}'
    if iid in existing:
        print('skip (already in images.csv):', iid); continue
    im = Image.open(f)
    im = im.convert('RGBA') if im.mode in ('P', 'LA', 'RGBA') else im.convert('RGB')
    W, H = im.size
    sizes = [min(900, W)] + ([min(2000, W)] if W > 900 else [])
    paths = []
    for w in sizes:
        r = im if w == W else im.resize((w, round(H * w / W)), Image.LANCZOS)
        p = f'images/{iid}-{w}.webp'
        r.save(os.path.join(ROOT, p), 'WEBP', quality=85, method=4)
        paths.append(p)
    th = im.convert('RGB'); th.thumbnail((420, 420), Image.LANCZOS)
    tp = f'images/{iid}-thumb.webp'; th.save(os.path.join(ROOT, tp), 'WEBP', quality=78, method=4)
    hue = strongest_hue(im)
    q = im.convert('RGB').resize((64, 64)).quantize(5, kmeans=4)
    i = sorted(q.getcolors(), reverse=True)[0][1]
    color = '#%02x%02x%02x' % tuple(q.getpalette()[i * 3:i * 3 + 3])
    rows.append({'id': iid, 'type': 'ART', 'title': '', 'year': '20XX', 'date': '', 'project': project, 'home_grid': 'yes', 'src': paths[-1], 'src_small': paths[0],
                 'src_thumb': tp, 'width': W, 'height': H, 'color': color, 'hue': hue})
    print('added', iid)

new_file = not os.path.exists(CSV)
with open(CSV, 'a', newline='') as f:
    w = csv.DictWriter(f, fieldnames=FIELDS)
    if new_file: w.writeheader()
    w.writerows(rows)
