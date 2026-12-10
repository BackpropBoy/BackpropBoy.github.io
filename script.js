{
document.documentElement.classList.add('js');
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- nav ---------- */
const burger = $('#burger'), links = $('#links');
burger.addEventListener('click', () => {
  const o = links.classList.toggle('open');
  burger.setAttribute('aria-expanded', o);
  burger.textContent = o ? '✕' : '☰';
});
links.addEventListener('click', e => { if (e.target.tagName === 'A') { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); burger.textContent = '☰'; } });
const navObs = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}), {rootMargin: '-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s => navObs.observe(s));

/* ---------- theme toggle ---------- */
const root = document.documentElement, themeBtn = $('#theme'), sysDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : sysDark.matches;
function syncTheme() {
  const d = isDark();
  root.classList.toggle('is-dark', d);
  themeBtn.setAttribute('aria-label', d ? 'Switch to light theme' : 'Switch to dark theme');
}
themeBtn.addEventListener('click', () => {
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
const cv = $('#sat'), cx = cv.getContext('2d');
let sweep = .55, t0 = performance.now(), running = true;
function sizeCanvas() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; }
function frame(now) {
  const W = cv.width, H = cv.height;
  if (!reduce) sweep = .5 + .42 * Math.sin((now - t0) / 4200);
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
  const grd = cx.createLinearGradient(sx - 40, 0, sx + 2, 0); grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(255,255,255,.35)');
  cx.fillStyle = grd; cx.fillRect(sx - 40, 0, 42, H);
  cx.fillStyle = '#fff'; cx.fillRect(sx - 1, 0, 2, H);
  if (running && !reduce) requestAnimationFrame(frame);
}
const sceneRO = new ResizeObserver(() => { sizeCanvas(); frame(performance.now()); });
sceneRO.observe(cv);
const sceneIO = new IntersectionObserver(([e]) => { const was = running; running = e.isIntersecting; if (running && !was && !reduce) requestAnimationFrame(frame); });
sceneIO.observe(cv);

/* ---------- band explorer ---------- */
const BANDS = [
  ['B01',443,60,'Coastal aerosol'],['B02',490,10,'Blue'],['B03',560,10,'Green'],['B04',665,10,'Red'],
  ['B05',705,20,'Red edge'],['B06',740,20,'Red edge'],['B07',783,20,'Red edge'],['B08',842,10,'Near-infrared'],
  ['B8A',865,20,'Narrow NIR'],['B09',945,60,'Water vapour'],['B10',1375,60,'Cirrus'],['B11',1610,20,'SWIR'],['B12',2190,20,'SWIR']];
const SETS = {rgb:['B02','B03','B04'], nir:['B02','B03','B04','B08'], all:BANDS.map(b => b[0])};
const HUE = {B02:'#3d7be0',B03:'#3fa45b',B04:'#d9483b',B08:'#8e1f2a'};
const READ = {
  rgb:[['84.96%','TinyVGG test, ± 0.44'],['93.01%','TinyVgg2 test, ± 0.21'],['98.98%','ResNet-18, pretrained, RGB only']],
  nir:[['90.75%','TinyVGG test, ± 0.61'],['94.99%','TinyVgg2 test, ± 0.20'],['+5.79','points for TinyVGG from NIR alone']],
  all:[['95.04%','TinyVGG test, ± 0.21'],['97.18%','TinyVgg2 test, ± 0.11'],['+4.29','points from the other 9 bands together']]};
let bandKey = 'rgb';
const bsvg = $('#bandSvg');
function drawBands() {
  const W = bsvg.clientWidth, H = bsvg.clientHeight, narrow = W < 520, on = new Set(SETS[bandKey]);
  const bot = narrow ? 26 : 44, top = 8, cw = W / BANDS.length, bw = Math.min(cw * .62, 44);
  let s = `<line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" stroke="var(--line)"/>`;
  BANDS.forEach(([id, nm, res, what], i) => {
    const h = (H - bot - top) * (res === 10 ? 1 : res === 20 ? .64 : .34), x = i * cw + (cw - bw) / 2, sel = on.has(id);
    const fill = sel ? (HUE[id] || 'var(--ink)') : 'transparent';
    const tipTxt = `<b>${id} · ${what}</b><br>${nm} nm · ${res} m${sel ? '<br>Used in this setting' : ''}`;
    s += `<g data-tip="${esc(tipTxt)}"><rect x="${i * cw}" y="0" width="${cw}" height="${H}" fill="transparent"/>
      <rect x="${x}" y="${H - bot - h}" width="${bw}" height="${h}" rx="4" fill="${fill}" stroke="${sel ? 'none' : 'var(--grey)'}" stroke-dasharray="${sel ? '' : '3 3'}" style="transition:fill .35s"/></g>
      <text x="${i * cw + cw / 2}" y="${H - bot + 17}" text-anchor="middle" font-size="${narrow ? 11 : 13}" fill="var(--${sel ? 'ink' : 'mute'})" font-weight="${sel ? 700 : 400}">${id}</text>`;
    if (!narrow) s += `<text x="${i * cw + cw / 2}" y="${H - bot + 35}" text-anchor="middle" font-size="12" fill="var(--mute)">${nm}</text>`;
  });
  bsvg.innerHTML = s;
  $('#bandRead').innerHTML = READ[bandKey].map(([b, t]) => `<div class="ro"><b>${b}</b><span>${t}</span></div>`).join('');
}
const bandRO = new ResizeObserver(drawBands); bandRO.observe(bsvg);

function seg(id, fn) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    fn(b.dataset.k);
  });
}
seg('#bandSeg', k => { bandKey = k; drawBands(); });

