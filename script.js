{
document.documentElement.classList.add('js');
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const raf2 = fn => requestAnimationFrame(() => requestAnimationFrame(fn));

/* ---------- reveal plumbing: run callbacks when a .rv block scrolls in ---------- */
const pending = new Map();
function show(el) {
  if (el.classList.contains('in')) return;
  el.classList.add('in');
  (pending.get(el) || []).forEach(f => f());
  pending.delete(el);
}
// run fn once the node's .rv block is visible (now, if it already is)
function whenShown(node, fn) {
  const rv = node.closest('.rv');
  if (!rv || reduce || rv.classList.contains('in')) { raf2(fn); return; }
  if (!pending.has(rv)) pending.set(rv, []);
  pending.get(rv).push(fn);
}

/* ---------- count-up numbers ---------- */
const numOf = s => { const m = /([\d,]*\.?\d+)/.exec(s || ''); return m ? parseFloat(m[1].replace(/,/g, '')) : null; };
function countUp(el, to, from = 0, dur = 1100, delay = 0) {
  const m = /^([^\d]*)([\d,]*\.?\d+)(.*)$/.exec(to);
  if (!m || reduce) { el.textContent = to; return; }
  const [, pre, num, suf] = m, target = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] || '').length, comma = num.includes(',');
  const fmt = v => pre + (comma ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec)) + suf;
  const t0 = performance.now() + delay;
  cancelAnimationFrame(el._raf);
  el.textContent = fmt(from); // start value shows immediately, so the final value never flashes first
  const step = now => {
    const p = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - (1 - p) ** 3;
    el.textContent = p < 1 ? fmt(from + (target - from) * e) : to;
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

/* ---------- nav ---------- */
const burger = $('#burger'), links = $('#links');
burger.addEventListener('click', () => {
  const o = links.classList.toggle('open');
  burger.setAttribute('aria-expanded', o);
  burger.textContent = o ? '✕' : '☰';
});
links.addEventListener('click', e => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); burger.textContent = '☰'; } });
const navObs = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}), {rootMargin: '-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s => navObs.observe(s));

/* ---------- scroll: progress line, nav shadow, back-to-top ---------- */
const prog = $('#progress'), nav = $('.nav'), toTop = $('#totop');
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  nav.classList.toggle('scrolled', y > 8);
  toTop.classList.toggle('show', y > innerHeight * 1.2);
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, {passive: true});
addEventListener('resize', onScroll);
onScroll();
toTop.addEventListener('click', () => scrollTo({top: 0, behavior: reduce ? 'auto' : 'smooth'}));

/* ---------- theme toggle ---------- */
const root = document.documentElement, themeBtn = $('#theme'), sysDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : sysDark.matches;
let themeT;
function syncTheme() {
  const d = isDark();
  root.classList.toggle('is-dark', d);
  themeBtn.setAttribute('aria-label', d ? 'Switch to light theme' : 'Switch to dark theme');
}
themeBtn.addEventListener('click', () => {
  if (!reduce) { root.classList.add('theming'); clearTimeout(themeT); themeT = setTimeout(() => root.classList.remove('theming'), 450); }
  const next = isDark() ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
  syncTheme();
});
sysDark.addEventListener('change', syncTheme);
syncTheme();

/* ---------- tooltip ---------- */
const tip = $('#tip');
document.addEventListener('pointermove', e => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (!t) { tip.classList.remove('on'); return; }
  tip.innerHTML = t.dataset.tip;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
  const y = e.clientY - tip.offsetHeight - 12 < 8 ? e.clientY + 18 : e.clientY - tip.offsetHeight - 12;
  tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on');
});

/* ---------- hero: letter-by-letter name, count-up stats ---------- */
const h1 = $('.hero h1'), heroName = h1.textContent;
h1.setAttribute('aria-label', heroName);
h1.innerHTML = [...heroName].map((ch, i) => ch === ' ' ? ' ' : `<span class="ch" aria-hidden="true" style="--i:${i}">${esc(ch)}</span>`).join('');
document.querySelectorAll('.stat b').forEach((b, i) => countUp(b, b.textContent, 0, 1400, 550 + i * 90));

