# hues by hh

<p align="center"><img src="readme/banner.jpg" width="100%" alt="Every artwork on the site, sorted by hue"></p>
<p align="center"><sub>All 80 pieces, sorted by hue. As of December 2026.</sub></p>

<p align="center">
  <img src="readme/home-1-red-mac.jpg" width="49%" alt="Home page, reds and oranges">
  <img src="readme/home-2-gold-mac.jpg" width="49%" alt="Home page, golds and greens">
</p>
<p align="center">
  <img src="readme/home-3-teal-mac.jpg" width="49%" alt="Home page, teals">
  <img src="readme/home-4-blue-mac.jpg" width="49%" alt="Home page, blues">
</p>
<p align="center"><sub>The home page. Every visit opens on a different slice of the color wheel, drawn at random.</sub></p>

<p align="center"><img src="readme/devices-v2.jpg" width="100%" alt="The home page on a laptop, a tablet and a phone"></p>
<p align="center"><sub>Same page, three screens, drawn to scale. The grid re-packs its columns to fit whatever it lands on, and always fits on one screen.</sub></p>

## The color bar

<p align="center"><img src="readme/huebar-all.png" width="100%" alt="Color bar with every hue selected"></p>
<p align="center"><sub>All colors.</sub></p>
<p align="center"><img src="readme/huebar-subset.png" width="100%" alt="Color bar with a slice of blues selected"></p>
<p align="center"><sub>A slice. Ticks outside it fade back, and the grid shows only what's inside.</sub></p>

> **The Color Bar**<br>
> *Hue data, JavaScript, CSS. 2026.*
>
> There is no rainbow here. Each tick is one painting, placed at that painting's strongest color and drawn in it. The gaps are real: this collection leans warm and blue, and has very little green. Drag either handle, or slide the band, and the grid follows.

How it's made, in two steps:

```python
# tools/add_images.py: every new image gets one number, its strongest hue (0 to 359)
hsv = im.resize((80, 80)).convert("HSV")
bins = [0] * 36                                 # the color wheel in 36 slices of 10°
for h, s, v in hsv.getdata():
    if v > 30:                                  # skip near-black pixels
        bins[h * 36 // 256] += s / 255 * v / 255  # vivid, bright pixels count most
# the winning slice, refined to a weighted average, goes in images.csv as `hue`
```

```js
// app.js: one 2px tick per artwork, at its hue, in its hue (muted so it stays quiet)
tickBox.innerHTML = all.map(r =>
  `<i style="left:${r.hue / 360 * 100}%; --k:hsl(${r.hue} 46% 56%)"></i>`
).join('');
```

A static portfolio site: plain HTML, CSS and JavaScript, no build step. It runs as-is on GitHub Pages.

## What's where

| File | What it does |
| --- | --- |
| `index.html` | The page shell: header, footer, artwork viewer |
| `images/` | **Every image on the site**, in one folder, as WebP (a small `-900` copy plus a full-size copy) |
| `images.csv` | **The source of truth for images and videos.** One row each: `id`, `type`, `title`, `year`, `date`, `project`, `home_grid`, `src`, `src_small`, `src_thumb`, `width`, `height`, `color`, `hue` |
| `readme/` | The images in this README. Not used by the site |
| `data.js` | Page content: projects, years, intro text. Refers to images **by id only** |
| `app.js` | Loads `images.csv`, then renders pages from `data.js` (hash routes like `#hawaii-horizons`) |
| `styles.css` | The whole look |
| `tools/add_images.py` | Converts new artwork into web images and appends rows to `images.csv` |

### The home page

The home page is a color mosaic: a hue slider over up to 20 pieces of artwork, shown whole (never cropped) in Pinterest-style columns. Each column gets its own width so all the columns end at the same height, which keeps the whole mosaic a clean rectangle that fits the screen without scrolling. Pieces stay in color order, flowing column by column. Drag either end of the slider to widen or narrow the color range, drag the middle to slide it along, or tap anywhere on the bar to jump there. When more than 20 pieces match, the range is split into 20 even slices and one piece is drawn at random from each, so every visit shows a new mix that still spans the colors. Within a visit the picks stay put, so sliding away and back shows the same pieces. It all happens in the browser: no server, no extra downloads. Clicking a tile opens it with its title and year.

Which pieces appear: rows with `home_grid` set to `yes` (and a `hue`). Set it to `no` to keep a piece off the home page; covers, references, logos, the Class of 2023 merchandise art, the Gaieties projections, Flippin’ scoops and Car wash at night are `no`. `hue` is the artwork's strongest color, 0–359 on the color wheel (0 red, 120 green, 240 blue); edit it by hand if a piece lands in the wrong place. `src_thumb` is the small square-ish image the grid uses. `year` is shown for artwork and `date` (the day a reference photo or video was taken) for references, under the image and in the viewer. `date` can be a full day (`05/18/2023`), just a month (`11/2022`), or blank when it doesn't apply (blank hides the date line). `20XX` and `XX/XX/XXXX` mark ones still to fill in.

### How images work

`type` is one of:
- `ART`: your artwork (covers included)
- `REF_IMG`: reference photos and other photos (show night, setup, swag, NASA references)
- `REF_VIDEO`: reference videos. `src` is either an `.mp4` in `images/` (plays muted on a loop while on screen, with `src_small` as its poster frame) or an embed URL (Adobe or YouTube); width and height set the frame's shape. To add a clip: `ffmpeg -i clip.MOV -an -vf scale=540:-2,format=yuv420p -c:v libx264 -crf 26 -movflags +faststart images/<id>.mp4`
- `LOGO`: the initials mark, favicon and home screen icon (used in `index.html`)

In a painting/reference pair in `data.js`, `ref` can point at a `REF_IMG` or a `REF_VIDEO`; the page shows the right one and labels it.

An image is defined once, in `images.csv`, and used anywhere by its id. The same id can appear in a gallery, as a cover and as the home hero; change its title or file in the CSV and every place updates. `title` doubles as the caption and alt text. `color` is the placeholder shown while the image loads. If `data.js` names an id the CSV doesn't have, the browser console says which one.

Because the site fetches `images.csv`, preview it through a local server rather than opening the file directly:
```
python3 -m http.server
```
then visit http://localhost:8000.

## Editing

- **Text:** edit `data.js`. Intro paragraphs accept simple HTML (`<em>`, `<a>`).
- **Captions:** edit the `title` column in `images.csv`. (Painting/reference pairs also take a `cap` in `data.js`.)
- **Reorder projects:** move the project objects in the `projects` array.
- **Home hero:** the `HERO` id at the top of `app.js`.

### Block types inside a project section

`masonry` (columns of images), `grid` (`cols: 2` or `3`), `stack` (full width, one per row), `feature` (one big image),
`pairs` (painting next to a reference photo or video), `list` (numbered notes).

### Adding a new project

1. `python3 tools/add_images.py ~/path/to/artwork new-project-slug`
2. Fill in titles for the new rows in `images.csv`.
3. Copy an existing project in `data.js`, change its `slug`, `title`, `year`, `intro`, set `cover` to an image id, and list image ids in its blocks.

## Publishing on GitHub Pages

1. Create a repository on GitHub. Name it `<your-username>.github.io` to get the site at that address, or use any name to get `<your-username>.github.io/<repo>/`.
2. Push this folder:
   ```
   git init && git add . && git commit -m "Art studio site"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo>.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**. The site goes live in a minute or two.

Old Adobe Portfolio paths are mapped too: `#su-scenes`, `#stanford-university-snapshots`, `#frost` and the rest land on their new pages.
