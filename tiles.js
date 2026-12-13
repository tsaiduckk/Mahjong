/* Draws traditional mahjong tile faces as inline SVG (viewBox 44 x 60). */
const Tiles = (() => {
  const GREEN = '#1f6b4f', RED = '#b8332a', BLUE = '#1f4e8c', INK = '#1d2a25', IV = '#f3ead2';
  const FONT = "'Songti SC','STSong','Noto Serif CJK SC','Noto Serif CJK TC','Source Han Serif',serif";
  const NUM = '一二三四五六七八九';

  const NAMES = (() => {
    const n = [];
    for (let i = 1; i <= 9; i++) n.push(i + ' Characters');
    for (let i = 1; i <= 9; i++) n.push(i + ' Dots');
    for (let i = 1; i <= 9; i++) n.push(i + ' Bamboo');
    n.push('East', 'South', 'West', 'North', 'Red Dragon', 'Green Dragon', 'White Dragon',
      'Plum', 'Orchid', 'Chrysanthemum', 'Bamboo flower', 'Spring', 'Summer', 'Autumn', 'Winter');
    return n;
  })();

  const text = (s, x, y, size, fill, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-family="${FONT}" font-weight="900" ${extra}>${s}</text>`;

  // A dot: coloured ring, ivory ring, coloured centre.
  const dot = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.66}" fill="${IV}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${c}"/>`;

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
    if (n === 1) {
      return [[1, GREEN], [0.84, IV], [0.76, BLUE], [0.56, IV], [0.48, RED], [0.28, IV], [0.16, GREEN]]
        .map(([k, c]) => `<circle cx="22" cy="30" r="${k * 17}" fill="${c}"/>`).join('');
    }
    return DOTS[n].map(([x, y, r, c]) => dot(x, y, r, c)).join('');
  }

  // A bamboo stick: rounded body with a join line.
  const stick = (x, y, c, h = 15, w = 6) =>
    `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${c}"/>` +
    `<rect x="${x - w / 2 - 0.6}" y="${y - 0.9}" width="${w + 1.2}" height="1.8" rx="0.9" fill="${IV}"/>`;

  const STICKS = {
    2: [[22, 17, GREEN], [22, 43, BLUE]],
    3: [[22, 16, GREEN], [14, 43, BLUE], [30, 43, BLUE]],
    4: [[14, 17, GREEN], [30, 17, BLUE], [14, 43, BLUE], [30, 43, GREEN]],
    5: [[12, 15, GREEN], [32, 15, GREEN], [22, 30, RED], [12, 45, GREEN], [32, 45, GREEN]],
    6: [[10, 17, GREEN], [22, 17, GREEN], [34, 17, GREEN], [10, 43, BLUE], [22, 43, BLUE], [34, 43, BLUE]],
    7: [[22, 10, RED], [10, 30, GREEN], [22, 30, GREEN], [34, 30, GREEN], [10, 50, BLUE], [22, 50, BLUE], [34, 50, BLUE]],
    8: [[8, 17, GREEN], [17, 17, GREEN], [27, 17, GREEN], [36, 17, GREEN], [8, 43, BLUE], [17, 43, BLUE], [27, 43, BLUE], [36, 43, BLUE]],
    9: [[10, 11, GREEN], [22, 11, RED], [34, 11, GREEN], [10, 30, GREEN], [22, 30, RED], [34, 30, GREEN], [10, 49, GREEN], [22, 49, RED], [34, 49, GREEN]],
  };

  function bamboo(n) {
    if (n === 1) {   // the traditional bird
      return `<path d="M22 40 C10 40 8 52 14 56 C18 52 20 48 22 46 C24 48 26 52 30 56 C36 52 34 40 22 40Z" fill="${BLUE}"/>` +
        `<ellipse cx="22" cy="31" rx="9" ry="11" fill="${GREEN}"/>` +
        `<ellipse cx="22" cy="33" rx="4.5" ry="7" fill="${IV}" opacity=".5"/>` +
        `<circle cx="22" cy="17" r="5.5" fill="${RED}"/><circle cx="20.6" cy="16" r="1.1" fill="${IV}"/>` +
        `<path d="M25.5 16 L31 18 L25.5 20Z" fill="${INK}"/>` +
        `<path d="M19 12 Q22 6 25 12" stroke="${RED}" stroke-width="1.6" fill="none"/>`;
    }
    return STICKS[n].map(([x, y, c]) => stick(x, y, c, n >= 7 ? 14 : 15)).join('');
  }

  function face(k) {
    if (k < 9) return text(NUM[k], 22, 27, 25, INK) + text('萬', 22, 54, 25, RED);
    if (k < 18) return dots(k - 8);
    if (k < 27) return bamboo(k - 17);
    if (k < 31) return text('東南西北'[k - 27], 22, 41, 36, k === 27 ? RED : INK);
    if (k === 31) return text('中', 22, 42, 38, RED);
    if (k === 32) return text('發', 22, 41, 34, GREEN);
    if (k === 33) return `<rect x="9" y="10" width="26" height="40" rx="2" fill="none" stroke="${BLUE}" stroke-width="3"/>` +
      `<rect x="14" y="15" width="16" height="30" rx="1" fill="none" stroke="${BLUE}" stroke-width="1.2"/>`;
    // flowers (1-4) and seasons (5-8): character, small number, a leaf motif
    const i = k - 34, season = i >= 4, c = season ? BLUE : RED;
    return text('梅蘭菊竹春夏秋冬'[i], 22, 40, 28, c) +
      text(String((i % 4) + 1), 9, 14, 11, INK) +
      `<path d="M26 11 Q34 8 36 15 Q29 17 26 11Z" fill="${GREEN}"/><path d="M26 11 L35 14" stroke="${IV}" stroke-width=".8"/>` +
      `<circle cx="22" cy="53" r="2.4" fill="${season ? GREEN : RED}"/>`;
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

  return { el, svg, NAMES };
})();
