/* Hong Kong mahjong game engine: pure rules, no screen or network code.
   Tile kinds: 0-8 characters, 9-17 dots, 18-26 bamboo, 27-30 winds (E S W N),
   31-33 dragons (red, green, white), 34-41 flowers and seasons (one each).
   A tile is {id, k}: id is unique (0-143), k is its kind. */
const MJ = (() => {
  const SC = typeof Score !== 'undefined' ? Score : require('./scoring.js');
  const DEAD = 14;                      // tiles kept back as the dead wall
  const isFlowerKind = k => k >= 34;

  function shuffle(a, rnd = Math.random) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newWall(rnd, flowers = true) {
    const w = []; let id = 0;
    for (let k = 0; k < 34; k++) for (let c = 0; c < 4; c++) w.push({ id: id++, k });
    if (flowers) for (let k = 34; k < 42; k++) w.push({ id: id++, k });
    return shuffle(w, rnd);
  }

  // Replacement tiles come from the end of the dead wall; the live wall
  // gives up its last tile so the dead wall stays at 14.
  function takeDead(G) {
    // Physically the top tile of the last stack goes first, then the one beneath it (no tile is left floating).
    const n = G.dead.length;
    if (n > 1) { const a = G.dead[n - 2], b = G.dead[n - 1]; if ((a.pos >> 1) === (b.pos >> 1) && (b.pos & 1) && !(a.pos & 1)) { const x = a.pos; a.pos = b.pos; b.pos = x; } }
    const t = G.dead.pop();
    if (G.live.length) G.dead.unshift(G.live.pop());
    return t || null;
  }

  function flowerFix(G, seat) {
    for (;;) {
      const h = G.hands[seat];
      const i = h.findIndex(t => isFlowerKind(t.k));
      if (i < 0) return true;
      G.flowers[seat].push(h.splice(i, 1)[0]);
      const r = takeDead(G);
      if (!r) { G.over = { type: 'draw' }; return false; }
      h.push(r);
    }
  }

  // Draw from the live wall. Flowers go aside and are replaced.
  function drawFor(G, seat) {
    G.kongRep = 0;
    if (!G.live.length) { G.over = { type: 'draw' }; return false; }
    let t = G.live.shift();
    while (isFlowerKind(t.k)) {
      G.flowers[seat].push(t);
      t = takeDead(G);
      if (!t) { G.over = { type: 'draw' }; return false; }
    }
    G.hands[seat].push(t);
    G.drawn = t.id;
    return true;
  }

  function deal(dealer = 0, rnd = Math.random, wind = 0, rules = null, chips = null) {
    rules = SC.normRules(rules);
    const all = newWall(rnd, rules.flowers);
    // Dice choose where the wall is broken. Three dice pick whose wall (counting
    // from the dealer), three more pick how many stacks in. Every tile gets a fixed
    // place in the ring of 144 so the table can show exactly where it sits.
    const die = () => 1 + Math.floor(rnd() * 6);
    const roll1 = [die(), die(), die()], roll2 = [die(), die(), die()];
    const sum = a => a[0] + a[1] + a[2];
    const wallSeat = (dealer + sum(roll1) - 1) % 4;
    const breakPos = (wallSeat * 36 + 2 * sum(roll2)) % 144;
    // tiles are taken clockwise round the table from the break, top tile of a stack first, then the one beneath
    const bs = breakPos >> 1;
    all.forEach((t, i) => { t.pos = ((((bs - (i >> 1)) % 72) + 72) % 72) * 2 + (i & 1); });
    const G = {
      hid: Math.random().toString(36).slice(2, 8), dealer, wind, turn: dealer, drawn: null, last: null, over: null, claim: null, evt: { n: 0 }, rules, chips: (chips || rules.start).slice(0, 4), kongRep: 0,
      dice: [roll1, roll2], breakPos, pile: [],
      dead: all.splice(all.length - DEAD, DEAD), live: all,
      hands: [[], [], [], []], flowers: [[], [], [], []],
      melds: [[], [], [], []], discards: [[], [], [], []],
    };
    for (let s = 0; s < 4; s++) for (let i = 0; i < 13; i++) G.hands[s].push(G.live.shift());
    for (let n = 0; n < 4; n++) flowerFix(G, (dealer + n) % 4);
    drawFor(G, dealer);                 // the dealer starts with 14 tiles
    return G;
  }


  // ---------- winning hands ----------
  const countsOf = SC.countsOf;
  const isWinning = (tiles, melds) => SC.structure(tiles, melds, null);

  // ---------- turns ----------
  const NEXT = s => (s + 1) % 4;
  const handKinds = (G, seat) => countsOf(G.hands[seat]);
  const canDiscard = (G, seat) => !G.over && !G.claim && !G.awaitRoll && seat === G.turn && G.hands[seat].length % 3 === 2;
  const say = (G, seat, act) => { G.evt = { n: G.evt.n + 1, seat, act }; };

  // Score a hand for `seat`: `tile` is the discard being claimed, or null when the winning tile is already in the hand.
  function evalFor(G, seat, tile, opt = {}) {
    const self = !tile;
    const tiles = tile ? [...G.hands[seat], tile] : G.hands[seat].slice();
    const nm = G.melds[seat].length;
    if (!SC.structure(tiles, nm, G.rules)) return null;
    const winK = tile ? tile.k : ((G.hands[seat].find(t => t.id === G.drawn) || {}).k);
    const noMelds = G.melds.every(m => !m.length);
    return SC.evaluate({
      tiles, melds: G.melds[seat].map(m => ({ type: m.type, k: m.k, concealed: !!m.concealed })), flowers: G.flowers[seat],
      seatIdx: (seat - G.dealer + 4) % 4, roundWind: G.wind, self, winK, rob: !!opt.rob,
      kongRep: self ? G.kongRep : 0, last: self && G.live.length === 0,
      heaven: self && seat === G.dealer && G.pile.length === 0 && noMelds,
      earth: !self && !opt.rob && seat !== G.dealer && G.pile.length === 1 && noMelds,
      rules: G.rules,
    });
  }
  function winOk(G, seat, tile, opt) { const sc = evalFor(G, seat, tile, opt); return SC.meetsMin(G.rules, sc) ? sc : null; }

  // The hand is over with a win: work out the score and settle the points.
  function finishWin(G, seat, from, self, tileId, sc) {
    const pay = SC.pay(G.rules, sc, seat, from, self);
    G.chips = G.chips.map((c, i) => c + pay[i]);
    G.over = { type: 'win', winner: seat, from, self, tile: tileId, score: sc, pay };
    say(G, seat, 'win');
  }

  // After a discard: which other players may call it?
  function claimOptions(G, from, t) {
    const opts = {};
    for (let s = 0; s < 4; s++) {
      if (s === from) continue;
      const c = handKinds(G, s), o = {};
      const sc = evalFor(G, s, t);
      if (sc && SC.meetsMin(G.rules, sc)) o.win = true;
      else if (sc && G.rules.falseWin) o.fake = sc.faan;   // complete but short: may still be called, as a false win
      if (c[t.k] >= 2) o.pung = true;
      if (c[t.k] >= 3) o.kong = true;
      if (s === NEXT(from) && t.k < 27) {
        const r = t.k % 9, chi = [];
        if (r >= 2 && c[t.k - 2] && c[t.k - 1]) chi.push([t.k - 2, t.k - 1]);
        if (r >= 1 && r <= 7 && c[t.k - 1] && c[t.k + 1]) chi.push([t.k - 1, t.k + 1]);
        if (r <= 6 && c[t.k + 1] && c[t.k + 2]) chi.push([t.k + 1, t.k + 2]);
        if (chi.length) o.chi = chi;
      }
      if (o.win || o.pung || o.kong || o.chi || o.fake != null) opts[s] = o;
    }
    return opts;
  }
  const rank = o => o.win ? 3 : (o.pung || o.kong) ? 2 : o.chi ? 1 : 0;
  const respRank = r => r.act === 'win' ? 3 : (r.act === 'pung' || r.act === 'kong') ? 2 : r.act === 'chi' ? 1 : 0;

  // Returns an error string, or null when the discard was accepted.
  function discard(G, seat, id) {
    if (G.over) return 'The hand is over.';
    if (G.awaitRoll) return 'The dealer has not rolled yet.';
    if (G.claim) return 'Wait for the others to call.';
    if (seat !== G.turn) return 'Not your turn.';
    if (G.hands[seat].length % 3 !== 2) return 'You cannot discard now.';
    const h = G.hands[seat];
    const i = h.findIndex(t => t.id === id);
    if (i < 0) return 'That tile is not in your hand.';
    const t = h.splice(i, 1)[0];
    G.discards[seat].push(t);
    G.pile.push({ id: t.id, k: t.k, seat });
    G.last = { seat, id: t.id };
    G.drawn = null; G.kongRep = 0;
    G.turn = NEXT(seat);
    const opts = claimOptions(G, seat, t);
    if (Object.keys(opts).length) { G.claim = { tile: { id: t.id, k: t.k }, from: seat, opts, resp: {} }; return null; }
    drawFor(G, G.turn);
    return null;
  }

  // A player answers a call: {act:'pass'|'win'|'pung'|'kong'|'chi', pair:[kindA,kindB]}
  function respond(G, seat, r) {
    const C = G.claim;
    if (!C || G.over) return 'Nothing to call.';
    const o = C.opts[seat];
    if (!o) return 'You cannot call this tile.';
    if (C.resp[seat]) return 'You already answered.';
    const act = r && r.act;
    if (act === 'pass') C.resp[seat] = { act: 'pass' };
    else if (act === 'win' && o.win) C.resp[seat] = { act };
    else if (act === 'fake' && o.fake != null) { G.claim = null; finishFalse(G, seat); return null; }
    else if (act === 'pung' && o.pung) C.resp[seat] = { act };
    else if (act === 'kong' && o.kong) C.resp[seat] = { act };
    else if (act === 'chi' && o.chi) {
      const pair = o.chi.find(p => r.pair && p[0] === r.pair[0] && p[1] === r.pair[1]);
      if (!pair) return 'That chi is not possible.';
      C.resp[seat] = { act, pair };
    } else return 'You cannot do that.';
    (C.order = C.order || []).push(seat);   // the order valid answers arrived in
    settle(G);
    return null;
  }

  // Resolve the call as soon as nobody who is still thinking could beat the best answer so far.
  function settle(G) {
    const C = G.claim; if (!C) return;
    const pending = Object.keys(C.opts).map(Number).filter(s => !C.resp[s]);
    const mode = (G.rules && G.rules.multiWin) || 'all';
    const wins = (C.order || []).filter(s => C.resp[s] && C.resp[s].act === 'win');
    if (!C.rob && wins.length) {
      if (mode === 'first') { G.claim = null; execute(G, wins[0], C); return; }   // the first Sik Wu tapped takes it
      if (pending.some(s => C.opts[s].win)) return;                              // others may still win on this tile
      G.claim = null;
      if (wins.length === 1) { execute(G, wins[0], C); return; }
      multiWin(G, wins.sort((a, b) => ((a - C.from + 4) % 4) - ((b - C.from + 4) % 4)), C); return;   // the discarder pays every winner
    }
    let best = null;   // highest rank, nearest the discarder on a tie
    for (const s of Object.keys(C.resp).map(Number)) {
      const rr = respRank(C.resp[s]); if (!rr) continue;
      const dist = (s - C.from + 4) % 4;
      if (!best || rr > best.rr || (rr === best.rr && dist < best.dist)) best = { s, rr, dist };
    }
    for (const s of pending) {
      const pr = rank(C.opts[s]), dist = (s - C.from + 4) % 4;
      if (!best || pr > best.rr || (pr === best.rr && dist < best.dist)) return;   // may still outrank: wait
    }
    G.claim = null;
    if (C.rob) {   // someone may win on the tile a player was adding to a pung
      if (best) {
        const tile = takeFromHand(G, C.from, C.tile.k, 1, C.tile.id)[0];
        const sc = evalFor(G, best.s, tile, { rob: true });
        G.hands[best.s].push(tile);
        finishWin(G, best.s, C.from, false, tile.id, sc);
      } else finishAddedKong(G, C.from, C.tile.k);
      return;
    }
    if (!best) { drawFor(G, G.turn); return; }    // everyone passed
    execute(G, best.s, C);
  }

  // Two or more players win on the same discard: each is scored on their own hand and the discarder pays each one.
  function multiWin(G, seats, C) {
    const t = C.tile, from = C.from, disc = G.discards[from], di = disc.findIndex(x => x.id === t.id);
    const tile = di >= 0 ? disc.splice(di, 1)[0] : { id: t.id, k: t.k };
    G.last = null;
    const results = seats.map(s => { const sc = evalFor(G, s, tile); return { winner: s, score: sc, pay: SC.pay(G.rules, sc, s, from, false) }; });
    const pay = [0, 0, 0, 0]; results.forEach(r => r.pay.forEach((d, i) => { pay[i] += d; }));
    G.chips = G.chips.map((c, i) => c + pay[i]);
    G.hands[seats[0]].push(tile);   // the tile itself sits in the nearest winner's hand
    G.over = { type: 'win', winner: seats[0], winners: seats, multi: results, from, self: false, tile: t.id, tileK: t.k, score: results[0].score, pay };
    say(G, seats[0], 'win');
  }

  function takeFromHand(G, seat, kind, n, id) {
    const h = G.hands[seat], out = [];
    for (let i = h.length - 1; i >= 0 && out.length < n; i--) if (h[i].k === kind && (id == null || h[i].id === id)) out.push(h.splice(i, 1)[0]);
    return out;
  }
  function execute(G, seat, C) {
    const r = C.resp[seat], t = C.tile, from = C.from;
    const disc = G.discards[from], di = disc.findIndex(x => x.id === t.id);
    const tile = di >= 0 ? disc.splice(di, 1)[0] : { id: t.id, k: t.k };
    G.last = null;
    if (r.act === 'win') {
      const sc = evalFor(G, seat, tile);
      G.hands[seat].push(tile);
      finishWin(G, seat, from, false, t.id, sc);
      return;
    }
    let meld;
    if (r.act === 'pung') meld = { type: 'pung', k: t.k, tiles: [tile, ...takeFromHand(G, seat, t.k, 2)], from };
    else if (r.act === 'kong') meld = { type: 'kong', k: t.k, tiles: [tile, ...takeFromHand(G, seat, t.k, 3)], from };
    else {
      const a = takeFromHand(G, seat, r.pair[0], 1), b = takeFromHand(G, seat, r.pair[1], 1);
      meld = { type: 'chi', k: Math.min(t.k, ...r.pair), tiles: [tile, ...a, ...b].sort((x, y) => x.k - y.k), from, claimed: t.id };
    }
    meld.claimed = t.id;
    G.melds[seat].push(meld);
    G.turn = seat; G.drawn = null; G.kongRep = 0;
    say(G, seat, r.act);
    if (r.act === 'kong') { kongPay(G, seat, 'exposed', from); kongDraw(G, seat); }
  }

  // Kong payments (if the table plays them): a concealed kong is paid 2x by each other player,
  // a kong claimed off a discard 3x by the discarder alone, a kong added to a shown pung 1x by each other player.
  function kongPay(G, seat, how, from) {
    const R = G.rules; if (!R || !R.kongPay || !R.kongAmt) return;
    const A = R.kongAmt, d = [0, 0, 0, 0];
    if (how === 'exposed' && from != null) { d[from] -= 3 * A; d[seat] += 3 * A; }
    else for (let s = 0; s < 4; s++) if (s !== seat) { const p = (how === 'concealed' ? 2 : 1) * A; d[s] -= p; d[seat] += p; }
    G.chips = G.chips.map((c, i) => c + d[i]);
    G.kongPaid = (G.kongPaid || [0, 0, 0, 0]).map((c, i) => c + d[i]);
    G.kongNote = { n: ((G.kongNote && G.kongNote.n) || 0) + 1, seat, how, d };
  }

  // after any kong the player takes a replacement from the far end of the wall
  function kongDraw(G, seat) {
    let t = takeDead(G);
    while (t && isFlowerKind(t.k)) { G.flowers[seat].push(t); t = takeDead(G); }
    if (!t) { G.over = { type: 'draw' }; return; }
    G.hands[seat].push(t); G.drawn = t.id; G.kongRep = (G.kongRep || 0) + 1;
  }

  // what the player on turn may do with the tile just drawn
  function turnActions(G, seat) {
    if (!canDiscard(G, seat) || G.drawn == null) return null;
    const c = handKinds(G, seat), kongs = [];
    for (let k = 0; k < 34; k++) if (c[k] === 4) kongs.push(k);
    for (const m of G.melds[seat]) if (m.type === 'pung' && c[m.k] >= 1) kongs.push(m.k);
    const sc = evalFor(G, seat, null), win = !!(sc && SC.meetsMin(G.rules, sc));
    const short = sc && !win ? sc.faan : null;
    return win || kongs.length || short != null ? { win, kongs, short } : null;
  }
  function selfWin(G, seat) {
    const a = turnActions(G, seat);
    if (!a || !a.win) return 'You cannot win with this hand.';
    finishWin(G, seat, null, true, G.drawn, evalFor(G, seat, null));
    return null;
  }
  // A false win (詐糊): a player calls Sik Wu on a hand that does not reach the table minimum.
  // The hand ends and the caller pays the set amount to each other player.
  function finishFalse(G, seat) {
    const A = G.rules.falsePay || 0, d = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) if (s !== seat) { d[s] += A; d[seat] -= A; }
    G.chips = G.chips.map((c, i) => c + d[i]);
    G.claim = null; G.drawn = null;
    G.over = { type: 'false', seat, pay: d };
  }
  function falseWin(G, seat) {
    if (!G.rules.falseWin) return 'False wins are off at this table.';
    const a = turnActions(G, seat);
    if (!a || a.short == null || a.win) return 'You cannot call Sik Wu now.';
    finishFalse(G, seat); return null;
  }
  function finishAddedKong(G, seat, k) {
    const pm = G.melds[seat].find(m => m.type === 'pung' && m.k === k);
    pm.tiles.push(...takeFromHand(G, seat, k, 1)); pm.type = 'kong';
    G.drawn = null; say(G, seat, 'kong');
    kongPay(G, seat, 'added');
    kongDraw(G, seat);
  }
  function declareKong(G, seat, k) {
    const a = turnActions(G, seat);
    if (!a || !a.kongs.includes(k)) return 'You cannot make that kong.';
    const pm = G.melds[seat].find(m => m.type === 'pung' && m.k === k);
    if (pm && handKinds(G, seat)[k] >= 1) {
      // adding to a shown pung: another player may rob the kong and win on that tile
      const tile = G.hands[seat].find(t => t.k === k), opts = {};
      for (let s = 0; s < 4; s++) if (s !== seat && winOk(G, s, tile, { rob: true })) opts[s] = { win: true };
      if (Object.keys(opts).length) { G.claim = { rob: true, tile: { id: tile.id, k }, from: seat, opts, resp: {} }; return null; }
      finishAddedKong(G, seat, k);
    } else {
      G.melds[seat].push({ type: 'kong', k, tiles: takeFromHand(G, seat, k, 4), concealed: true });
      G.drawn = null; say(G, seat, 'kong');
      kongPay(G, seat, 'concealed');
      kongDraw(G, seat);
    }
    return null;
  }

  // The dealer rolls the dice to start the hand (the table can wait for this before play begins).
  function rollDice(G, seat) {
    if (!G.awaitRoll) return 'The dice have been rolled.';
    if (seat !== G.dealer) return 'Only the dealer rolls.';
    G.awaitRoll = false; return null;
  }

  // The next hand. The dealer stays after winning (and after a draw unless the table rotates on a draw);
  // otherwise the deal passes on. Returns null once all four rounds have been played.
  function nextDeal(G, rnd = Math.random) {
    const stay = !G.over ? true : (G.over.type === 'draw' || G.over.type === 'false') ? !G.rules.dealerRotatesOnDraw : (G.over.winners || [G.over.winner]).includes(G.dealer);
    let dealer = G.dealer, wind = G.wind;
    if (!stay) { dealer = NEXT(dealer); if (dealer === 0) wind++; }
    if (G.rules && G.rules.firstTo > 0) wind %= 4;   // first to N wins: the winds go round again until someone gets there
    else {
      const last = { east: 0, half: 1, full: 3 }[(G.rules && G.rules.length) || 'full'];   // East only, East and South, or all four winds
      if (wind > last) return null;
    }
    return deal(dealer, rnd, wind, G.rules, G.chips);
  }

  // What one player is allowed to see.
  function view(G, seat) {
    const mine = G.hands[seat].slice();
    let drawn = null;
    if (seat === G.turn && G.drawn != null && !G.over) {
      const i = mine.findIndex(t => t.id === G.drawn);
      if (i >= 0) drawn = mine.splice(i, 1)[0];
    }
    mine.sort((a, b) => a.k - b.k || a.id - b.id);
    // Which of the 144 ring places still hold a tile: 1 live wall, 2 dead wall, 0 empty.
    const wall = Array(144).fill('0');
    G.live.forEach(t => { wall[t.pos] = '1'; });
    G.dead.forEach(t => { wall[t.pos] = '2'; });
    const C = G.claim;
    return {
      wall: wall.join(''), pile: G.pile, dice: G.dice, breakPos: G.breakPos,
      hid: G.hid, me: seat, turn: G.turn, dealer: G.dealer, wind: G.wind, live: G.live.length,
      hand: mine, drawn, counts: G.hands.map(h => h.length),
      flowers: G.flowers, discards: G.discards,
      melds: G.melds.map((ms, s) => ms.map(m => (m.concealed && s !== seat && !G.over) ? { type: 'kong', concealed: true, k: null, tiles: m.tiles.map(t => ({ id: t.id, k: null })) } : m)),
      last: G.last, over: G.over, evt: G.evt, chips: G.chips, awaitRoll: !!G.awaitRoll, kongNote: G.kongNote || null, kongPaid: G.kongPaid || null,
      rules: { style: G.rules.style, table: G.rules.table, min: G.rules.minOn ? G.rules.min : 0, cap: G.rules.capOn ? G.rules.cap : 0 },
      canDiscard: canDiscard(G, seat), acts: turnActions(G, seat),
      claim: C ? { tile: C.tile, from: C.from, rob: !!C.rob, mine: C.opts[seat] && !C.resp[seat] ? C.opts[seat] : null, waiting: Object.keys(C.opts).map(Number).filter(s => !C.resp[s]) } : null,
      hands: G.over ? G.hands : null,
    };
  }

  return { DEAD, deal, discard, respond, selfWin, falseWin, declareKong, rollDice, nextDeal, view, shuffle, isFlowerKind, isWinning, claimOptions, evalFor, Score: SC };
})();
if (typeof module !== 'undefined') module.exports = MJ;
