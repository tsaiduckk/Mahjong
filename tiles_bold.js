/* Bold version of the traditional faces, for tiles seen small on the table (discards, flowers, called sets).
   Same art as tiles.js with heavier characters, larger circles and thicker bamboo and brush lines.
   Draws traditional mahjong tile faces as inline SVG (viewBox 44 x 60).
   Needs glyphs.js (character outlines) loaded first. */
const TilesBold = (() => {
  const BW = 1.55;   // stroke weight multiplier for small-size (table) tiles
  const INK = '#1a1a1f', GREEN = '#2b5a2f', RED = '#cf2530', BLUE = '#16161a';
  let IV = '#f5edd8';   // the tile face colour, used for cut-outs in the art (ivory or white)
  const setFace = c => { IV = c; };
  const PINK = '#d8665c', DRED = '#8f1f1f', BROWN = '#5a3a22', DGREEN = '#143a1c';
  const NUMS = '一二三四伍六七八九';

  const NAMES = (() => {
    const n = [];
    for (let i = 1; i <= 9; i++) n.push(i + ' Characters');
    for (let i = 1; i <= 9; i++) n.push(i + ' Dots');
    for (let i = 1; i <= 9; i++) n.push(i + ' Bamboo');
    n.push('East', 'South', 'West', 'North', 'Red Dragon', 'Green Dragon', 'White Dragon',
      'Plum', 'Orchid', 'Chrysanthemum', 'Bamboo flower', 'Spring', 'Summer', 'Autumn', 'Winter');
    return n;
  })();

  // Character outlines live once in a hidden sprite; every tile points at them.
  function installSprite() {
    if (document.getElementById('glyph-sprite')) return;
    const paths = Object.keys(GLYPHS).map(ch => `<path id="g${ch.codePointAt(0)}" d="${GLYPHS[ch].d}"/>`).join('');
    const holder = document.createElement('div');
    holder.innerHTML = `<svg id="glyph-sprite" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${paths}</defs></svg>`;
    document.documentElement.appendChild(holder.firstChild);
  }
  /* sprite not needed for standalone */

  // One character, centred on (cx, cy), `size` units tall per em.
  const g = (ch, cx, cy, size, fill) => {
    const G = GLYPHS[ch], s = size / 1000;
    const sw = (size > 20 ? 34 : 50) * 1000 / 1000;   // glyph-unit outline that fattens every stroke
    return `<use href="#g${ch.codePointAt(0)}" transform="translate(${(cx - G.cx * s).toFixed(2)} ${(cy + G.cy * s).toFixed(2)}) scale(${s} ${-s})" fill="${fill}" stroke="${fill}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  };

  // ---------- dots: a solid disc with four white petals cut out, like a printed set ----------
  const dot = (x, y, r, c) => {
    const pet = [45, 135, 225, 315].map(a => `<ellipse cx="${(x + r * 0.5).toFixed(2)}" cy="${y}" rx="${(r * 0.33).toFixed(2)}" ry="${(r * 0.18).toFixed(2)}" transform="rotate(${a} ${x} ${y})" fill="${IV}"/>`).join('');
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
      `<circle cx="${x}" cy="${y}" r="${(r * 0.86).toFixed(2)}" fill="none" stroke="${IV}" stroke-width="${(r * 0.06).toFixed(2)}" opacity=".7"/>` + pet;
  };

  const DOTS = {
    2: [[22, 17, 9.2, GREEN], [22, 43, 9.2, BLUE]],
    3: [[12.5, 14.5, 8.3, BLUE], [22.5, 31, 8.3, RED], [31.5, 46.5, 8.3, GREEN]],
    4: [[13, 19, 7, GREEN], [31, 19, 7, BLUE], [13, 43, 7, BLUE], [31, 43, 7, GREEN]],
    5: [[14, 17.5, 6.9, GREEN], [31, 17.5, 6.9, BLUE], [22.5, 30.4, 6.9, RED], [14, 43, 6.9, BLUE], [31, 43, 6.9, GREEN]],
    6: [[15, 12.5, 6.6, GREEN], [29, 12.5, 6.6, GREEN], [15, 32.5, 6.6, RED], [29, 32.5, 6.6, RED], [15, 47.5, 6.6, RED], [29, 47.5, 6.6, RED]],
    7: [[11.5, 10.5, 5.9, GREEN], [22, 17.5, 5.9, GREEN], [32.5, 24.5, 5.9, GREEN], [15.5, 37, 6.3, RED], [28.5, 37, 6.3, RED], [15.5, 50.5, 6.3, RED], [28.5, 50.5, 6.3, RED]],
    8: [[15, 9.8, 6, BLUE], [28.5, 9.8, 6, BLUE], [15, 23.3, 6, BLUE], [28.5, 23.3, 6, BLUE], [15, 36.8, 6, BLUE], [28.5, 36.8, 6, BLUE], [15, 50.2, 6, BLUE], [28.5, 50.2, 6, BLUE]],
    9: [[10.5, 14.3, 5.8, GREEN], [22, 14.3, 5.8, GREEN], [33.5, 14.3, 5.8, GREEN], [10.5, 30.4, 5.8, RED], [22, 30.4, 5.8, RED], [33.5, 30.4, 5.8, RED], [10.5, 46.2, 5.8, BLUE], [22, 46.2, 5.8, BLUE], [33.5, 46.2, 5.8, BLUE]],
  };

  function dots(n) {
    if (n === 1) {   // the big rosette: a green ring, a band of white petals, then a small red dot
      const petals = Array.from({ length: 14 }, (_, i) => `<ellipse cx="${(22 + 11.3).toFixed(2)}" cy="30" rx="2.6" ry="1.45" transform="rotate(${(i * 360 / 14).toFixed(1)} 22 30)" fill="${IV}"/>`).join('');
      return `<circle cx="22" cy="30" r="17.2" fill="${GREEN}"/>` +
        `<circle cx="22" cy="30" r="15.4" fill="none" stroke="${IV}" stroke-width=".8"/>` + petals +
        `<circle cx="22" cy="30" r="7.7" fill="${IV}"/>` + dot(22, 30, 6.6, RED);
    }
    return DOTS[n].map(([x, y, r, c]) => dot(x, y, r * (n >= 7 ? 1.08 : 1.12), c)).join('');
  }

  // ---------- bamboo: solid sticks of round lobes with white holes, measured from a printed set ----------
  const BG = '#2c5a27', BK = '#151517', BR = '#cc2229';
  // A stick is a row of lobes (one per hole). pts = hole centres, D = lobe width.
  const lobes = (pts, c, D, join = false) => {
    const r = D / 2, hole = (D * 0.18).toFixed(2), dot = (D * 0.075).toFixed(2);
    let body = join ? `<path d="M${pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' L')}" fill="none" stroke="${c}" stroke-width="${(D * 0.92).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/>` : '', holes = '', dots = '';
    pts.forEach(([x, y], i) => {
      body += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" fill="${c}"/>`;
      holes += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${hole}" fill="${IV}"/>`;
      if (i) {
        const [px, py] = pts[i - 1], mx = (x + px) / 2, my = (y + py) / 2;
        body += `<circle cx="${mx.toFixed(2)}" cy="${my.toFixed(2)}" r="${(r * 0.84).toFixed(2)}" fill="${c}"/>`;
        dots += `<circle cx="${mx.toFixed(2)}" cy="${my.toFixed(2)}" r="${dot}" fill="${IV}"/>`;
      }
    });
    return body + holes + dots;
  };
  const stick = (x, y0, pitch, c, D) => lobes([0, 1, 2].map(i => [x, y0 + i * pitch]), c, D);

  function bamboo(n) {
    if (n === 1) return `<g transform="translate(20.6 29.6) scale(.84) translate(-22 -29.6)">${bird()}</g>`;   // drawn a little smaller so the tail stays inside the tile
    const big = (x, y0, c) => stick(x, y0, 7.8, c, 8.4);     // sticks on 2 to 6
    const small = (x, y0, c) => stick(x, y0, 5.4, c, 6.1);   // sticks on 7 and 9
    switch (n) {
      case 2: return big(22, 10.8, BG) + big(22, 35.4, BK);
      case 3: return big(22.2, 11.5, BG) + big(12.8, 35.2, BG) + big(32.2, 35.2, BG);
      case 4: return big(12.6, 11.6, BG) + big(31.4, 11.6, BK) + big(12.6, 36.1, BK) + big(31.4, 36.1, BG);
      case 5: return big(12.3, 12.3, BG) + big(31.3, 12.3, BK) + big(21.7, 24.3, BR) + big(12.3, 36.7, BK) + big(31.3, 36.7, BG);
      case 6: return [10.5, 21.3, 32.1].map(x => big(x, 13, BG) + big(x, 37.2, BK)).join('');
      case 7: return small(22.2, 7.5, BR) + [[10.4, BG], [22.2, BK], [33.7, BG]].map(([x, c]) => small(x, 24.7, c) + small(x, 42.2, c)).join('');
      case 8: {   // a W of green lobes above an M of black lobes
        const W = [[9.9, 12.3], [9.9, 20.8], [9.9, 29.1], [16.2, 22.4], [22, 15.9], [27.8, 22.4], [34.1, 29.1], [34.1, 20.8], [34.1, 12.3]];
        const M = [[9.9, 36.7], [9.9, 45], [9.9, 53.5], [16.2, 43.6], [22, 50.1], [27.8, 43.6], [34.1, 53.5], [34.1, 45], [34.1, 36.7]];
        return lobes(W, BG, 6.5, true) + lobes(M, BK, 6.5, true);
      }
      default: return [[10.2, BG], [21.8, BR], [33.2, BK]].map(([x, c]) => small(x, 7.8, c) + small(x, 24.7, c) + small(x, 42.2, c)).join('');   // 9
    }
  }

  // ---------- ink-brush helpers: tapered strokes and outlined shapes, like a printed set ----------
  const INKG = '#1d4a27', INKR = '#d4282c';
  const bz = (p0, p1, p2, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  // A tapered brush stroke along a curve (start, control, end), width w0 -> w1
  const ribbon = (p0, p1, p2, w0, w1, c = INKG) => {
    const L = [], R = [], N = 14;
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = bz(p0, p1, p2, t);
      const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
      const n = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2 * BW;
      L.push([p[0] - dy / n * w, p[1] + dx / n * w]); R.push([p[0] + dy / n * w, p[1] - dx / n * w]);
    }
    const pts = L.concat(R.reverse()).map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join(' L');
    return `<path d="M${pts}Z" fill="${c}"/>`;
  };
  const ring = (x, y, r, c, w = 0.9, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="${w * BW}"/>`;
  // A leaf drawn as an outline with a white inside
  const leafO = (x, y, rot, len, w, c = INKG) =>
    `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0 C${len * .25} ${-w} ${len * .75} ${-w} ${len} 0 C${len * .75} ${w} ${len * .25} ${w} 0 0Z" fill="${IV}" stroke="${c}" stroke-width="${1.1 * BW}" stroke-linejoin="round"/>`;
  // A red outlined bloom: scalloped edge, then rings inside
  const bloom = (x, y, r, n = 7, c = INKR) => {
    const pr = r * 0.46;
    return Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n - Math.PI / 2; return ring((x + Math.cos(a) * r * .72).toFixed(2), (y + Math.sin(a) * r * .72).toFixed(2), pr.toFixed(2), c, 1, IV); }).join('') +
      `<circle cx="${x}" cy="${y}" r="${(r * .62).toFixed(2)}" fill="${IV}"/>` + ring(x, y, (r * .46).toFixed(2), c, .9) + ring(x, y, (r * .16).toFixed(2), c, .8);
  };

  // The one-bamboo bird: a red line bird with a big green fan tail and black feet, as on the printed set.
  function bird() {
    const B = [27, 41], rays = [], arcs = [], A0 = -152, A1 = -28, N = 24;
    for (let i = 0; i <= N; i++) {
      const th = (A0 + i * (A1 - A0) / N) * Math.PI / 180;
      rays.push(`M${(B[0] + Math.cos(th) * 11).toFixed(2)} ${(B[1] + Math.sin(th) * 11).toFixed(2)} L${(B[0] + Math.cos(th) * 44).toFixed(2)} ${(B[1] + Math.sin(th) * 44).toFixed(2)}`);
    }
    for (const r of [12.5, 16.5, 20.5, 24.5, 28.5, 32.5, 36.5]) {
      const pts = [];
      for (let i = 0; i <= N; i++) { const th = (A0 + i * (A1 - A0) / N) * Math.PI / 180; pts.push((B[0] + Math.cos(th) * r).toFixed(2) + ' ' + (B[1] + Math.sin(th) * r).toFixed(2)); }
      arcs.push(`M${pts.join(' L')}`);
    }
    const R = (d, w = 1.25) => `<path d="${d}" fill="none" stroke="${BR}" stroke-width="${w * 1.2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<clipPath id="fanclip"><path d="M13.6 17 L16.5 10.5 L23 4.6 L31 3.4 L37.5 8 L40.6 17 L40.8 29 L38.5 35.5 L30 37.6 L22.5 35 L18 29 Z"/></clipPath>` +
      `<g clip-path="url(#fanclip)"><path d="${rays.join(' ')}" stroke="#1f451c" stroke-width="1.15" fill="none"/><path d="${arcs.join(' ')}" stroke="#1f451c" stroke-width=".85" fill="none"/></g>` +
      // bird
      R('M12.6 22.8 L12.2 19.6 M14.5 22.4 L14.7 19.1 M16.3 22.8 L17.2 19.8', 1.3) +
      `<path d="M7 25.7 L13.4 24.1 L13.6 27.2 L8.6 27.4Z" fill="${BR}"/>` +
      R('M13.5 24.2 C16.6 23.4 18.2 25.8 17.2 28.2 C16.4 29.8 14.4 29.6 13.6 28') + `<circle cx="15.6" cy="25.8" r=".7" fill="${BR}"/>` +
      R('M13.3 27.6 C10.6 29.4 9.6 33 10.2 37 C11 41.6 16 44.4 21.2 43.4') + R('M21.2 43.4 C24 43 26 42.2 28.2 41.4') +
      R('M16.8 28.6 C17.8 31 18 33 19.2 34.4') +
      R('M17.6 36 C19 33.8 23 33.6 25.2 36 C26.2 38.6 22.6 40.6 19.6 39.6 C17.6 38.8 17.2 37.2 17.6 36', 1.2) + R('M19 36.8 H23 M19.4 38.3 H23.4', .9) +
      R('M27.6 41.8 C31 40.8 35 38.8 38.7 38.5 M31 41.6 C34 40.8 37 41.2 38.6 40.6 M26 42.8 C29 43.8 31 43.2 32.8 42.4', 1.3) +
      `<path d="M18 48.6 L26.6 47.8 M22.6 47 L21.8 55 M20.4 50.6 L14.4 53 M18.6 53.4 L12 54.8 M23.2 50.8 L28 53.6 M22 52.2 L17 55.4 M21 49 L16.8 47.4" stroke="${INK}" stroke-width="1.95" stroke-linecap="round" fill="none"/>`;
  }

  // ---------- flowers and seasons: fine-line pictures in dark green and red ----------
  const twigs = (p0, p1, p2, n, len, side = 1) => {
    let o = '';
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), p = bz(p0, p1, p2, t), q = bz(p0, p1, p2, t + .02);
      const dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
      for (const s of (side === 0 ? [1, -1] : [side])) o += ribbon([p[0], p[1]], [p[0] + (nx * s + dx / m) * len * .5, p[1] + (ny * s + dy / m) * len * .5], [p[0] + (nx * s * .8 + dx / m * 1.1) * len, p[1] + (ny * s * .8 + dy / m * 1.1) * len], .9, .2);
    }
    return o;
  };
  const GL = '#24502a';
  const ART = [
    () => // plum: a feathery branch and one small red bloom
      ribbon([20, 52], [30, 44], [37, 18], 1.3, .6) + twigs([20, 52], [30, 44], [37, 18], 6, 5.5, 0) +
      ribbon([8, 47], [17, 38], [24, 36], 1, .7) + twigs([8, 47], [17, 38], [24, 36], 3, 4, 1) +
      ribbon([9, 51], [17, 46], [30, 54], 1.5, .8) + ribbon([16, 55], [28, 49], [40, 56], 1.5, .6) + leafO(25, 51, 15, 12, 2.4) + leafO(12, 53, -10, 9, 2) +
      `<path d="M17.5 33.5 C17.5 30.5 21.5 30.5 22.4 32.4 C23.4 30.5 27.4 30.5 27.4 33.5 C29.4 34.5 29.4 38.5 27.4 39.4 C27.4 42.4 23.4 42.4 22.4 40.6 C21.4 42.4 17.4 42.4 17.4 39.4 C15.4 38.4 15.4 34.5 17.5 33.5Z" fill="none" stroke="${INKR}" stroke-width="1.88"/>` + ring(22.4, 36.5, 2.1, INKR, 1.05),
    () => // orchid: long fine blades in a fan
      ribbon([22, 48], [21, 28], [27, 14], 1.6, .3) + ribbon([22, 47], [30, 34], [36, 24], 1.4, .3) + ribbon([22, 48], [30, 41], [38, 34], 1.2, .3) +
      ribbon([21, 47], [12, 40], [7.5, 41], 1.5, .4) + ribbon([21, 48], [14, 44], [9, 44.5], 1.3, .4) + ribbon([21, 49], [15, 47], [11, 48], 1.2, .4) +
      ribbon([23, 48], [32, 44], [38, 47], 1.3, .4) + ribbon([23, 48], [28, 52], [33, 57], 1.4, .4) + ribbon([22, 47], [23, 52], [21.5, 58], 1.5, .4) +
      ribbon([20, 36], [17, 33], [13, 35], 1, .3) + ribbon([20, 35], [19, 32], [18, 30], 1, .3) + ribbon([21, 36], [24, 31], [26, 30], 1, .3) +
      [0, 1, 2, 3].map(i => ribbon([25 + i * 1.4, 43 + i * 2.2], [28 + i, 43 + i * 2], [31 + i * .6, 45 + i * 2], .9, .3)).join('') +
      `<path d="M28 51 L31.5 47 M31.5 51 L33.5 48.5" stroke="${INKG}" stroke-width="1.20" fill="none"/>`,
    () => // chrysanthemum: a small red sunburst among fine twigs
      (() => {
        const teeth = Array.from({ length: 16 }, (_, i) => `<ellipse cx="${(22 + 5.4).toFixed(2)}" cy="39" rx="1.4" ry=".8" transform="rotate(${(i * 22.5).toFixed(1)} 22 39)" fill="${INKR}"/>`).join('');
        const dotsR = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<circle cx="${(22 + Math.cos(a) * 3.4).toFixed(2)}" cy="${(39 + Math.sin(a) * 3.4).toFixed(2)}" r=".6" fill="${IV}"/>`; }).join('');
        return ribbon([27, 18], [34, 21], [39, 28], 1, .3) + twigs([27, 18], [34, 21], [39, 28], 4, 4.5, 0) + twigs([28, 30], [33, 29], [38, 38], 3, 4.5, 1) +
          ribbon([7, 41], [12, 36], [15, 41], 1, .5) + ribbon([6, 49], [14, 41], [24, 53], 1.4, .8) + twigs([6, 49], [14, 41], [24, 53], 3, 4, 1) +
          ribbon([22, 51], [32, 46], [37, 55], 1.2, .6) + twigs([22, 51], [32, 46], [37, 55], 4, 4, 1) + leafO(11, 44, -30, 8, 2) +
          `<circle cx="22" cy="39" r="5" fill="${INKR}"/>` + teeth + dotsR + `<circle cx="22" cy="39" r="1.3" fill="${IV}"/>`;
      })(),
    () => { // bamboo: stalks with white nodes and drooping leaves
      const node = (x, y, rot) => `<rect x="${x - 2.4}" y="${y - 2.6}" width="4.8" height="5.2" rx="1.2" transform="rotate(${rot} ${x} ${y})" fill="${IV}" stroke="${INKG}" stroke-width="1.50"/>`;
      return ribbon([17, 56], [15, 44], [12, 30], 3.2, 2.2) + [[16.4, 50], [14.8, 43], [13.2, 36]].map(([x, y]) => node(x, y, -8)).join('') +
        ribbon([27, 56], [29, 42], [32, 24], 3.2, 2.2) + [[27.5, 50], [28.6, 42], [30, 34], [31, 27]].map(([x, y]) => node(x, y, 8)).join('') +
        leafO(12, 28, -80, 9, 3.2) + leafO(11, 36, -130, 9, 3.2) + leafO(10, 44, -150, 8, 2.8) + leafO(31.5, 25, -65, 8, 3) + leafO(33, 31, -20, 9, 3) + leafO(33, 40, 15, 8, 2.8) + leafO(25, 22, -100, 7, 2.2) +
        ribbon([8, 56], [22, 53], [38, 56], 1.4, .4) + ribbon([6, 52], [9, 50], [12, 52], 1, .3);
    },
    () => // spring
      ribbon([12, 19.5], [19, 21], [21.5, 33], 1.6, .8) + ribbon([14, 26], [21, 24], [22, 32], 1.1, .6) +
      `<path d="M6.5 34 C11 30.5 18 30 24 31.5 C19 36 11 36.5 6.5 34Z" fill="none" stroke="${GL}" stroke-width="1.65"/>` +
      `<path d="M28.5 26.5 C33 30 35 35 37.5 39.5 C32 38.5 28 33 28.5 26.5Z" fill="none" stroke="${GL}" stroke-width="1.65"/>` + leafO(14, 25, 25, 9, 2.2) + ribbon([22, 32], [22, 36], [22.5, 39], 1.2, .6) +
      `<path d="M22.5 39.5 C19 36 15.5 38.6 18 41.4 C19.5 42.8 21.6 41.8 22.5 40.8 C23.4 41.8 25.5 42.8 27 41.4 C29.5 38.6 26 36 22.5 39.5Z" fill="none" stroke="${INKR}" stroke-width="1.65"/>` + ring(22.5, 40.2, 1.2, INKR, .8) +
      ribbon([9, 45.6], [20, 44], [38.7, 45.4], 1.3, 1.1, INKR) + ribbon([14, 47.5], [22, 43.5], [31, 50], 1.1, .6, INKR) + ribbon([34, 47.5], [27, 43.5], [18, 51], 1.1, .6, INKR) + ribbon([27, 47.5], [31, 49.5], [36, 54], 1.3, .3, INKR),
    () => // summer
      ribbon([12, 17.5], [19, 20], [19.5, 32], 1.5, .6) + `<path d="M19.5 32 L17.2 29.2 M19.5 32 L21.8 29.3" stroke="${GL}" stroke-width="1.35" fill="none"/>` +
      `<path d="M8.6 24.4 C12 22.5 17 22.5 22 24 C17 27.5 12 27.5 8.6 24.4Z" fill="none" stroke="${GL}" stroke-width="1.65"/>` + ribbon([13, 18], [17, 20], [20, 22.5], 1, .5) +
      ribbon([22, 28.5], [29, 31], [36, 34.5], 1.3, .8) + [[25, 29, 24, 25], [28, 29.5, 28, 26], [31.5, 31, 32, 27.5], [33.5, 32, 35, 29]].map(([x0, y0, x1, y1]) => ribbon([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1], 1, .2)).join('') +
      `<ellipse cx="23" cy="38.3" rx="9.5" ry="3.7" transform="rotate(-30 23 38.3)" fill="${INKR}"/>` +
      [[18, 41.2, 24], [22, 39, 28], [26, 36.8, 26], [20.5, 38, -10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1" transform="rotate(${-30 + r * 0} ${x} ${y})" fill="${IV}"/>`).join('') +
      ribbon([7, 48.5], [16, 45], [25, 48.4], 1.5, .8) + ribbon([25, 48.4], [32, 45.5], [39, 47.5], .8, 1.4) +
      [[18, 47, 17, 44.5], [22, 47, 22, 44], [26, 47.5, 27, 45], [31, 46, 32, 44]].map(([x0, y0, x1, y1]) => ribbon([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1], 1, .2)).join('') +
      ribbon([8.6, 37.5], [8.4, 41.5], [10.8, 46], 1.3, .6) + ribbon([8.6, 39], [7.6, 38.2], [6.6, 38.2], .8, .3) + ribbon([9, 41.5], [7.6, 40.8], [6.4, 40.8], .8, .3),
    () => // autumn
      ribbon([17.6, 13.2], [14, 19], [19, 26], 1.5, .7) +
      [[7.5, 32.5, -14, 9, 2.5], [11, 37, 18, 8, 2.2], [18.5, 26.5, -28, 8, 2.2], [23, 25.5, 8, 8.5, 2.3], [29, 28.5, 42, 8, 2.2], [33, 34, 70, 8, 2.2], [31, 40, 125, 8, 2.2], [14, 29.5, 28, 7, 2]].map(([x, y, r, l, w]) => leafO(x, y, r, l, w, GL)).join('') +
      ribbon([14, 42], [22, 39.5], [27, 45], 1.5, .8) + ribbon([26, 44], [32, 50], [38, 48.5], 1.6, .5) + leafO(26, 44.5, 25, 9, 2.1, GL) + leafO(17, 44.5, -10, 9, 2.1, GL) +
      `<path d="M23 42.4 C14.6 37.4 15.6 30.6 20.6 31.6 C22 31.9 23 33 23 33.8 C23 33 24 31.9 25.4 31.6 C30.4 30.6 31.4 37.4 23 42.4Z" fill="${INKR}"/>` +
      `<path d="M20.6 35 C21.4 33.4 24.2 33.6 24.4 35.4 C24.4 37 21.8 37.4 21 36 M19 33.4 C19.6 32.8 20.4 32.8 21 33.2" stroke="${IV}" stroke-width="1.35" fill="none"/>`,
    () => // winter
      leafO(17.5, 15.5, 62, 12, 2.8, GL) + leafO(9.5, 24, 6, 14, 2.5, GL) + leafO(23, 26.5, -14, 13, 2.6, GL) + leafO(22.5, 26.5, -165, 6, 2) +
      [[24, 36, 9, 33], [24, 36.5, 10, 35.8], [24, 37, 12, 38.5], [24, 37.5, 15, 41], [24, 38, 18.5, 42], [24, 36, 38.5, 33], [24, 36.5, 37.5, 35.8], [24, 37, 35.5, 38.8], [24, 37.5, 32.5, 41.2], [24, 38, 28.5, 42.5]]
        .map(([x0, y0, x1, y1]) => ribbon([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 1.2], [x1, y1], 1.2, .4, INKR)).join('') +
      `<path d="M20.2 34 C21 30.5 27 30.5 27.8 34" fill="none" stroke="${INKR}" stroke-width="1.80"/>` + ring(24, 36.2, 1.7, INKR, 1.1) + ribbon([24, 37], [26, 41], [24, 44], 1, .3, INKR) +
      [[24, 50.5, 8, 47], [24, 50.5, 10, 50.5], [24, 50.5, 12, 53.5], [24, 50.5, 38, 47], [24, 50.5, 36, 50.5], [24, 50.5, 34, 53.5], [24, 50.5, 21, 45], [24, 50.5, 27, 45], [24, 50.5, 17, 47], [24, 50.5, 31, 47]]
        .map(([x0, y0, x1, y1]) => ribbon([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 1], [x1, y1], 1.4, .25)).join('') + ribbon([7, 52], [22, 50], [38, 52], 1.2, .4),
  ];
  const LABEL = '梅蘭菊竹春夏秋冬';

  let SHOW_INDEX = false;   // little red 1-9 in the corner of the suit tiles
  const setIndex = v => { SHOW_INDEX = !!v; };
  const bold = x => x ? `<g stroke="${RED}" stroke-width="60" stroke-linejoin="round" paint-order="stroke">${x}</g>` : x;
  const corner = k => bold(corner0(k));
  const corner0 = k => {
    if (!SHOW_INDEX) return '';
    if (k < 27) return g(String(k % 9 + 1), 5.6, 6.2, 10, RED);
    if (k < 31) return g('ESWN'[k - 27], 5.8, 6.2, 10, RED);            // winds: E S W N
    if (k === 31) return g('R', 5.8, 6.2, 10, RED);                       // red dragon
    if (k === 32) return g('G', 5.8, 6.2, 10, RED);                       // green dragon
    if (k === 33) return g('W', 5.2, 4.8, 7.6, RED) + g('h', 11.0, 5.1, 6.6, RED);   // white dragon: Wh
    return '';
  };

  function face(k) {
    if (k < 9) return g(NUMS[k], 22, 18.5, 27, INK) + g('萬', 22, 44.2, 25, RED) + corner(k);
    if (k < 18) return dots(k - 8) + corner(k);
    if (k < 27) return bamboo(k - 17) + corner(k);
    if (k < 31) return g('東南西北'[k - 27], 22, 30, 41, INK) + corner(k);
    if (k === 31) return g('中', 22, 30, 43, RED) + corner(k);
    if (k === 32) return g('發', 22, 30, 40, GREEN) + corner(k);
    if (k === 33) {   // white dragon: a black frame cut with little double-line slots
      const slot = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".7" fill="${IV}"/><rect x="${x + .9}" y="${y + .9}" width="${w - 1.8}" height="${h - 1.8}" rx=".4" fill="${INK}"/><rect x="${x + 1.5}" y="${y + 1.5}" width="${Math.max(w - 3, .6)}" height="${Math.max(h - 3, .6)}" fill="${IV}"/>`;
      return `<rect x="8.5" y="8.5" width="27" height="43" rx="1" fill="${INK}"/>` +
        slot(10.5, 10.5, 8, 3.8) + slot(19.4, 10.5, 2.4, 3.8) + slot(22.2, 10.5, 2.4, 3.8) + slot(25.5, 10.5, 8, 3.8) +
        slot(10.5, 45.7, 8, 3.8) + slot(19.4, 45.7, 2.4, 3.8) + slot(22.2, 45.7, 2.4, 3.8) + slot(25.5, 45.7, 8, 3.8) +
        slot(10.5, 16.8, 3.8, 11.4) + slot(10.5, 31.8, 3.8, 11.4) + slot(29.7, 16.8, 3.8, 11.4) + slot(29.7, 31.8, 3.8, 11.4) +
        `<rect x="15.8" y="16.8" width="12.4" height="26.4" fill="${IV}"/>` + corner(k);
    }
    const i = k - 34, num = String((i % 4) + 1);
    return ART[i]() + (i < 4 ? g(LABEL[i], 12.5, 14, 14.5, INK) + g(num, 32.5, 12.5, 11, RED) : g(num, 10, 12.8, 11, INK) + g(LABEL[i], 32.5, 14, 14.5, RED));
  }

  // every copy of the bird gets its own clip id: with one shared id, browsers clip every bird with the first copy on the page,
  // and if that copy is hidden (say on the home screen) the tail is not clipped at all
  let clipN = 0;
  const svg = k => `<svg viewBox="0 0 44 60" aria-hidden="true" focusable="false">${k === 18 ? face(k).replace(/fanclip/g, 'fanclip' + (++clipN)) : face(k)}</svg>`;

  // A tile as a DOM element. Pass tag 'button' for tiles that can be tapped.
  function el(tile, { tag = 'div', cls = '' } = {}) {
    const e = document.createElement(tag);
    e.className = ('mt ' + cls).trim();
    e.innerHTML = svg(tile.k);
    e.setAttribute('role', tag === 'button' ? 'button' : 'img');
    e.setAttribute('aria-label', NAMES[tile.k]);
    if (tag === 'button') e.type = 'button';
    e.dataset.id = tile.id;
    return e;
  }

  // A self-contained SVG of one face (glyph outlines included), for use as an image or texture.
  function standalone(k, w, h) {
    const body = face(k);
    const ids = new Set([...body.matchAll(/#g(\d+)/g)].map(m => m[1]));
    const defs = [...ids].map(cp => `<path id="g${cp}" d="${GLYPHS[String.fromCodePoint(+cp)].d}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 60" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
  }

  return { el, svg, standalone, NAMES, setIndex, setFace };
})();
