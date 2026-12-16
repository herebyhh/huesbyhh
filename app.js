/* hues by hh: tiny hash router + renderers. Content lives in data.js. */
{
const S = window.SITE;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const projects = S.projects.filter(p => p.kind === 'project');
const personal = S.projects.filter(p => p.kind === 'personal');
const bySlug = Object.fromEntries(S.projects.map(p => [p.slug, p]));

// Old Adobe Portfolio paths, so old links still land somewhere sensible
const ALIAS = {
  'project-galleries':'projects', 'personal-collections':'personal', 'copy-of-2025-present':'same-place-different-hour',
  'travellers-sanctuary':'travellers-tranquility', 'su-scenes':'stanford-scenes', 'stanford-university-snapshots':'stanford-scenes',
  'stanford-fund':'class-of-2023', 'gaieties-stanford-2022':'gaieties-2022', 'concept-art-for-nasa':'nasa-concept-art',
  'copy-of-2020-2024':'personal-2025-present', 'copy-of-personal-works':'personal-2020-2024', 'main-gallery':'personal-2016-2019',
  'su-gaieties':'gaieties-2022', 'frost':'', 'accolades':''
};

/* ---------- images.csv: the one source of truth for every image ---------- */
const IMG = {};
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
const MISSING = { id: '?', type: 'ART', year: '20XX', date: '', grid: false, hue: '', thumb: '', src: '', small: '', w: 4, h: 3, c: '#eee', cap: '' };
const img = id => IMG[id] || (console.warn('images.csv has no image with id:', id), { ...MISSING, id });
// Swap every image id in data.js for its record from images.csv
function hydrate() {
  for (const p of S.projects) {
    p.cover = img(p.cover);
    for (const s of p.sections) for (const b of s.blocks) {
      (b.images || []).concat(b.image || [], (b.items || []).map(it => it.art)).forEach(id => { if (typeof id === 'string') projectOf[id] = p; });
      if (b.images) b.images = b.images.map(img);
      if (b.image) b.image = img(b.image);
      if (b.items && b.t === 'pairs') b.items.forEach(it => { it.art = img(it.art); if (it.ref) it.ref = img(it.ref); if (it.extra) it.extra = img(it.extra); });
    }
  }
}

/* ---------- helpers ---------- */
const best = im => im.src;
const srcset = im => im.small === im.src ? `${im.src} ${im.w}w` : `${im.small} ${Math.min(900, im.w)}w, ${im.src} ${im.w}w`;
const artCount = p => p.sections.reduce((n, s) => n + s.blocks.reduce((m, b) =>
  m + (b.images ? b.images.length : b.image ? 1 : b.t === 'pairs' ? b.items.length : 0), 0), 0);
const yearsSpan = list => {
  const ys = list.flatMap(p => p.year.match(/\d{4}/g) || []).map(Number);
  return `${Math.min(...ys)}–${Math.max(...ys)}`;
};

let gallery = [];
function pic(im, o = {}) {
  const ratio = o.fit ? '' : `aspect-ratio:${im.w}/${im.h};`;
  const vt = o.vt ? ` style="view-transition-name:${o.vt}"` : '';
  return `<div class="ph${o.cls ? ' ' + o.cls : ''}" style="${ratio}"><img src="${im.small}" srcset="${srcset(im)}" sizes="${o.sizes || '(max-width: 720px) 100vw, 50vw'}" width="${im.w}" height="${im.h}" alt="${esc(o.alt ?? im.cap ?? '')}" ${o.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${vt}></div>`;
}
const isRef = im => im.type === 'REF_IMG' || im.type === 'REF_VIDEO';
// artwork shows its year; reference photos and videos show the date they were taken
const when = im => isRef(im) ? im.date : im.year;
function fig(im, o = {}) {
  const i = gallery.push({ im, cap: o.lbCap || im.cap || (isRef(im) ? 'Photo' : 'Untitled'), year: when(im) }) - 1;
  const capText = [im.cap, isRef(im) && im.date ? `<span class="dt">${esc(im.date)}</span>` : ''];
  const cap = o.noCap ? '' : (im.cap || (isRef(im) && im.date)) ? `<figcaption>${im.cap ? esc(im.cap) : ''}${capText[1]}</figcaption>` : '';
  return `<figure class="f${o.rv === false ? '' : ' rv'}" data-i="${i}" tabindex="0" role="button" aria-label="View ${esc(o.lbCap || im.cap || o.alt || 'artwork')} larger">${pic(im, { ...o, alt: o.alt || im.cap })}${cap}</figure>`;
}
function video(ref, poster, title = 'Reference video') {
  // Self-hosted clips play silently on a loop while on screen; older Adobe embeds stay iframes
  if (/\.mp4$/i.test(ref.src)) return `<div class="vid vid-own" style="aspect-ratio:${ref.w}/${ref.h}">
    <video src="${esc(ref.src)}" poster="${esc(ref.small)}" muted loop playsinline preload="none" aria-label="${esc(title)}"${reduced ? ' controls' : ' data-auto'}></video></div>`;
  return `<div class="vid" style="--poster:url('${poster.small}');aspect-ratio:${poster.w}/${poster.h}">
    <iframe src="${esc(ref.src)}" loading="lazy" title="${esc(title)}" allow="fullscreen; autoplay" allowfullscreen></iframe></div>`;
}

// "Sainte-Chapelle - Paris, France" -> title over a quieter place line
const capHtml = c => { const [t, ...rest] = c.split(' - '); return `<p class="plate-cap">${esc(t)}${rest.length ? `<small>${esc(rest.join(' - '))}</small>` : ''}</p>`; };

/* ---------- blocks ---------- */
function block(b, p) {
  const alt = `${p.title} artwork`;
  switch (b.t) {
    case 'masonry': return `<div class="masonry" style="--cols:${b.cols || 3}">${b.images.map(im => fig(im, { alt, sizes: '(max-width: 640px) 100vw, 33vw' })).join('')}</div>`;
    case 'grid': return `<div class="gridn" style="--cols:${b.cols || 2}">${b.images.map(im => fig(im, { alt })).join('')}</div>`;
    case 'stack': return `<div class="stack">${b.images.map(im => fig(im, { alt, sizes: '(max-width: 1240px) 100vw, 1120px' })).join('')}</div>`;
    case 'feature': return `<div class="feature">${fig(b.image, { alt, sizes: '(max-width: 1240px) 100vw, 1120px' })}</div>`;
    case 'list': return `<ol class="eggs">${b.items.map(x => `<li class="rv">${esc(x)}</li>`).join('')}</ol>`;
    case 'pairs':
      // Photo + video with no painting (e.g. delivery day): a simple two-up
      if (b.plain) return `<div class="gridn" style="--cols:${b.cols || 2}">${b.items.map(it =>
        `${fig(it.art, { alt: `${p.title}, photo` })}<figure class="rv">${video(it.ref, it.art, it.ref.cap || 'Video')}<figcaption>${esc(it.ref.cap || 'Video')}${it.ref.date ? `<span class="dt">${esc(it.ref.date)}</span>` : ''}</figcaption></figure>${it.extra ? fig(it.extra, { alt: `${p.title}, photo` }) : ''}`).join('')}</div>`;
      return `<div class="plates">${b.items.map(it => {
        const name = it.cap || p.title;
        const isVid = it.ref.type === 'REF_VIDEO';
        const lbl = isVid ? 'Reference video' : 'Reference photo';
        const ref = isVid
          ? video(it.ref, it.art, `${name}, reference video`)
          : fig(it.ref, { rv: false, noCap: true, alt: `${name}, reference photo`, lbCap: `${name}, reference photo`, sizes: '240px' });
        return `<article class="plate rv" style="--r:${(it.art.w / it.art.h).toFixed(3)}">
          <div class="plate-art">${fig(it.art, { rv: false, noCap: true, alt: name, lbCap: name, sizes: '(max-width: 760px) 100vw, 66vw' })}</div>
          <div class="plate-side">
            ${it.cap ? capHtml(it.cap) : '<span></span>'}
            <div class="plate-ref">${ref}<span class="lbl">${lbl}${it.ref.date ? ` · ${esc(it.ref.date)}` : ''}</span></div>
          </div>
        </article>`; }).join('')}</div>`;
  }
  return '';
}

/* ---------- views ---------- */
/* ---------- home: hue slider + 8x8 mosaic ---------- */
const MAX_TILES = 20, MIN_SPAN = 20;
let hueRange = null; // set on first visit to a random 60° window (1/6 of the wheel) that has enough art to fill the grid
const START_SPAN = 60, MIN_FILL = 12;
function startRange(all) {
  const ok = [];
  for (let s = 0; s <= 360 - START_SPAN; s++) {
    const n = all.reduce((k, r) => k + (r.hue >= s && r.hue <= s + START_SPAN), 0);
    if (n >= MIN_FILL) ok.push(s);
  }
  if (!ok.length) return [0, 360];
  const s = ok[Math.floor(Math.random() * ok.length)];
  return [s, s + START_SPAN];
}
const projectOf = {};   // image id -> project, so the viewer can link back
// home_grid = yes in images.csv decides which pieces can appear on the home mosaic
function pool() {
  return Object.values(IMG).filter(r => r.grid && r.hue !== '' && !isNaN(r.hue))
    .sort((x, y) => x.hue - y.hue || x.id.localeCompare(y.id));
}
// A fresh random seed on every page load: each visit shows a different mix, but within one visit
// a given color range always shows the same pieces, so dragging back and forth doesn't flicker.
const SEED = (Math.random() * 2 ** 32) >>> 0;
const rank = id => {   // FNV-1a hash of the id, mixed with the seed: a stable random number per piece per visit
  let h = 2166136261 ^ SEED;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
};
function pickTiles(all, [lo, hi]) {
  const hit = all.filter(r => r.hue >= lo && r.hue <= hi);
  if (hit.length <= MAX_TILES) return { tiles: hit, total: hit.length };
  // too many: split the range into 20 equal slices of the color wheel's pieces and draw one at random
  // from each, so every visit is a new mix that still covers the whole spread of hues
  const step = hit.length / MAX_TILES;
  const tiles = Array.from({ length: MAX_TILES }, (_, i) => {
    const slice = hit.slice(Math.floor(i * step), Math.floor((i + 1) * step));
    return slice.reduce((a, b) => (rank(b.id) < rank(a.id) ? b : a));
  });
  return { tiles, total: hit.length };
}

/* Pinterest-style columns with no cropping that still form one clean rectangle.
   Pieces stay in hue order, split into k columns. Each column gets its own width so every
   column ends at exactly the same height; we try each k and keep the one that fills the box best. */
function splitColumns(items, k) {
  // contiguous split that balances each column's total height-per-unit-width (sum of h/w)
  const S = items.map(r => r.h / r.w), n = S.length, pre = [0];
  S.forEach(v => pre.push(pre[pre.length - 1] + v));
  const target = pre[n] / k, cost = (i, j) => (pre[j] - pre[i] - target) ** 2;
  const dp = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity)), cut = dp.map(r => r.map(() => 0));
  dp[0][0] = 0;
  for (let c = 1; c <= k; c++) for (let j = c; j <= n; j++) for (let i = c - 1; i < j; i++) {
    const v = dp[c - 1][i] + cost(i, j);
    if (v < dp[c][j]) { dp[c][j] = v; cut[c][j] = i; }
  }
  const cols = []; let j = n;
  for (let c = k; c > 0; c--) { const i = cut[c][j]; cols.unshift(items.slice(i, j)); j = i; }
  return cols;
}
function packColumns(cols, W, H, g) {
  const S = cols.map(c => c.reduce((s, r) => s + r.h / r.w, 0)), k = cols.length;
  // height at which all columns, each at its own width, exactly fill the box width
  let hh = (W - g * (k - 1) + g * cols.reduce((s, c, j) => s + (c.length - 1) / S[j], 0)) / S.reduce((s, v) => s + 1 / v, 0);
  if (hh > H) hh = H;   // too tall: fit the height instead and center the narrower rectangle
  const widths = cols.map((c, j) => (hh - g * (c.length - 1)) / S[j]);
  const total = widths.reduce((a, b) => a + b, 0) + g * (k - 1);
  const place = []; let x = (W - total) / 2;
  cols.forEach((c, j) => {
    let y = 0;
    c.forEach(r => { const h = widths[j] * r.h / r.w; place.push({ r, x, y, w: widths[j], h }); y += h + g; });
    x += widths[j] + g;
  });
  const minW = Math.min(...widths), maxW = Math.max(...widths);
  const fill = (total * hh) / (W * H) - 0.08 * Math.max(0, maxW / minW - 2.2) - (minW < 60 ? 1 : 0);
  return { place, fill, height: hh };
}
function masonry(items, W, H, g) {
  let best = null;
  for (let k = 1; k <= Math.min(items.length, 7); k++) {
    const res = packColumns(splitColumns(items, k), W, H, g);
    if (!best || res.fill > best.fill) best = res;
  }
  return best;
}