/* ---------- experiment rows ---------- */
const M = {res:['ResNet-18','var(--red)'], tv:['TinyVGG','var(--blue)'], tv2:['TinyVgg2','var(--ochre)']};
// [model, setting, valMean, valStd, testMean, testStd]
const R = {
  aug:[['res','No augmentation',98.73,.12,98.57,.02],['res','Flip + crop',98.95,.01,98.98,.05],['res','TrivialAugment',98.81,.03,98.93,.12],
       ['tv','No augmentation',84.21,.72,84.33,.85],['tv','Flip + crop',84.27,.41,84.96,.44],['tv','TrivialAugment',84.60,.26,85.17,.53]],
  bands:[['tv','RGB',84.27,.41,84.96,.44],['tv','RGB + NIR',91.01,.48,90.75,.61],['tv','All 13 bands',94.67,.26,95.04,.21]],
  size:[['tv','RGB',84.27,.41,84.96,.44],['tv2','RGB',92.44,.27,93.01,.21],['tv','RGB + NIR',91.01,.48,90.75,.61],
        ['tv2','RGB + NIR',95.14,.33,94.99,.20],['tv','All 13 bands',94.67,.26,95.04,.21],['tv2','All 13 bands',97.20,.04,97.18,.11]]};
const NOTE = {
  aug:'RGB input, each model at its own learning rate, 30 epochs. ResNet-18 gained a small but consistent +0.41 from flip + crop. TinyVGG stayed at 84–85% whatever the augmentation; its training accuracy fell below validation, so it was too small, not overfitting.',
  bands:'TinyVGG, flip + crop, learning rate 0.003. Only the first conv layer changes (3 → 4 → 13 channels). Every run with more bands beat every run with fewer, on validation and test.',
  size:'TinyVgg2 has 64 filters and BatchNorm, with its own learning-rate search (0.0003). The bigger model gained +8.05 on RGB and +2.14 on all 13 bands, so extra bands mattered less once capacity rose.',
  all:'Every setting from the three experiments, sorted by accuracy. RGB-only ResNet-18 sits on top.'};
const LO = 82, HI = 100, pos = v => ((Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO)) * 100;
$('#ticks').innerHTML = [82,85,88,91,94,97,100].map(t => `<span style="left:${pos(t)}%">${t}%</span>`).join('');
let expKey = 'aug', split = 't';
function drawRows() {
  let rows = expKey === 'all'
    ? [...R.aug, ...R.bands.slice(1), ...R.size.filter(r => r[0] === 'tv2')]
    : R[expKey].slice();
  const mi = split === 't' ? 4 : 2;
  if (expKey === 'all') rows.sort((a, b) => b[mi] - a[mi]);
  const best = Math.max(...rows.map(r => r[mi]));
  $('#expNote').textContent = NOTE[expKey];
  $('#rows').innerHTML = rows.map(r => {
    const [m, set] = r, mean = r[mi], sd = r[mi + 1], [name, col] = M[m];
    const tipTxt = `<b>${name} · ${set}</b><br>${split === 't' ? 'Test' : 'Validation'}: ${mean.toFixed(2)} ± ${sd.toFixed(2)}%<br>Range across seeds ≈ ${(mean - sd).toFixed(2)}–${(mean + sd).toFixed(2)}`;
    return `<div class="row${mean === best ? ' best' : ''}" data-tip="${esc(tipTxt)}">
      <div class="lab">${set}<small>${name}</small></div>
      <div class="track" style="color:${col}">
        <span class="err" style="left:${pos(mean - sd)}%;width:${pos(mean + sd) - pos(mean - sd)}%"></span>
        <span class="dot" style="left:${pos(mean)}%"></span></div>
      <div class="val"><b>${mean.toFixed(2)}</b> ± ${sd.toFixed(2)}</div></div>`;
  }).join('');
}
seg('#expSeg', k => { expKey = k; drawRows(); });
seg('#splitSeg', k => { split = k; drawRows(); });
drawRows();

/* ---------- diverging bars ---------- */
function diverge(el, data, max, posCol, negCol, fmt) {
  $(el).innerHTML = data.map(([k, v, note]) => {
    const w = Math.abs(v) / max * 50, neg = v < 0;
    return `<div class="dr" data-tip="${esc(`<b>${k}</b><br>${fmt(v)}${note ? '<br>' + note : ''}`)}"><span>${k}</span>
      <div class="dt"><i class="${neg ? 'n' : ''}" style="left:${neg ? 50 - w : 50}%;width:${w}%;background:${neg ? negCol : posCol}"></i></div>
      <span class="v">${fmt(v)}</span></div>`;
  }).join('');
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
  ['TinyVgg2',{'0.0001':70.7,'0.0003':76.2},'0.0003']];
$('#lr').innerHTML = `<thead><tr><th>Model</th>${LRS.map(l => `<th class="n">${l}</th>`).join('')}<th class="n">Picked</th></tr></thead><tbody>` +
  LRD.map(([m, d, p]) => `<tr><td>${m}</td>${LRS.map(l => d[l] === undefined ? '<td class="n small">—</td>' : `<td class="n">${l === p ? `<b>${d[l]}%</b>` : d[l] + '%'}</td>`).join('')}<td class="n"><span class="pill">${p}</span></td></tr>`).join('') +
  `</tbody>`;
$('#lr').insertAdjacentHTML('afterend', '<p class="small" style="margin-top:10px">* jumped around between epochs. — not tried, or for TinyVgg2’s larger values, output not saved.</p>');

/* ---------- reveal ---------- */
const rvObs = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  rvObs.unobserve(e.target);
}), {threshold: .12});
document.querySelectorAll('.rv').forEach(el => rvObs.observe(el));
// safety net: never leave a section hidden
setTimeout(() => document.querySelectorAll('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }), 1500);
}