/* ---------- hero: procedural satellite scene ---------- */
const GW = 200, GH = 110;
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sm = t => t * t * (3 - 2 * t);
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .1;
// [true colour, false colour (NIR->R, R->G, G->B)]
const PAL = {
  water:[[29,59,74],[8,16,22]], forest:[[40,70,38],[150,30,32]], crop:[[107,138,62],[226,80,70]],
  crop2:[[84,112,48],[196,62,58]], pasture:[[128,152,84],[214,70,64]], soil:[[160,138,100],[132,118,110]],
  roof:[[185,178,166],[150,168,172]], street:[[110,108,104],[96,110,116]], road:[[150,146,138],[156,166,170]], sand:[[190,176,140],[176,160,150]]
};
function classify(x, y) {
  const rv = GH * .62 + Math.sin(x * .045) * 11 + Math.sin(x * .013 + 1) * 9;
  const dr = Math.abs(y - rv);
  if (dr < 2.4 + noise(x * .2, 3) * 1.2) return 'water';
  if (dr < 3.4) return 'sand';
  const lx = (x - GW * .83) / 16, ly = (y - GH * .24) / 11;
  if (lx * lx + ly * ly < .8 + fbm(x * .15, y * .15) * .5) return 'water';
  if (Math.abs(x - (GW * .36 + (y - GH / 2) * .55)) < .9) return 'road';
  const ux = x - GW * .14, uy = y - GH * .28;
  if (ux * ux / 900 + uy * uy / 300 < 1 + (fbm(x * .1, y * .1) - .5)) return (x % 6 < 5 && y % 5 < 4) ? 'roof' : 'street';
  if (fbm(x * .055 + 9, y * .055) > .6) return 'forest';
  const fx = Math.floor((x + 3) / 15), fy = Math.floor(y / 11), k = hash(fx, fy);
  if (k < .36) return (Math.floor(x / 2) % 2) ? 'crop' : 'crop2';
  if (k < .62) return 'pasture';
  if (k < .74) return 'soil';
  return (y % 3) ? 'crop2' : 'crop';
}
function paint(mode) {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH;
  const g = c.getContext('2d'), img = g.createImageData(GW, GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const col = PAL[classify(x, y)][mode], j = (hash(x + 77, y + 13) - .5) * 18, i = (y * GW + x) * 4;
    img.data[i] = col[0] + j; img.data[i + 1] = col[1] + j; img.data[i + 2] = col[2] + j; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
const rgb = paint(0), nir = paint(1);
const scene = $('#scene'), cv = $('#sat'), cx = cv.getContext('2d');
let sweep = .55, target = null, t0 = performance.now(), running = true;
function sizeCanvas() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; }
function frame(now) {
  const W = cv.width, H = cv.height, d = (W / cv.clientWidth) || 1;
  if (!reduce) {
    const goal = target ?? (.5 + .42 * Math.sin((now - t0) / 4200));
    sweep += (goal - sweep) * (target === null ? .04 : .22);
  }
  const sc = Math.max(W / GW, H / GH), dw = GW * sc, dh = GH * sc, ox = (W - dw) / 2, oy = (H - dh) / 2;
  cx.imageSmoothingEnabled = false;
  cx.drawImage(rgb, ox, oy, dw, dh);
  const sx = W * sweep;
  cx.save(); cx.beginPath(); cx.rect(0, 0, sx, H); cx.clip(); cx.drawImage(nir, ox, oy, dw, dh); cx.restore();
  // 64px tile grid, like EuroSAT patches
  const tile = sc * 20; cx.strokeStyle = 'rgba(255,255,255,.10)'; cx.lineWidth = 1;
  cx.beginPath();
  for (let x = ox % tile; x < W; x += tile) { cx.moveTo(x, 0); cx.lineTo(x, H); }
  for (let y = oy % tile; y < H; y += tile) { cx.moveTo(0, y); cx.lineTo(W, y); }
  cx.stroke();
  const grd = cx.createLinearGradient(sx - 40 * d, 0, sx + 2, 0); grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(255,255,255,.35)');
  cx.fillStyle = grd; cx.fillRect(sx - 40 * d, 0, 40 * d + 2, H);
  cx.fillStyle = '#fff'; cx.fillRect(sx - d, 0, 2 * d, H);
  // slider handle
  const cy = H / 2, R = 17 * d;
  cx.save(); cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 14 * d;
  cx.beginPath(); cx.arc(sx, cy, R, 0, Math.PI * 2); cx.fillStyle = '#fff'; cx.fill(); cx.restore();
  cx.fillStyle = '#0f1214';
  for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(sx + s * 4 * d, cy - 5 * d); cx.lineTo(sx + s * 9 * d, cy); cx.lineTo(sx + s * 4 * d, cy + 5 * d); cx.closePath(); cx.fill(); }
  if (running && !reduce) requestAnimationFrame(frame);
}
function aim(e) {
  const r = scene.getBoundingClientRect();
  target = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  scene.classList.add('touched');
  if (reduce) { sweep = target; frame(performance.now()); }
}
scene.addEventListener('pointerdown', aim);
scene.addEventListener('pointermove', aim);
scene.addEventListener('pointerleave', () => { target = null; });
scene.addEventListener('pointercancel', () => { target = null; });
const sceneRO = new ResizeObserver(() => { sizeCanvas(); frame(performance.now()); });
sceneRO.observe(cv);
const sceneIO = new IntersectionObserver(([e]) => { const was = running; running = e.isIntersecting; if (running && !was && !reduce) requestAnimationFrame(frame); });
sceneIO.observe(cv);