function home() {
  return {
    title: S.title,
    html: `
    <section class="studio">
      <h1 class="vh">hues by hh</h1>
      <div class="hue" id="hue">
        <div class="hue-track" id="hue-track">
          <div class="hue-band" id="hue-band" aria-hidden="true"></div>
          <div class="hue-ticks" id="hue-ticks" aria-hidden="true"></div>
          <div class="hue-h" id="h-lo" role="slider" tabindex="0" aria-label="Lowest hue" aria-valuemin="0" aria-valuemax="360"></div>
          <div class="hue-h" id="h-hi" role="slider" tabindex="0" aria-label="Highest hue" aria-valuemin="0" aria-valuemax="360"></div>
        </div>
        <div class="hue-meta"><button type="button" id="hue-reset" class="hue-reset">Show all colors</button></div>
      </div>
      <div class="mosaic-wrap" id="mosaic-wrap"><div class="mosaic" id="mosaic"></div>
      <p class="mosaic-empty" id="mosaic-empty" hidden>Nothing in this range yet. Try sliding toward another color.</p></div>
    </section>`,
    after() { mosaic(); }
  };
}

function mosaic() {
  const all = pool();
  if (!hueRange) hueRange = startRange(all);
  const grid = $('#mosaic'), track = $('#hue-track'), band = $('#hue-band');
  const hLo = $('#h-lo'), hHi = $('#h-hi'), reset = $('#hue-reset');
  const tiles = new Map();
  // the bar is a strip of ticks, one per artwork, placed at its hue: the collection's own color spread
  const tickBox = $('#hue-ticks');
  tickBox.innerHTML = all.map(r => `<i style="left:${(r.hue / 360 * 100).toFixed(2)}%;--k:hsl(${r.hue} 46% 56%)"></i>`).join('');
  const ticks = [...tickBox.children];
  const tile = r => {
    if (tiles.has(r.id)) return tiles.get(r.id);
    const b = document.createElement('button');
    b.className = 'tile'; b.type = 'button';
    b.addEventListener('animationend', () => b.classList.remove('new'));
    b.style.setProperty('--c', r.c);
    b.setAttribute('aria-label', `${r.cap || 'Untitled'}, ${r.year}`);
    b.innerHTML = `<img src="${esc(r.thumb)}" alt="" loading="lazy" decoding="async">`;
    const im = b.firstChild; im.addEventListener('load', () => im.classList.add('ok'), { once: true });
    b.addEventListener('click', () => openLb(+b.dataset.i));
    tiles.set(r.id, b); return b;
  };
  const wrap = $('#mosaic-wrap');
  let current = [];
  // lay the current tiles out in balanced rows that fill the whole box
  const layout = () => {
    const n = current.length;
    if (!n) { grid.replaceChildren(); return; }
    const W = wrap.clientWidth || 1, H = wrap.clientHeight || 1, dpr = devicePixelRatio || 1;
    const g = W < 600 ? 4 : 8;
    const { place } = masonry(current, W, H, g);
    const keep = new Set();
    place.forEach(({ r, x, y, w, h }, k) => {
      const t = tile(r), im = t.firstChild, want = Math.max(w, h) * dpr > 460 ? r.small : r.thumb;
      if (im.getAttribute('src') !== want) im.setAttribute('src', want);
      t.dataset.i = current.indexOf(r);
      const fresh = t.parentNode !== grid;   // tiles entering the grid appear in place instead of flying in
      t.style.cssText = `--c:${r.c};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px);width:${w.toFixed(1)}px;height:${h.toFixed(1)}px` + (fresh ? ';transition:none' : '');
      keep.add(t);
      if (fresh) { grid.append(t); t.classList.add('new'); requestAnimationFrame(() => requestAnimationFrame(() => (t.style.transition = ''))); }
    });
    [...grid.children].forEach(el => { if (!keep.has(el)) el.remove(); });
    // reading order follows the columns
    place.forEach(({ r }) => grid.append(tile(r)));
  };
  const ro = new ResizeObserver(() => layout()); ro.observe(wrap);
  const draw = () => {
    const [lo, hi] = hueRange, pct = v => (v / 360 * 100) + '%';
    band.style.left = pct(lo); band.style.width = pct(hi - lo);
    ticks.forEach((t, i) => t.classList.toggle('off', all[i].hue < lo || all[i].hue > hi));
    hLo.style.left = pct(lo); hHi.style.left = pct(hi);
    hLo.setAttribute('aria-valuenow', lo); hHi.setAttribute('aria-valuenow', hi);
    hLo.setAttribute('aria-valuetext', `${lo} degrees`); hHi.setAttribute('aria-valuetext', `${hi} degrees`);
    const { tiles: show, total } = pickTiles(all, hueRange);
    gallery = show.map(r => ({ im: r, cap: r.cap || 'Untitled', year: r.year, project: projectOf[r.id] }));
    current = show; layout();
    $('#mosaic-empty').hidden = show.length > 0;
    const full = lo === 0 && hi === 360;
    reset.hidden = full;
  };
  const set = (lo, hi) => {
    lo = Math.round(Math.max(0, Math.min(lo, 360 - MIN_SPAN)));
    hi = Math.round(Math.min(360, Math.max(hi, lo + MIN_SPAN)));
    if (lo === hueRange[0] && hi === hueRange[1]) return;
    hueRange = [lo, hi]; draw();
  };
  const toHue = e => { const r = track.getBoundingClientRect(); return Math.max(0, Math.min(360, (e.clientX - r.left) / r.width * 360)); };
  // drag a handle to resize, the band to slide it, or tap the track to jump the band there
  let mode = null, grab = 0;
  track.addEventListener('pointerdown', e => {
    const h = toHue(e), [lo, hi] = hueRange;
    mode = e.target === hLo ? 'lo' : e.target === hHi ? 'hi' : (h >= lo && h <= hi) ? 'move' : 'jump';
    if (mode === 'jump') { const span = hi - lo; set(h - span / 2, h + span / 2); mode = 'move'; }
    grab = h - hueRange[0];
    track.setPointerCapture(e.pointerId); e.preventDefault();
  });
  track.addEventListener('pointermove', e => {
    if (!mode) return;
    const h = toHue(e), [lo, hi] = hueRange;
    if (mode === 'lo') set(Math.min(h, hi - MIN_SPAN), hi);
    else if (mode === 'hi') set(lo, Math.max(h, lo + MIN_SPAN));
    else { const span = hi - lo; let nlo = Math.max(0, Math.min(360 - span, h - grab)); set(nlo, nlo + span); }
  });
  const end = () => (mode = null);
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  const keys = (which) => e => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -6, PageUp: 6 }[e.key];
    const [lo, hi] = hueRange;
    if (e.key === 'Home') { which === 'lo' ? set(0, hi) : set(lo, lo + MIN_SPAN); e.preventDefault(); return; }
    if (e.key === 'End') { which === 'lo' ? set(hi - MIN_SPAN, hi) : set(lo, 360); e.preventDefault(); return; }
    if (!d) return;
    const step = d * (e.shiftKey ? 30 : 5);
    which === 'lo' ? set(lo + step, hi) : set(lo, hi + step);
    e.preventDefault();
  };
  hLo.addEventListener('keydown', keys('lo')); hHi.addEventListener('keydown', keys('hi'));
  reset.addEventListener('click', () => set(0, 360));
  draw();
}

