/* Draws traditional mahjong tile faces as inline SVG (viewBox 44 x 60).
   Needs glyphs.js (character outlines) loaded first. */
const Tiles = (() => {
  const INK = '#1c1b19', GREEN = '#1b6a4a', RED = '#be2f26', BLUE = '#1f4f8f', IV = '#f3ead2';
  const PINK = '#d8665c', DRED = '#8d231c', BROWN = '#5a3a22', DGREEN = '#124a33';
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
  installSprite();

  // One character, centred on (cx, cy), `size` units tall per em.
  const g = (ch, cx, cy, size, fill) => {
    const G = GLYPHS[ch], s = size / 1000;
    return `<use href="#g${ch.codePointAt(0)}" transform="translate(${(cx - G.cx * s).toFixed(2)} ${(cy + G.cy * s).toFixed(2)}) scale(${s} ${-s})" fill="${fill}"/>`;
  };

  // ---------- dots: a ring, a scalloped edge, then rings inward ----------
  const dot = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="none" stroke="${IV}" stroke-width="${r * 0.14}" stroke-dasharray="${r * 0.3} ${r * 0.22}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="${IV}"/><circle cx="${x}" cy="${y}" r="${r * 0.57}" fill="${c}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.33}" fill="${IV}"/><circle cx="${x}" cy="${y}" r="${r * 0.19}" fill="${c}"/>`;

  const DOTS = {
    2: [[22, 16, 9, GREEN], [22, 44, 9, RED]],
    3: [[11, 12, 8, BLUE], [22, 30, 8, RED], [33, 48, 8, GREEN]],
    4: [[13, 17, 8.5, GREEN], [31, 17, 8.5, BLUE], [13, 43, 8.5, BLUE], [31, 43, 8.5, GREEN]],
    5: [[12, 15, 7.5, BLUE], [32, 15, 7.5, GREEN], [22, 30, 7.5, RED], [12, 45, 7.5, GREEN], [32, 45, 7.5, BLUE]],
    6: [[13, 13, 7.5, GREEN], [31, 13, 7.5, GREEN], [13, 30, 7.5, RED], [31, 30, 7.5, RED], [13, 47, 7.5, RED], [31, 47, 7.5, RED]],
    7: [[9, 10, 6.5, GREEN], [22, 15, 6.5, GREEN], [35, 20, 6.5, GREEN], [13, 37, 6.5, RED], [31, 37, 6.5, RED], [13, 51, 6.5, RED], [31, 51, 6.5, RED]],
    8: [[14, 10, 6.5, BLUE], [30, 10, 6.5, BLUE], [14, 24, 6.5, BLUE], [30, 24, 6.5, BLUE], [14, 38, 6.5, BLUE], [30, 38, 6.5, BLUE], [14, 52, 6.5, BLUE], [30, 52, 6.5, BLUE]],
    9: [[10, 12, 6.3, GREEN], [22, 12, 6.3, GREEN], [34, 12, 6.3, GREEN], [10, 30, 6.3, RED], [22, 30, 6.3, RED], [34, 30, 6.3, RED], [10, 48, 6.3, BLUE], [22, 48, 6.3, BLUE], [34, 48, 6.3, BLUE]],
  };

  function dots(n) {
    if (n === 1) {   // the big rosette
      const ring = (r, c) => `<circle cx="22" cy="30" r="${r}" fill="${c}"/>`;
      const petals = Array.from({ length: 12 }, (_, i) => {
        const a = i * Math.PI / 6;
        return `<circle cx="${(22 + Math.cos(a) * 11.6).toFixed(2)}" cy="${(30 + Math.sin(a) * 11.6).toFixed(2)}" r="1.7" fill="${IV}"/>`;
      }).join('');
      return ring(17.5, GREEN) +
        `<circle cx="22" cy="30" r="15" fill="none" stroke="${IV}" stroke-width="1.7" stroke-dasharray="2.7 2.1"/>` +
        ring(12.6, IV) + ring(12, BLUE) + petals + ring(8.8, IV) + ring(8.1, RED) +
        `<circle cx="22" cy="30" r="6" fill="none" stroke="${IV}" stroke-width="1.2" stroke-dasharray="1.8 1.5"/>` +
        ring(4.4, IV) + ring(3.1, GREEN);
    }
    return DOTS[n].map(([x, y, r, c]) => dot(x, y, r, c)).join('');
  }

  // ---------- bamboo ----------
  // A bamboo stick: dark outline, green body, a join in the middle, cut ends.
  const stick = (x, y, c, h = 15, w = 6, rot = 0) => {
    const tr = rot ? ` transform="rotate(${rot} ${x} ${y})"` : '';
    return `<g${tr}><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w * 0.14}" fill="${c}" stroke="${DGREEN}" stroke-width=".55"/>` +
      `<rect x="${x - w / 2 - .3}" y="${y - .8}" width="${w + .6}" height="1.6" rx=".3" fill="${IV}" stroke="${DGREEN}" stroke-width=".35"/>` +
      `<line x1="${x - w / 2}" y1="${y - h / 2 + 1.3}" x2="${x + w / 2}" y2="${y - h / 2 + 1.3}" stroke="${IV}" stroke-width=".45" opacity=".7"/>` +
      `<line x1="${x - w / 2}" y1="${y + h / 2 - 1.3}" x2="${x + w / 2}" y2="${y + h / 2 - 1.3}" stroke="${IV}" stroke-width=".45" opacity=".7"/>` +
      `<line x1="${x - w * 0.22}" y1="${y - h / 2 + 2}" x2="${x - w * 0.22}" y2="${y - 2.4}" stroke="${IV}" stroke-width=".6" opacity=".55"/>` +
      `<line x1="${x - w * 0.22}" y1="${y + 2.4}" x2="${x - w * 0.22}" y2="${y + h / 2 - 2}" stroke="${IV}" stroke-width=".6" opacity=".55"/></g>`;
  };

  const STICKS = {
    2: [[22, 17, GREEN], [22, 43, BLUE]],
    3: [[22, 16, GREEN], [14, 43, BLUE], [30, 43, BLUE]],
    4: [[14, 17, GREEN], [30, 17, BLUE], [14, 43, BLUE], [30, 43, GREEN]],
    5: [[12, 15, GREEN], [32, 15, GREEN], [22, 30, RED], [12, 45, GREEN], [32, 45, GREEN]],
    6: [[10, 17, GREEN], [22, 17, GREEN], [34, 17, GREEN], [10, 43, BLUE], [22, 43, BLUE], [34, 43, BLUE]],
    7: [[22, 10, RED], [10, 30, GREEN], [22, 30, GREEN], [34, 30, GREEN], [10, 50, BLUE], [22, 50, BLUE], [34, 50, BLUE]],
    9: [[10, 11, GREEN], [22, 11, RED], [34, 11, GREEN], [10, 30, GREEN], [22, 30, RED], [34, 30, GREEN], [10, 49, GREEN], [22, 49, RED], [34, 49, GREEN]],
  };

  function bamboo(n) {
    if (n === 1) return bird();
    if (n === 8) {   // an M above a W, as on a real set
      const up = [8.5, 35.5];
      return up.map(x => stick(x, 17, GREEN, 17, 5.2)).join('') +
        stick(16.4, 17, GREEN, 16, 5.2, 20) + stick(27.6, 17, GREEN, 16, 5.2, -20) +
        up.map(x => stick(x, 43, GREEN, 17, 5.2)).join('') +
        stick(16.4, 43, GREEN, 16, 5.2, -20) + stick(27.6, 43, GREEN, 16, 5.2, 20);
    }
    return STICKS[n].map(([x, y, c]) => stick(x, y, c, n >= 7 ? 14 : 15)).join('');
  }

  function bird() {
    return `<path d="M21 36 C16 44 14 50 11 56 C16 53 19 50 22 46Z" fill="${BLUE}" stroke="${DGREEN}" stroke-width=".4"/>` +
      `<path d="M23 36 C26 44 29 50 34 55 C32 49 29 44 26 38Z" fill="${RED}" stroke="${DRED}" stroke-width=".4"/>` +
      `<path d="M22 37 C21 44 21 50 19 57 C22 54 24 52 25 46 C26 42 25 39 24 37Z" fill="${GREEN}" stroke="${DGREEN}" stroke-width=".4"/>` +
      `<path d="M14 30 C14 22 20 18 26 20 C32 22 33 30 30 37 C26 42 18 41 14 30Z" fill="${GREEN}" stroke="${DGREEN}" stroke-width=".6"/>` +
      `<path d="M17 28 C19 25 25 25 28 29 C26 35 21 37 17 33Z" fill="${BLUE}" stroke="${DGREEN}" stroke-width=".4"/>` +
      `<path d="M19 30 Q23 28 26 31 M19 33 Q23 31 25 34" stroke="${IV}" stroke-width=".6" fill="none"/>` +
      `<circle cx="26" cy="14.5" r="5" fill="${RED}" stroke="${DRED}" stroke-width=".5"/>` +
      `<path d="M23 11 Q22 6 26 5 Q24 8 26 10Z" fill="${RED}" stroke="${DRED}" stroke-width=".4"/>` +
      `<path d="M30 13 L36 15.6 L30 17Z" fill="${INK}"/><circle cx="27.4" cy="13.6" r="1" fill="${IV}"/><circle cx="27.6" cy="13.6" r=".45" fill="${INK}"/>` +
      `<path d="M25 19 Q24 21 22 22" stroke="${DRED}" stroke-width="1.4" fill="none"/>` +
      `<path d="M20 38 L18 42 M24 39 L24 43" stroke="${BROWN}" stroke-width="1"/>`;
  }

  // ---------- flowers and seasons: little plant pictures ----------
  const leaf = (x, y, rot, len = 9, w = 3, c = GREEN) =>
    `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0 Q${len / 2} ${-w} ${len} 0 Q${len / 2} ${w} 0 0Z" fill="${c}" stroke="${DGREEN}" stroke-width=".3"/>`;
  const blossom = (x, y, r, c = PINK) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
      return `<circle cx="${(x + Math.cos(a) * r * 0.78).toFixed(2)}" cy="${(y + Math.sin(a) * r * 0.78).toFixed(2)}" r="${r * 0.62}" fill="${c}" stroke="${DRED}" stroke-width=".35"/>`;
    }).join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="#e8b33a"/>`;

  const ART = [
    () => `<path d="M8 55 C14 46 20 42 24 34 S31 25 37 20" stroke="${BROWN}" stroke-width="1.7" fill="none"/>` +
      `<path d="M19 40 C21 36 25 35 29 36 M26 29 C26 25 28 23 31 22" stroke="${BROWN}" stroke-width="1.1" fill="none"/>` +
      blossom(35, 22, 4.6) + blossom(28, 35, 4.2) + blossom(17, 43, 4.6, RED) + blossom(11, 52, 3.4) +
      `<circle cx="31" cy="21" r="1.6" fill="${RED}"/><circle cx="23" cy="31" r="1.5" fill="${RED}"/>`,
    () => `<path d="M22 56 C20 44 11 34 6 24 M22 56 C24 42 31 32 38 24 M22 56 C22 46 21 36 22 27" stroke="${GREEN}" stroke-width="2.3" fill="none" stroke-linecap="round"/>` +
      `<path d="M22 56 C20 44 11 34 6 24 M22 56 C24 42 31 32 38 24" stroke="${DGREEN}" stroke-width=".5" fill="none"/>` +
      `<path d="M26 56 C30 46 28 38 30 31" stroke="${DRED}" stroke-width="1" fill="none"/>` +
      [[30, 30, 20], [28, 35, -30], [33, 27, 60]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="1.8" transform="rotate(${r} ${x} ${y})" fill="${PINK}" stroke="${DRED}" stroke-width=".4"/>`).join('') +
      `<circle cx="30" cy="31" r="1" fill="${DRED}"/>`,
    () => {
      const out = [];
      for (let i = 0; i < 16; i++) out.push(`<ellipse cx="22" cy="${30 - 9.5}" rx="2" ry="5.6" transform="rotate(${i * 22.5} 22 30)" fill="${RED}" stroke="${DRED}" stroke-width=".35"/>`);
      for (let i = 0; i < 10; i++) out.push(`<ellipse cx="22" cy="${30 - 5.2}" rx="1.7" ry="3.8" transform="rotate(${i * 36 + 10} 22 30)" fill="${PINK}" stroke="${DRED}" stroke-width=".3"/>`);
      return `<path d="M22 42 C22 48 21 52 21 57" stroke="${GREEN}" stroke-width="1.6" fill="none"/>` +
        leaf(21.5, 52, -150, 11, 3) + leaf(21.5, 49, -30, 11, 3) + out.join('') + `<circle cx="22" cy="30" r="2.4" fill="#e8b33a" stroke="${DRED}" stroke-width=".4"/>`;
    },
    () => `<path d="M22 57 L22 17" stroke="${GREEN}" stroke-width="3.2" stroke-linecap="round"/>` +
      [24, 36, 48].map(y => `<rect x="19.9" y="${y}" width="4.2" height="1.8" rx=".8" fill="${IV}" stroke="${DGREEN}" stroke-width=".4"/>`).join('') +
      [[22, 36, -35], [22, 36, -150], [22, 24, -50], [22, 24, -135], [22, 48, -40], [22, 48, -145]]
        .map(([x, y, r]) => leaf(x, y, r, 11, 2.2)).join('') + leaf(22, 17, -80, 8, 2, GREEN),
    () => {   // spring: peony
      const o = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `<circle cx="${(22 + Math.cos(a) * 7).toFixed(2)}" cy="${(29 + Math.sin(a) * 6.4).toFixed(2)}" r="6" fill="${RED}" stroke="${DRED}" stroke-width=".4"/>`; }).join('');
      const m = Array.from({ length: 5 }, (_, i) => { const a = i * 2 * Math.PI / 5 + .4; return `<circle cx="${(22 + Math.cos(a) * 3.4).toFixed(2)}" cy="${(29 + Math.sin(a) * 3.1).toFixed(2)}" r="3.8" fill="${PINK}" stroke="${DRED}" stroke-width=".35"/>`; }).join('');
      return `<path d="M22 38 C22 46 22 51 22 57" stroke="${GREEN}" stroke-width="1.6" fill="none"/>` + leaf(22, 50, -165, 12, 3.4) + leaf(22, 47, -15, 12, 3.4) + o + m + `<circle cx="22" cy="29" r="2" fill="#e8b33a"/>`;
    },
    () => {   // summer: lotus
      const petals = [-58, -29, 0, 29, 58].map((a, i) => `<path transform="translate(22 47) rotate(${a})" d="M0 0 C-5.5 -7 -4.5 -17 0 -23 C4.5 -17 5.5 -7 0 0Z" fill="${i % 2 ? PINK : RED}" stroke="${DRED}" stroke-width=".4"/>`);
      return `<ellipse cx="12" cy="53" rx="10" ry="3.6" fill="${GREEN}" stroke="${DGREEN}" stroke-width=".4"/>` +
        `<ellipse cx="34" cy="54" rx="9" ry="3.2" fill="${GREEN}" stroke="${DGREEN}" stroke-width=".4"/>` +
        petals.join('') + `<path d="M22 47 L22 57" stroke="${GREEN}" stroke-width="1.5"/><circle cx="22" cy="43" r="2" fill="#e8b33a"/>`;
    },
    () => `<path d="M22 14 L25.5 21 L31 17.5 L29.5 26.5 L37 26 L31.5 32.5 L35 38 L27 37 L22 46 L17 37 L9 38 L12.5 32.5 L7 26 L14.5 26.5 L13 17.5 L18.5 21Z" fill="${RED}" stroke="${DRED}" stroke-width=".6" stroke-linejoin="round"/>` +
      `<path d="M22 46 L22 57 M22 42 L22 20 M22 38 L12 30 M22 38 L32 30 M22 30 L15 22 M22 30 L29 22" stroke="${DRED}" stroke-width=".7" fill="none"/>`,
    () => {   // winter: pine
      const fan = (x, y, base) => Array.from({ length: 7 }, (_, i) => {
        const a = (base - 55 + i * 18) * Math.PI / 180;
        return `<line x1="${x}" y1="${y}" x2="${(x + Math.cos(a) * 7.5).toFixed(1)}" y2="${(y + Math.sin(a) * 7.5).toFixed(1)}" stroke="${GREEN}" stroke-width="1" stroke-linecap="round"/>`;
      }).join('');
      return `<path d="M6 56 C14 48 21 43 33 28" stroke="${BROWN}" stroke-width="2" fill="none"/>` +
        fan(12, 51, -62) + fan(19, 44, -62) + fan(26, 37, -62) + fan(32, 29, -62) +
        `<circle cx="18" cy="38" r="2.3" fill="#8b5a2b" stroke="${BROWN}" stroke-width=".4"/>`;
    },
  ];
  const LABEL = '梅蘭菊竹春夏秋冬';

  function face(k) {
    if (k < 9) return g(NUMS[k], 22, 19.5, 22, INK) + g('萬', 22, 43.5, 22.5, RED);
    if (k < 18) return dots(k - 8);
    if (k < 27) return bamboo(k - 17);
    if (k < 31) return g('東南西北'[k - 27], 22, 30, 37, INK);
    if (k === 31) return g('中', 22, 30, 39, RED);
    if (k === 32) return g('發', 22, 30, 36, GREEN);
    if (k === 33) return `<rect x="8.5" y="9" width="27" height="42" rx="1.4" fill="none" stroke="${INK}" stroke-width="2.6"/>` +
      `<rect x="12.8" y="13.3" width="18.4" height="33.4" rx=".8" fill="none" stroke="${INK}" stroke-width="1"/>`;
    const i = k - 34, num = String((i % 4) + 1), c = i < 4 ? RED : GREEN;
    return ART[i]() + g(num, 8.5, 8.5, 10.5, c) + g(LABEL[i], 35, 8.5, 10.5, INK);
  }

  const svg = k => `<svg viewBox="0 0 44 60" aria-hidden="true" focusable="false">${face(k)}</svg>`;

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

  return { el, svg, standalone, NAMES };
})();