/* ---------- segmented controls with a sliding indicator ---------- */
function placeInd(el, instant) {
  const b = el.querySelector('[aria-pressed=true]'), ind = el.querySelector('.ind');
  if (!b || !ind) return;
  if (instant) ind.style.transition = 'none';
  Object.assign(ind.style, {left: b.offsetLeft + 'px', top: b.offsetTop + 'px', width: b.offsetWidth + 'px', height: b.offsetHeight + 'px'});
  if (instant) { void ind.offsetWidth; ind.style.transition = ''; }
}
function seg(id, fn) {
  const el = $(id);
  el.insertAdjacentHTML('afterbegin', '<span class="ind" aria-hidden="true"></span>');
  el.classList.add('has-ind');
  const segRO = new ResizeObserver(() => placeInd(el, true)); segRO.observe(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    placeInd(el);
    fn(b.dataset.k);
  });
}

/* ---------- band explorer ---------- */
const BANDS = [
  ['B01',443,60,'Coastal aerosol'],['B02',490,10,'Blue'],['B03',560,10,'Green'],['B04',665,10,'Red'],
  ['B05',705,20,'Red edge'],['B06',740,20,'Red edge'],['B07',783,20,'Red edge'],['B08',842,10,'Near-infrared'],
  ['B8A',865,20,'Narrow NIR'],['B09',945,60,'Water vapour'],['B10',1375,60,'Cirrus'],['B11',1610,20,'SWIR'],['B12',2190,20,'SWIR']];
const SETS = {rgb:['B02','B03','B04'], nir:['B02','B03','B04','B08'], all:BANDS.map(b => b[0])};
const HUE = {B02:'#3d7be0',B03:'#3fa45b',B04:'#d9483b',B08:'#8e1f2a'};
const READ = {
  rgb:[['84.96%','TinyVGG test, ± 0.44'],['93.01%','TinyVGG2 test, ± 0.21'],['98.98%','ResNet-18, pretrained, RGB only']],
  nir:[['90.75%','TinyVGG test, ± 0.61'],['94.99%','TinyVGG2 test, ± 0.20'],['+5.79','points for TinyVGG from adding NIR to RGB']],
  all:[['95.04%','TinyVGG test, ± 0.21'],['97.18%','TinyVGG2 test, ± 0.11'],['+4.29','points from adding the other 9 bands']]};