function projectsPage() {
  const card = p => `<a class="card rv" href="#${p.slug}">
      ${pic(p.cover, { fit: 1, sizes: '(max-width: 560px) 100vw, (max-width: 900px) 50vw, 400px', vt: 'cover-' + p.slug, alt: p.title })}
      <div class="card-meta"><h3>${esc(p.title)}</h3><span class="yr">${esc(p.year)}</span></div></a>`;
  return {
    title: `Projects · ${S.title}`,
    html: `<header class="page-head"><h1>Projects</h1><p>${projects.length} series, ${yearsSpan(projects)}.</p></header>
      <div class="wrap"><div class="grid">${projects.map(card).join('')}</div></div>`
  };
}

function eras() {
  return `<div class="eras">${personal.map(p => `<a class="era rv" href="#${p.slug}">
    ${pic(p.cover, { fit: 1, sizes: '(max-width: 640px) 100vw, 400px', vt: 'cover-' + p.slug, alt: p.title })}
    <div class="era-meta"><h3>${esc(p.title)}</h3><p>${artCount(p)} pieces</p></div></a>`).join('')}</div>`;
}

function personalPage() {
  return {
    title: `Personal work · ${S.title}`,
    html: `<header class="page-head"><h1>Personal work</h1><p>Pieces made for no one in particular, sorted into three eras.</p></header>
      <div class="wrap">${eras()}</div>`
  };
}

