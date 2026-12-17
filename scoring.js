/* Hong Kong mahjong scoring: rules, hand values, faan counting and payments. Pure functions, no screen code.
   Hand names and values follow the TileBuddy / Let's Mahjong cheat sheet (New 6 style). */
const Score = (() => {
  // ---------- the hands ----------
  // [id, English, Chinese, faan, tier, limit]   tier: 0 classic, 6 added by New 6, 18 added by New 18, 99 house rules
  const LIST = [
    ['chicken', 'Chicken Hand', '雞糊', 0, 0],
    ['allSeq', 'All Sequences', '平糊', 1, 0],
    ['pair258', '258 Pair', '二五八將', 1, 6],
    ['allTrip', 'All Triplets', '對對糊', 3, 0],
    ['allQuad', 'All Quadruplets', '十八羅漢', 12, 0, 1],
    ['self', 'Self-Pick', '自摸', 1, 0],
    ['concealed', 'Concealed Hand', '門前清', 1, 6],
    ['single', 'Single Wait', '單釣', 1, 6],
    ['rob', 'Robbing the Kong', '搶槓', 1, 0],
    ['moon', 'Moon Under the Sea', '海底撈月', 1, 0],
    ['kongWin', 'Win by Kong Replacement', '槓上開花', 2, 0],
    ['fullConc', 'Fully Concealed', '門前清自摸', 3, 6],
    ['dKong', 'Double Kong Replacement', '槓上槓', 5, 0],
    ['green', 'Green Dragon', '發', 1, 0],
    ['red', 'Red Dragon', '中', 1, 0],
    ['white', 'White Dragon', '白', 1, 0],
    ['wind', 'Round / Seat Wind', '圈風 / 門風', 1, 0],
    ['simples', 'All Simples', '斷幺九', 1, 6],
    ['lacking', 'Lacking a Suit', '缺一門', 1, 6],
    ['mixed', 'Mixed Flush', '混一色', 3, 0],
    ['full', 'Full Flush', '清一色', 7, 0],
    ['smallDragons', 'Small Three Dragons', '小三元', 5, 0],
    ['bigDragons', 'Big Three Dragons', '大三元', 8, 0, 1],
    ['smallWinds', 'Small Four Winds', '小四喜', 10, 0],
    ['allHonours', 'All Honours', '字一色', 10, 0, 1],
    ['bigWinds', 'Big Four Winds', '大四喜', 15, 0, 1],
    ['noFlowers', 'No Flowers or Seasons', '無花', 1, 0],
    ['seatFlower', 'Seat Flower or Season', '正花', 1, 0],
    ['allFlowers', 'All Flowers or All Seasons', '一檯花', 2, 0],
    ['sevenFlowers', 'Seven Flowers', '花糊', 3, 0],
    ['eightFlowers', 'All 8 Flowers & Seasons', '八仙過海', 8, 0],
    ['heaven', 'Blessing of Heaven', '天糊', 10, 0, 1],
    ['earth', 'Blessing of Earth', '地糊', 10, 0, 1],
    ['thirteen', 'Thirteen Orphans', '十三幺', 13, 0, 1],
    ['nineGates', 'Nine Gates', '九蓮寶燈', 15, 0, 1],
    // New 18 extras (TileBuddy does not publish which 18, so these are the extra hands on its wiki)
    ['doubleChow', 'Double Chow', '一般高', 1, 18],
    ['minMaxChow', 'Min-Max Chow', '', 1, 18],
    ['minMaxPung', 'Min-Max Pung', '', 1, 18],
    ['fourInOne', 'Four into One', '', 1, 18],
    ['threeSeqPung', 'Three Sequence Pung', '', 2, 18],
    ['threeConc', 'Three Concealed Pungs', '三暗刻', 2, 18],
    ['threeSuitsPung', 'Three Suits Pung', '', 3, 18],
    ['threeSuitsChow', 'Three Suits Chow', '三色同順', 3, 18],
    ['snake', 'Snake Hand', '一條龍', 3, 18],
    ['mixedOrphans', 'Mixed Orphans', '混么', 3, 18],
    ['pureOrphans', 'Pure Orphans', '', 5, 18],
    ['fourSeqPung', 'Four Sequence Pung', '', 8, 18],
    ['doubleDouble', 'Double Double Chows', '', 10, 18],
    ['allConc', 'All Concealed Triplets', '四暗刻', 10, 18, 1],
    ['allTerminals', 'All Terminals', '清么', 18, 18, 1],
    // house rules
    ['sevenPairs', 'Seven Pairs', '七對子', 4, 99],
    ['allGreen', 'All Green', '綠一色', 10, 99],
    ['jade', 'Jade Dragon', '翡翠', 13, 99],
    ['ruby', 'Ruby Dragon', '紅寶石', 13, 99],
    ['pearl', 'Pearl Dragon', '珍珠', 13, 99],
  ];
  // ---------- what each hand is: a short description and, where it helps, example tiles ----------
  // tiles: 0-8 characters 1-9, 9-17 dots 1-9, 18-26 bamboo 1-9, 27-30 E S W N, 31 red, 32 green, 33 white
  const m = n => n - 1, p = n => 8 + n, b = n => 17 + n, E = 27, S = 28, W = 29, N = 30, RD = 31, GD = 32, WD = 33;
  const x3 = k => [k, k, k];
  const HELP = {
    chicken: ['A complete hand with no scoring patterns at all.', [m(1), m(2), m(3), ...x3(p(4)), b(7), b(8), b(9), ...x3(N), p(5), p(5)]],
    allSeq: ['Every set is a run (chow) and the pair is not an honour.', [m(1), m(2), m(3), m(4), m(5), m(6), p(2), p(3), p(4), b(6), b(7), b(8), p(9), p(9)]],
    pair258: ['Your pair is a 2, 5 or 8.', [b(5), b(5)]],
    allTrip: ['Every set is a pung or kong, no runs.', [...x3(m(2)), ...x3(p(5)), ...x3(b(8)), ...x3(E), RD, RD]],
    allQuad: ['Four kongs.', null],
    self: ['You draw the winning tile yourself.', null],
    concealed: ['You claimed nothing from other players before winning on a discard.', null],
    single: ['Only one tile could complete your hand.', null],
    rob: ['You win on the tile another player adds to a shown pung to make a kong.', null],
    moon: ['You win on the very last tile of the wall, or on the last discard.', null],
    kongWin: ['Your winning tile is the replacement you draw after making a kong.', null],
    fullConc: ['Nothing claimed from anyone and you draw the winning tile yourself.', null],
    dKong: ['You make a kong, then another kong from its replacement, and win on the second replacement.', null],
    green: ['A pung or kong of green dragons.', x3(GD)],
    red: ['A pung or kong of red dragons.', x3(RD)],
    white: ['A pung or kong of white dragons.', x3(WD)],
    wind: ['A pung of the round wind or your own seat wind. Both at once count twice.', x3(E)],
    simples: ['Only tiles 2 to 8: no 1s, 9s or honours.', [m(2), m(3), m(4), ...x3(p(5)), b(6), b(7), b(8), m(6), m(7), m(8), p(3), p(3)]],
    lacking: ['Only two of the three suits, and no honours.', [m(1), m(2), m(3), ...x3(m(5)), p(4), p(5), p(6), p(7), p(8), p(9), m(9), m(9)]],
    mixed: ['One suit plus honours.', [p(1), p(2), p(3), p(4), p(5), p(6), ...x3(p(7)), ...x3(E), RD, RD]],
    full: ['Every tile from a single suit.', [b(1), b(2), b(3), b(3), b(4), b(5), ...x3(b(6)), b(7), b(8), b(9), b(2), b(2)]],
    smallDragons: ['Pungs of two dragons and a pair of the third.', [...x3(RD), ...x3(GD), WD, WD]],
    bigDragons: ['Pungs of all three dragons.', [...x3(RD), ...x3(GD), ...x3(WD)]],
    smallWinds: ['Pungs of three winds and a pair of the fourth.', [...x3(E), ...x3(S), ...x3(W), N, N]],
    allHonours: ['Only winds and dragons.', [...x3(E), ...x3(S), ...x3(RD), ...x3(GD), WD, WD]],
    bigWinds: ['Pungs of all four winds.', [...x3(E), ...x3(S), ...x3(W), ...x3(N)]],
    noFlowers: ['You finish without a single flower or season.', null],
    seatFlower: ['Each flower or season whose number matches your seat (East 1, South 2, West 3, North 4).', [34, 38]],
    allFlowers: ['All four flowers, or all four seasons.', [34, 35, 36, 37]],
    sevenFlowers: ['You win the moment you collect a seventh flower or season.', null],
    eightFlowers: ['All eight flowers and seasons. Replaces the other flower bonuses.', [34, 35, 36, 37, 38, 39, 40, 41]],
    heaven: ['The dealer wins with the starting hand, before any discard.', null],
    earth: ['A player wins on the dealer\'s very first discard.', null],
    thirteen: ['One of each 1, 9, wind and dragon, plus one more of any of them.', [m(1), m(9), p(1), p(9), b(1), b(9), E, S, W, N, RD, GD, WD, WD]],
    nineGates: ['1-1-1, 2 to 8, 9-9-9 in one suit, plus any tile of that suit.', [m(1), m(1), m(1), m(2), m(3), m(4), m(5), m(6), m(7), m(8), m(9), m(9), m(9), m(5)]],
    doubleChow: ['The same run twice in the same suit.', [p(3), p(4), p(5), p(3), p(4), p(5)]],
    minMaxChow: ['A 1-2-3 and a 7-8-9 run in the same suit.', [b(1), b(2), b(3), b(7), b(8), b(9)]],
    minMaxPung: ['A pung of 1s and a pung of 9s in the same suit.', [...x3(m(1)), ...x3(m(9))]],
    fourInOne: ['All four copies of one tile used across your sets, without making a kong.', [p(5), p(6), p(7), ...x3(p(6))]],
    threeSeqPung: ['Pungs of three numbers in a row in one suit.', [...x3(m(3)), ...x3(m(4)), ...x3(m(5))]],
    threeConc: ['Three pungs you drew yourself, none claimed.', null],
    threeSuitsPung: ['A pung of the same number in all three suits.', [...x3(m(7)), ...x3(p(7)), ...x3(b(7))]],
    threeSuitsChow: ['The same run in all three suits.', [m(4), m(5), m(6), p(4), p(5), p(6), b(4), b(5), b(6)]],
    snake: ['1 to 9 straight in one suit, plus a set and a pair.', [b(1), b(2), b(3), b(4), b(5), b(6), b(7), b(8), b(9)]],
    mixedOrphans: ['Every set and the pair has a 1, a 9 or an honour, with some honours.', [...x3(m(1)), ...x3(p(9)), ...x3(E), ...x3(RD), b(1), b(1)]],
    pureOrphans: ['Every set and the pair has a 1 or a 9, and there are no honours.', [m(1), m(2), m(3), p(7), p(8), p(9), ...x3(b(1)), ...x3(m(9)), p(1), p(1)]],
    fourSeqPung: ['Pungs of four numbers in a row in one suit.', [...x3(p(2)), ...x3(p(3)), ...x3(p(4)), ...x3(p(5))]],
    doubleDouble: ['Two runs that each appear twice.', [m(2), m(3), m(4), m(2), m(3), m(4), b(6), b(7), b(8), b(6), b(7), b(8)]],
    allConc: ['Four pungs, all drawn yourself.', null],
    allTerminals: ['Only 1s and 9s.', [...x3(m(1)), ...x3(m(9)), ...x3(p(1)), ...x3(b(9)), p(9), p(9)]],
    sevenPairs: ['Seven pairs, nothing claimed.', [m(2), m(2), m(7), m(7), p(3), p(3), p(8), p(8), b(5), b(5), E, E, RD, RD]],
    allGreen: ['Only green tiles: bamboo 2, 3, 4, 6, 8 and the green dragon.', [b(2), b(3), b(4), b(2), b(3), b(4), ...x3(b(6)), ...x3(GD), b(8), b(8)]],
    jade: ['Green dragon pung with pungs and a pair all in bamboo.', [...x3(GD), ...x3(b(2)), ...x3(b(5)), ...x3(b(9)), b(7), b(7)]],
    ruby: ['Red dragon pung with pungs and a pair all in characters.', [...x3(RD), ...x3(m(2)), ...x3(m(5)), ...x3(m(9)), m(7), m(7)]],
    pearl: ['White dragon pung with pungs and a pair all in dots.', [...x3(WD), ...x3(p(2)), ...x3(p(5)), ...x3(p(9)), p(7), p(7)]],
  };
  const TIER_NAME = { 0: 'Classic', 6: 'New 6', 18: 'New 18', 99: 'House' };
  const HANDS = {}; LIST.forEach(([id, en, zh, f, tier, limit]) => { HANDS[id] = { id, en, zh, f, tier, limit: !!limit }; });

  const STYLES = {
    classic: { name: 'Classic', note: 'Traditional Hong Kong hands only', tier: 0 },
    new6: { name: 'HK New 6', note: 'Classic plus the 6 modern hands', tier: 6 },
    new18: { name: 'HK New 18', note: 'New 6 plus the other extra hands', tier: 18 },
    house: { name: 'HK New 18 + House', note: 'Adds Seven Pairs, All Green and the Jewel Dragons', tier: 99 },
    custom: { name: 'Custom', note: 'Your own value for every hand', tier: 99 },
  };

  // points for 0..13 faan
  const TABLES = {
    full: Array.from({ length: 14 }, (_, i) => 2 ** i),
    half: [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384],
  };

  const DEFAULTS = {
    style: 'new6', table: 'full', customTable: TABLES.half.slice(),
    capOn: true, cap: 10, limitHands: true, minOn: true, min: 3, flowers: true,
    start: [500, 500, 500, 500], kongPay: false, dealerRotatesOnDraw: true,
    discardPay: 'discarder', discMult: 2, selfMult: 1, selfCap: 'hard',
    custom: {}, callTimer: 10,
    mode: 'standard', firstTo: 0, tally: false, tips: true, saved: null, length: 'east', multiWin: 'all', kongAmt: 8, botLevel: 'normal', falseWin: false, falsePay: 64, turnTimer: 20,
  };
  function normRules(r) {
    const o = Object.assign({}, DEFAULTS, r || {});
    o.start = (o.start || DEFAULTS.start).slice(0, 4).map(n => Number.isFinite(+n) ? +n : 500); while (o.start.length < 4) o.start.push(500);
    o.customTable = (o.customTable && o.customTable.length === 14 ? o.customTable : TABLES.half).map(n => Math.max(0, +n || 0));
    o.cap = Math.max(1, Math.min(50, +o.cap || 10)); o.min = Math.max(0, Math.min(50, +o.min || 0));
    o.callTimer = Math.max(0, Math.min(60, +o.callTimer || 0));
    o.turnTimer = o.turnTimer == null ? 20 : Math.max(0, Math.min(120, +o.turnTimer || 0));
    if (!['east', 'half', 'full'].includes(o.length)) o.length = 'full';          // how many wind rounds a game lasts
    if (!['all', 'first'].includes(o.multiWin)) o.multiWin = 'all';               // two or more Sik Wu on one discard
    o.kongAmt = Math.max(0, Math.min(10000, Math.round(+o.kongAmt || 0)));        // points per kong payment
    if (!['easy', 'normal', 'hard'].includes(o.botLevel)) o.botLevel = 'normal';
    o.falseWin = !!o.falseWin; o.falsePay = Math.max(0, Math.min(100000, Math.round(+o.falsePay || 0)));   // false win: caller pays this to each player
    o.discMult = +o.discMult > 0 ? +o.discMult : DEFAULTS.discMult; o.selfMult = +o.selfMult > 0 ? +o.selfMult : DEFAULTS.selfMult;
    if (!['discarder', 'all'].includes(o.discardPay)) o.discardPay = DEFAULTS.discardPay;
    if (!['hard', 'soft'].includes(o.selfCap)) o.selfCap = DEFAULTS.selfCap;
    for (const k of ['capOn', 'minOn', 'limitHands', 'flowers', 'kongPay', 'dealerRotatesOnDraw']) o[k] = !!o[k];
    if (!STYLES[o.style]) o.style = 'new6';
    if (!TABLES[o.table] && o.table !== 'custom') o.table = 'full';
    o.custom = Object.assign({}, o.custom || {});   // a copy, so editing one table's hands never touches the defaults
    o.customOn = Object.assign({}, o.customOn || {});
    if (!['standard', 'chicken'].includes(o.mode)) o.mode = 'standard';
    o.firstTo = Math.max(0, Math.min(30, Math.round(+o.firstTo || 0)));   // the game ends when a player reaches this many wins (0 = play the wind rounds)
    o.tally = !!o.tally;
    o.tips = o.tips !== false;   // the host can turn hand tips off for the whole table
    o.saved = o.saved && typeof o.saved === 'object' ? Object.assign({}, o.saved) : null;   // the Standard settings to bring back after Chicken Hands
    if (o.mode === 'chicken') { o.minOn = false; o.falseWin = false; }   // Chicken Hands: any complete hand wins
    return o;
  }

  // the value of one hand under the chosen style (0 means it does not score)
  function hv(rules, id) {
    const h = HANDS[id];
    if (rules.style === 'custom') return customOn(rules, id) ? customVal(rules, id) : 0;
    return h.tier <= STYLES[rules.style].tier ? h.f : 0;
  }
  // custom tables: each hand has an on/off switch and its own faan (older tables used 0 for off)
  function customOn(rules, id) {
    const on = rules.customOn && rules.customOn[id];
    if (on !== undefined) return !!on;
    const v = rules.custom && rules.custom[id];
    return v === undefined ? HANDS[id].tier <= 6 : +v > 0;
  }
  function customVal(rules, id) { const v = rules.custom && rules.custom[id]; return v === undefined || (+v === 0 && HANDS[id].f > 0 && (!rules.customOn || rules.customOn[id] === undefined)) ? HANDS[id].f : (+v || 0); }
  const tableOf = rules => rules.table === 'custom' ? rules.customTable : TABLES[rules.table];
  function units(rules, faan) {
    const t = tableOf(rules); let f = Math.max(0, Math.round(faan));
    if (f < 14) return t[f];
    let v = t[13];
    for (let i = 14; i <= f; i++) v = rules.table === 'full' ? v * 2 : v * (i % 2 ? 1.5 : 4 / 3);
    return Math.round(v);
  }
  const limitFaan = rules => rules.capOn ? rules.cap : 13;

  // ---------- reading a hand ----------
  const suitOf = k => k < 27 ? (k / 9) | 0 : -1;
  const rankOf = k => k % 9;
  const isHonour = k => k >= 27;
  const isTerm = k => k < 27 && (rankOf(k) === 0 || rankOf(k) === 8);
  const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const GREEN = new Set([19, 20, 21, 23, 25, 32]);   // 2 3 4 6 8 bamboo and the green dragon

  function enumSets(c, acc, pair, out) {
    let i = 0; while (i < 34 && !c[i]) i++;
    if (i === 34) { out.push({ sets: acc.slice(), pair }); return; }
    if (c[i] >= 3) { c[i] -= 3; acc.push({ t: 'pung', k: i, conc: true }); enumSets(c, acc, pair, out); acc.pop(); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ t: 'chi', k: i, conc: true }); enumSets(c, acc, pair, out); acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  }
  function decomps(counts) {
    const out = [];
    for (let k = 0; k < 34; k++) if (counts[k] >= 2) { const c = counts.slice(); c[k] -= 2; enumSets(c, [], k, out); }
    return out;
  }
  const countsOf = tiles => { const c = Array(34).fill(0); for (const t of tiles) if (t.k < 34) c[t.k]++; return c; };
  const sevenPairsShape = c => c.filter(n => n === 2).length === 7 && c.every(n => n === 0 || n === 2);
  const orphansShape = c => ORPHANS.every(k => c[k] >= 1) && ORPHANS.some(k => c[k] === 2) && c.reduce((a, b) => a + b, 0) === 14;
  function nineGatesShape(c) {
    for (let s = 0; s < 3; s++) {
      const base = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      let tot = 0, ok = true;
      for (let r = 0; r < 9; r++) { const n = c[s * 9 + r]; tot += n; if (n < base[r]) ok = false; }
      if (ok && tot === 14 && c.reduce((a, b) => a + b, 0) === 14) return true;
    }
    return false;
  }

  // can these concealed tiles (plus `nm` shown sets) make a hand at all?
  function structure(tiles, nm, rules) {
    const t = tiles.filter(x => x.k < 34);
    if (t.length !== 14 - 3 * nm) return false;
    const c = countsOf(t);
    if (nm === 0 && orphansShape(c)) return true;
    if (nm === 0 && rules && rules.style !== 'classic' && hv(rules, 'sevenPairs') > 0 && sevenPairsShape(c)) return true;
    return decomps(c).length > 0;
  }

  // ---------- counting faan ----------
  // ctx: { tiles (concealed tiles including the winning tile), melds [{type,k,concealed}], flowers [tiles],
  //        seatIdx, roundWind, self, winK, rob, kongRep, last, heaven, earth, rules }
  function evaluate(ctx) {
    const R = ctx.rules, seatK = 27 + ctx.seatIdx, roundK = 27 + ctx.roundWind;
    const tiles = ctx.tiles.filter(t => t.k < 34), counts = countsOf(tiles), nm = ctx.melds.length;
    if (tiles.length !== 14 - 3 * nm) return null;
    const concealedHand = ctx.melds.every(m => m.concealed);
    const fl = ctx.flowers || [];

    // items that do not depend on how the tiles are split
    const base = [], add = (list, id, n = 1) => { if (hv(R, id) > 0 && n > 0) list.push({ id, n }); };
    if (ctx.self && concealedHand && hv(R, 'fullConc') > 0) add(base, 'fullConc');
    else { if (ctx.self) add(base, 'self'); if (concealedHand) add(base, 'concealed'); }
    if (ctx.rob) add(base, 'rob');
    if (ctx.self && ctx.last && !ctx.kongRep) add(base, 'moon');
    if (ctx.self && ctx.kongRep === 1) add(base, 'kongWin');
    if (ctx.self && ctx.kongRep >= 2) add(base, 'dKong');
    if (ctx.heaven) add(base, 'heaven');
    if (ctx.earth) add(base, 'earth');
    if (R.flowers) {
      if (!fl.length) add(base, 'noFlowers');
      add(base, 'seatFlower', fl.filter(t => (t.k - 34) % 4 === ctx.seatIdx).length);
      if ([34, 35, 36, 37].every(k => fl.some(t => t.k === k)) || [38, 39, 40, 41].every(k => fl.some(t => t.k === k))) add(base, 'allFlowers');
      if (fl.length === 7) add(base, 'sevenFlowers');
      if (fl.length === 8) add(base, 'eightFlowers');
    }

    const cands = [];
    if (nm === 0 && orphansShape(counts)) cands.push([{ id: 'thirteen', n: 1 }]);
    if (nm === 0 && nineGatesShape(counts)) cands.push([{ id: 'nineGates', n: 1 }]);
    if (nm === 0 && hv(R, 'sevenPairs') > 0 && sevenPairsShape(counts)) cands.push([{ id: 'sevenPairs', n: 1 }]);

    for (const D of decomps(counts)) {
      // every set in the hand, shown ones included
      const sets = D.sets.map(s => {
        const conc = s.t === 'pung' && !ctx.self && s.k === ctx.winK && D.pair !== ctx.winK ? false : true;
        return { t: s.t, k: s.k, conc: s.t === 'pung' ? conc : true };
      });
      for (const m of ctx.melds) sets.push({ t: m.type === 'chi' ? 'chi' : m.type === 'kong' ? 'kong' : 'pung', k: m.k, conc: !!m.concealed, shown: !m.concealed });
      const pungs = sets.filter(s => s.t !== 'chi'), chis = sets.filter(s => s.t === 'chi'), pk = D.pair;
      const it = []; const A = (id, n) => add(it, id, n);
      const kinds = new Set([pk]); for (const s of sets) { if (s.t === 'chi') { kinds.add(s.k); kinds.add(s.k + 1); kinds.add(s.k + 2); } else kinds.add(s.k); }
      const all = [...kinds];
      const suits = new Set(all.filter(k => k < 27).map(suitOf)), honours = all.some(isHonour);
      const dragonPungs = pungs.filter(s => s.k >= 31), windPungs = pungs.filter(s => s.k >= 27 && s.k <= 30);
      const ownScoringPair = pk >= 31 || pk === seatK || pk === roundK;
      const allHonoursHand = all.every(isHonour);

      if (chis.length === 4 && !ownScoringPair) A('allSeq');
      if (pk < 27 && [1, 4, 7].includes(rankOf(pk))) A('pair258');
      if (pungs.length === 4 && !allHonoursHand && sets.filter(s => s.t === 'kong').length < 4) A('allTrip');
      if (sets.filter(s => s.t === 'kong').length === 4) A('allQuad');
      if (ctx.winK === pk) A('single');
      // dragons and winds
      if (dragonPungs.length === 3) A('bigDragons');
      else if (dragonPungs.length === 2 && pk >= 31) A('smallDragons');
      else for (const s of dragonPungs) A(s.k === 32 ? 'green' : s.k === 31 ? 'red' : 'white');
      if (windPungs.length === 4) A('bigWinds');
      else if (windPungs.length === 3 && pk >= 27 && pk <= 30) A('smallWinds');
      else for (const s of windPungs) { if (s.k === roundK) A('wind'); if (s.k === seatK) A('wind'); }
      if (allHonoursHand) A('allHonours');
      // suits
      if (all.every(k => k < 27 && rankOf(k) >= 1 && rankOf(k) <= 7)) A('simples');
      if (suits.size === 1 && !honours) A('full');
      else if (suits.size === 1 && honours) A('mixed');
      else if (suits.size === 2 && !honours) A('lacking');
      // New 18 extras
      const chiKey = s => suitOf(s.k) * 9 + rankOf(s.k);
      const chiSet = new Set(chis.map(chiKey));
      let dc = 0; const seen = {}; for (const s of chis) { const k = chiKey(s); seen[k] = (seen[k] || 0) + 1; }
      const dupPairs = Object.values(seen).reduce((a, n) => a + (n >= 4 ? 2 : n >= 2 ? 1 : 0), 0);
      if (dupPairs >= 2) A('doubleDouble'); else if (dupPairs === 1) A('doubleChow');
      for (let s = 0; s < 3; s++) {
        if (chiSet.has(s * 9) && chiSet.has(s * 9 + 6)) A('minMaxChow');
        if (chiSet.has(s * 9) && chiSet.has(s * 9 + 3) && chiSet.has(s * 9 + 6)) A('snake');
        if (pungs.some(p => p.k === s * 9) && pungs.some(p => p.k === s * 9 + 8)) A('minMaxPung');
        const pr = pungs.filter(p => suitOf(p.k) === s).map(p => rankOf(p.k)).sort((a, b) => a - b);
        for (let r = 0; r + 3 < 9; r++) if ([0, 1, 2, 3].every(d => pr.includes(r + d))) { A('fourSeqPung'); }
      }
      for (let r = 0; r < 9; r++) {
        if ([0, 1, 2].every(s => chiSet.has(s * 9 + r))) A('threeSuitsChow');
        if ([0, 1, 2].every(s => pungs.some(p => p.k === s * 9 + r))) A('threeSuitsPung');
      }
      if (!it.some(x => x.id === 'fourSeqPung')) for (let s = 0; s < 3; s++) {
        const pr = pungs.filter(p => suitOf(p.k) === s).map(p => rankOf(p.k));
        for (let r = 0; r + 2 < 9; r++) if ([0, 1, 2].every(d => pr.includes(r + d))) { A('threeSeqPung'); break; }
      }
      const concPungs = pungs.filter(s => s.conc).length;
      if (pungs.length === 4 && concPungs === 4) A('allConc'); else if (concPungs >= 3) A('threeConc');
      const c4 = Array(34).fill(0); for (const s of sets) { if (s.t === 'chi') { c4[s.k]++; c4[s.k + 1]++; c4[s.k + 2]++; } else c4[s.k] += (s.t === 'kong' ? 3 : 3); } c4[pk] += 2;
      if (c4.some((n, k) => n === 4 && !sets.some(s => s.t === 'kong' && s.k === k))) A('fourInOne');
      const termSet = s => s.t === 'chi' ? (rankOf(s.k) === 0 || rankOf(s.k) === 6) : isTerm(s.k) || isHonour(s.k);
      if (sets.every(termSet) && (isTerm(pk) || isHonour(pk))) {
        if (!honours) A('pureOrphans'); else if (honours) A('mixedOrphans');
      }
      if (all.every(isTerm) && chis.length === 0) A('allTerminals');
      if (all.every(k => GREEN.has(k))) A('allGreen');
      // jewel dragons: a dragon pung, the other sets and the pair all in one matching suit
      for (const [id, dk, st] of [['jade', 32, 2], ['ruby', 31, 0], ['pearl', 33, 1]]) {
        if (pungs.some(p => p.k === dk) && sets.filter(s => s.k !== dk).every(s => suitOf(s.k) === st) && suitOf(pk) === st) A(id);
      }
      cands.push(it);
    }
    if (!cands.length) return null;

    let best = null;
    for (const c of cands) {
      const items = base.concat(c);
      const tot = items.reduce((a, x) => a + HANDS[x.id].f * 0 + hv(R, x.id) * x.n, 0);
      const lim = items.some(x => HANDS[x.id].limit);
      const key = (lim && R.limitHands ? 1e4 : 0) + tot;
      if (!best || key > best.key) best = { key, items, tot, lim };
    }
    const items = best.items.map(x => ({ id: x.id, en: HANDS[x.id].en, zh: HANDS[x.id].zh, n: x.n, faan: hv(R, x.id) * x.n, limit: HANDS[x.id].limit }));
    let total = best.tot;
    if (!items.length) items.push({ id: 'chicken', en: HANDS.chicken.en, zh: HANDS.chicken.zh, n: 1, faan: 0 });
    const limit = best.lim && R.limitHands;
    const sp = ctx.self ? 1 : 0;
    let faan = total;
    if (limit) faan = limitFaan(R);
    else if (R.capOn) faan = R.selfCap === 'soft' ? Math.min(total - sp, R.cap) + sp : Math.min(total, R.cap);
    return { items, total, faan, limit, units: units(R, faan), self: !!ctx.self };
  }

  const meetsMin = (rules, sc) => !!sc && (!rules.minOn || sc.faan >= rules.min);

  // who pays whom: returns the change in points for each of the four seats
  function pay(rules, sc, winner, from, self) {
    const d = [0, 0, 0, 0], u = sc.units, r = x => Math.round(x);
    if (self) { for (let s = 0; s < 4; s++) if (s !== winner) { const p = r(u * rules.selfMult); d[s] -= p; d[winner] += p; } }
    else {
      const dp = r(u * rules.discMult); d[from] -= dp; d[winner] += dp;
      if (rules.discardPay === 'all') for (let s = 0; s < 4; s++) if (s !== winner && s !== from) { d[s] -= u; d[winner] += u; }
    }
    return d;
  }

  return { LIST, HANDS, HELP, TIER_NAME, customOn, customVal, STYLES, TABLES, DEFAULTS, normRules, hv, units, limitFaan, structure, evaluate, meetsMin, pay, countsOf, orphansShape };
})();
if (typeof module !== 'undefined') module.exports = Score;