let bandKey = 'rgb', prevOn = new Set();
const bsvg = $('#bandSvg'), bandRead = $('#bandRead');
function buildBands() {
  const W = bsvg.clientWidth, H = bsvg.clientHeight, narrow = W < 520;
  const bot = narrow ? 26 : 44, top = 8, cw = W / BANDS.length, bw = Math.min(cw * .62, 44);
  let s = `<line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" stroke="var(--line)"/>`;
  BANDS.forEach(([id, nm, res], i) => {
    const h = (H - bot - top) * (res === 10 ? 1 : res === 20 ? .64 : .34), x = i * cw + (cw - bw) / 2;
    s += `<g class="bd" data-id="${id}"><rect x="${i * cw}" y="0" width="${cw}" height="${H}" fill="transparent"/>
      <rect class="b" x="${x}" y="${H - bot - h}" width="${bw}" height="${h}" rx="4"/></g>
      <text class="bl" data-id="${id}" x="${i * cw + cw / 2}" y="${H - bot + 17}" text-anchor="middle" font-size="${narrow ? 11 : 13}">${id}</text>`;
    if (!narrow) s += `<text x="${i * cw + cw / 2}" y="${H - bot + 35}" text-anchor="middle" font-size="12" fill="var(--mute)">${nm}</text>`;
  });
  bsvg.innerHTML = s;
  updateBands(true);
}
function updateBands(first) {
  const on = new Set(SETS[bandKey]);
  bsvg.querySelectorAll('g.bd').forEach(g => {
    const id = g.dataset.id, sel = on.has(id), r = g.querySelector('.b'), [, nm, res, what] = BANDS.find(b => b[0] === id);
    Object.assign(r.style, {fill: sel ? (HUE[id] || 'var(--ink)') : 'transparent', stroke: sel ? 'transparent' : 'var(--grey)', strokeDasharray: sel ? '0' : '3 3'});
    g.dataset.tip = `<b>${id} · ${what}</b><br>${nm} nm · ${res} m${sel ? '<br>Used in this setting' : ''}`;
    if (!first && sel && !prevOn.has(id)) { r.classList.remove('pop'); void r.getBBox(); r.classList.add('pop'); }
  });
  bsvg.querySelectorAll('text.bl').forEach(t => { const sel = on.has(t.dataset.id); t.style.fill = sel ? 'var(--ink)' : 'var(--mute)'; t.style.fontWeight = sel ? 700 : 400; });
  prevOn = on;
}
function updateRead() {
  if (!bandRead.children.length) bandRead.innerHTML = READ[bandKey].map(() => '<div class="ro"><b></b><span></span></div>').join('');
  [...bandRead.children].forEach((d, i) => {
    const [val, txt] = READ[bandKey][i], b = d.querySelector('b'), from = numOf(b.textContent);
    if (from === null) b.textContent = val; else countUp(b, val, from, 700);
    d.querySelector('span').textContent = txt;
  });
}
const bandRO = new ResizeObserver(buildBands); bandRO.observe(bsvg);
updateRead();
whenShown(bandRead, () => bandRead.querySelectorAll('b').forEach((b, i) => countUp(b, READ[bandKey][i][0], 0, 1000)));
seg('#bandSeg', k => { bandKey = k; updateBands(); updateRead(); });