function project(p) {
  const list = p.kind === 'personal' ? personal : projects;
  const i = list.indexOf(p), nx = list[(i + 1) % list.length];
  const intro = p.intro.length ? p.intro.map(t => `<p>${t}</p>`).join('') /* trusted: authored in data.js */ : `<p>${artCount(p)} pieces</p>`;
  const sections = p.sections.map(s => {
    const head = (s.title || s.intro || s.note) ? `<header class="p-sec-head">
        <h2>${esc(s.title || '')}${s.year ? `<small>${esc(s.year)}</small>` : ''}</h2>
        <div>${(s.intro || []).map(t => `<p class="txt">${t}</p>`).join('')}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}</div>
      </header>` : '';
    return `<section class="p-sec">${head}${s.blocks.map(b => block(b, p)).join('')}</section>`;
  }).join('');
  return {
    title: `${p.title} · ${S.title}`,
    html: `
    <header class="p-head">
      <div class="crumb"><a href="#${p.kind === 'personal' ? 'personal' : 'projects'}">← ${p.kind === 'personal' ? 'Personal work' : 'Projects'}</a><span>${i + 1} / ${list.length}</span></div>
      <div><h1>${esc(p.title)}</h1><p class="p-yr">${esc(p.year)}</p></div>
      <div class="p-intro">${intro}</div>
    </header>
    ${sections}
    <a class="next" href="#${nx.slug}"><div class="next-in"><small>Next ${p.kind === 'personal' ? 'era' : 'project'}</small><h2>${esc(nx.title)}</h2></div></a>`
  };
}