/* ---------- experiment rows (dots glide between views) ---------- */
const M = {res:['ResNet-18','var(--red)'], tv:['TinyVGG','var(--blue)'], tv2:['TinyVGG2','var(--ochre)']};
// [model, setting, valMean, valStd, testMean, testStd]
const R = {
  aug:[['res','No augmentation',98.73,.12,98.57,.02],['res','Flip + crop',98.95,.01,98.98,.05],['res','TrivialAugment',98.81,.03,98.93,.12],
       ['tv','No augmentation',84.21,.72,84.33,.85],['tv','Flip + crop',84.27,.41,84.96,.44],['tv','TrivialAugment',84.60,.26,85.17,.53]],
  bands:[['tv','RGB',84.27,.41,84.96,.44],['tv','RGB + NIR',91.01,.48,90.75,.61],['tv','All 13 bands',94.67,.26,95.04,.21]],
  size:[['tv','RGB',84.27,.41,84.96,.44],['tv2','RGB',92.44,.27,93.01,.21],['tv','RGB + NIR',91.01,.48,90.75,.61],
        ['tv2','RGB + NIR',95.14,.33,94.99,.20],['tv','All 13 bands',94.67,.26,95.04,.21],['tv2','All 13 bands',97.20,.04,97.18,.11]]};
const NOTE = {
  aug:'RGB input, each model at its own learning rate, 30 epochs. ResNet-18 gained a small but consistent +0.41 from flip + crop. TinyVGG stayed at 84–85% whatever the augmentation. Without augmentation it overfit (98% train vs 84% validation); TrivialAugment removed that gap (81% train vs 85% validation), yet validation did not improve, so the real limit was model size, which the bigger CNN later confirmed.',
  bands:'TinyVGG, flip + crop, learning rate 0.003. Only the first conv layer changes (3 → 4 → 13 channels). Every run with more bands beat every run with fewer, on validation and test.',
  size:'TinyVGG2 has 64 filters and BatchNorm, with its own learning-rate search (0.0003). The bigger model gained +8.05 on RGB and +2.14 on all 13 bands, so extra bands mattered less once capacity rose.',
  all:'Every setting from the three experiments, sorted by accuracy. RGB-only ResNet-18 sits on top.'};
const LO = 82, HI = 100, pos = v => ((Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO)) * 100;
$('#ticks').innerHTML = [82,85,88,91,94,97,100].map(t => `<span style="left:${pos(t)}%">${t}%</span>`).join('');
let expKey = 'aug', split = 't', prevRows = [], firstRows = true;
function drawRows() {
  const rows = expKey === 'all'
    ? [...R.aug, ...R.bands.slice(1), ...R.size.filter(r => r[0] === 'tv2')]
    : R[expKey].slice();
  const mi = split === 't' ? 4 : 2;
  if (expKey === 'all') rows.sort((a, b) => b[mi] - a[mi]);
  const best = Math.max(...rows.map(r => r[mi]));
  const goal = rows.map(r => ({d: pos(r[mi]), l: pos(r[mi] - r[mi + 1]), w: pos(r[mi] + r[mi + 1]) - pos(r[mi] - r[mi + 1])}));
  $('#expNote').textContent = NOTE[expKey];
  const box = $('#rows');
  box.innerHTML = rows.map((r, i) => {
    const [m, set] = r, mean = r[mi], sd = r[mi + 1], [name, col] = M[m], s = prevRows[i] || {d: 0, l: 0, w: 0};
    const tipTxt = `<b>${name} · ${set}</b><br>${split === 't' ? 'Test' : 'Validation'}: ${mean.toFixed(2)} ± ${sd.toFixed(2)}%<br>Range across seeds ≈ ${(mean - sd).toFixed(2)}–${(mean + sd).toFixed(2)}`;
    return `<div class="row${mean === best ? ' best' : ''}" style="--d:${i * 45}ms" data-tip="${esc(tipTxt)}">
      <div class="lab">${set}<small>${name}</small></div>
      <div class="track" style="color:${col}">
        <span class="err" style="left:${s.l}%;width:${s.w}%"></span>
        <span class="dot" style="left:${s.d}%"></span></div>
      <div class="val"><b>${mean.toFixed(2)}</b> ± ${sd.toFixed(2)}</div></div>`;
  }).join('');
  const apply = () => box.querySelectorAll('.row').forEach((row, i) => {
    const g = goal[i], err = row.querySelector('.err');
    err.style.left = g.l + '%'; err.style.width = g.w + '%';
    row.querySelector('.dot').style.left = g.d + '%';
  });
  if (firstRows) { firstRows = false; whenShown(box, apply); } else raf2(apply);
  prevRows = goal;
}
seg('#expSeg', k => { expKey = k; drawRows(); });
seg('#splitSeg', k => { split = k; drawRows(); });
drawRows();

/* ---------- diverging bars (grow from the zero line) ---------- */
function diverge(el, data, max, posCol, negCol, fmt) {
  const box = $(el);
  box.innerHTML = data.map(([k, v, note], i) => {
    const w = Math.abs(v) / max * 50, neg = v < 0;
    return `<div class="dr" data-tip="${esc(`<b>${k}</b><br>${fmt(v)}${note ? '<br>' + note : ''}`)}"><span>${k}</span>
      <div class="dt"><i class="${neg ? 'n' : ''}" data-l="${neg ? 50 - w : 50}" data-w="${w}" style="left:50%;width:0;background:${neg ? negCol : posCol};--d:${i * 55}ms"></i></div>
      <span class="v">${fmt(v)}</span></div>`;
  }).join('');
  whenShown(box, () => box.querySelectorAll('.dt i').forEach(b => { b.style.left = b.dataset.l + '%'; b.style.width = b.dataset.w + '%'; }));
}
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
diverge('#gain', [['River',9.07,'88.47 → 97.54%'],['SeaLake',4.43,'93.27 → 97.70%'],['AnnualCrop',4.19,'88.76 → 92.95%'],['PermanentCrop',2.97,'87.55 → 90.52%'],
  ['Herbaceous veg.',2.44,'92.84 → 95.29%'],['Highway',2.42,'88.31 → 90.73%'],['Industrial',-0.40,'94.21 → 93.81%'],['Residential',-0.54,'99.64 → 99.10%'],
  ['Forest',-0.99,'99.18 → 98.19%'],['Pasture',-1.52,'95.45 → 93.94%']], 10, 'var(--blue)', 'var(--ochre)', sgn);
diverge('#ndvi', [['Forest',.72],['Pasture',.66],['Highway',.44],['Herbaceous veg.',.37],['PermanentCrop',.37],['AnnualCrop',.36],
  ['Residential',.36],['River',.32],['Industrial',.22],['SeaLake',-.25]], 1, 'var(--red)', 'var(--blue)', sgn);

/* ---------- LR table ---------- */
const LRS = ['0.00003','0.0001','0.0003','0.001','0.003','0.01'];
const LRD = [['ResNet-18',{'0.00003':98.0,'0.0001':98.2,'0.0003':96.2,'0.001':'94.7*'},'0.0001'],
  ['TinyVGG',{'0.0003':59.4,'0.001':67.0,'0.003':76.8,'0.01':69.6},'0.003'],
  ['TinyVGG2',{'0.0001':70.7,'0.0003':76.2},'0.0003']];
$('#lr').innerHTML = `<thead><tr><th>Model</th>${LRS.map(l => `<th class="n">${l}</th>`).join('')}<th class="n">Picked</th></tr></thead><tbody>` +
  LRD.map(([m, d, p]) => `<tr><td>${m}</td>${LRS.map(l => d[l] === undefined ? '<td class="n small">—</td>' : `<td class="n">${l === p ? `<b>${d[l]}%</b>` : String(d[l]).replace('*', '') + '%' + (String(d[l]).includes('*') ? '*' : '')}</td>`).join('')}<td class="n"><span class="pill">${p}</span></td></tr>`).join('') +
  `</tbody>`;
$('#lr').insertAdjacentHTML('afterend', '<p class="small" style="margin-top:10px">* jumped around between epochs. — not tried, or for TinyVGG2’s larger values, output not saved.</p>');

/* ---------- reveal ---------- */
const rvObs = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  show(e.target);
  rvObs.unobserve(e.target);
}), {threshold: .12});
document.querySelectorAll('.rv').forEach(el => rvObs.observe(el));
// safety net: never leave an on-screen section waiting
setTimeout(() => document.querySelectorAll('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) show(el); }), 1500);
}