/* ---------- router ---------- */
let first = true;
function route() {
  if (lb.open) lb.close();
  let h = decodeURIComponent(location.hash.slice(1));
  if (h in ALIAS) { h = ALIAS[h]; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch {} }
  gallery = [];
  const view = !h ? home() : h === 'projects' ? projectsPage() : h === 'personal' ? personalPage() : bySlug[h] ? project(bySlug[h]) : home();
  const nav = (h === 'projects' || bySlug[h]?.kind === 'project') ? 'projects' : (h === 'personal' || bySlug[h]?.kind === 'personal') ? 'personal' : h || 'home';
  const render = () => {
    document.documentElement.dataset.view = h ? 'page' : 'home';
    app.innerHTML = view.html;
    document.title = view.title;
    $$('.top nav a[data-nav]').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    window.scrollTo(0, 0);
    wire();
    view.after?.();
  };
  if (!first && document.startViewTransition && !reduced) document.startViewTransition(render); else render();
  if (!first) app.focus({ preventScroll: true });
  first = false;
}

let io, vio;
function wire() {
  $$('#app img').forEach(im => { const ok = () => im.classList.add('ok'); im.complete && im.naturalWidth ? ok() : im.addEventListener('load', ok, { once: true }); });
  io?.disconnect();
  io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(el => io.observe(el));
  vio?.disconnect();
  vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: .25 });
  $$('video[data-auto]').forEach(v => vio.observe(v));
  $$('figure.f').forEach(f => {
    const open = () => openLb(+f.dataset.i);
    f.addEventListener('click', open);
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}

/* ---------- lightbox ---------- */
const lb = $('#lb'), lbImg = $('#lb-img');
let cur = 0, lastFocus = null;
function show(n) {
  cur = (n + gallery.length) % gallery.length;
  const g = gallery[cur];
  lbImg.src = best(g.im); lbImg.alt = g.cap || 'Artwork';
  const capEl = $('#lb-cap'); capEl.replaceChildren();
  const nm = document.createElement('b'); nm.textContent = g.cap || 'Untitled'; capEl.append(nm);
  if (g.year) { const yr = document.createElement('span'); yr.textContent = g.year; capEl.append(yr); }
  const pl = $('#lb-proj');
  if (g.project) { pl.hidden = false; pl.href = '#' + g.project.slug; pl.textContent = g.project.title; } else pl.hidden = true;
  $('#lb-n').textContent = gallery.length > 1 ? `${cur + 1} / ${gallery.length}` : '';
  [1, -1].forEach(d => { const nx = gallery[(cur + d + gallery.length) % gallery.length]; if (nx) new Image().src = best(nx.im); });
}
function openLb(n) { lastFocus = document.activeElement; show(n); lb.showModal(); }
lb.addEventListener('close', () => lastFocus?.focus?.());
$('#lb-proj').addEventListener('click', () => lb.close());
$('#lb-x').addEventListener('click', () => lb.close());
$('#lb-prev').addEventListener('click', () => show(cur - 1));
$('#lb-next').addEventListener('click', () => show(cur + 1));
lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-fig')) lb.close(); });
lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1); });
let sx = null;
lbImg.addEventListener('pointerdown', e => (sx = e.clientX));
lbImg.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 48) show(cur + (e.clientX < sx ? 1 : -1)); sx = null; });

$('#yr').textContent = new Date().getFullYear();
fetch('images.csv').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => {
  for (const r of parseCSV(t)) IMG[r.id] = { id: r.id, type: r.type, src: r.src, small: r.src_small || r.src, thumb: r.src_thumb || r.src_small || r.src, w: +r.width, h: +r.height, c: r.color, cap: r.title, year: r.year || '20XX', date: r.date || '', grid: (r.home_grid || '').toLowerCase() === 'yes', hue: r.hue === '' ? '' : +r.hue };
  hydrate();
  addEventListener('hashchange', route);
  route();
}).catch(e => { app.innerHTML = `<p class="loading">Couldn’t load images.csv (${esc(e.message)}). If you opened this file directly, run a local server instead.</p>`; });
}
