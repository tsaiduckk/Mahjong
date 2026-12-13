/* Hong Kong mahjong game engine: pure rules, no screen or network code.
   Tile kinds: 0-8 characters, 9-17 dots, 18-26 bamboo, 27-30 winds (E S W N),
   31-33 dragons (red, green, white), 34-41 flowers and seasons (one each).
   A tile is {id, k}: id is unique (0-143), k is its kind. */
const MJ = (() => {
  const DEAD = 14;                      // tiles kept back as the dead wall
  const isFlowerKind = k => k >= 34;

  function shuffle(a, rnd = Math.random) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newWall(rnd) {
    const w = []; let id = 0;
    for (let k = 0; k < 34; k++) for (let c = 0; c < 4; c++) w.push({ id: id++, k });
    for (let k = 34; k < 42; k++) w.push({ id: id++, k });
    return shuffle(w, rnd);
  }

  // Replacement tiles come from the end of the dead wall; the live wall
  // gives up its last tile so the dead wall stays at 14.
  function takeDead(G) {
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

  function deal(dealer = 0, rnd = Math.random) {
    const all = newWall(rnd);
    const G = {
      hid: Math.random().toString(36).slice(2, 8), dealer, wind: 0, turn: dealer, drawn: null, last: null, over: null,
      dead: all.splice(all.length - DEAD, DEAD), live: all,
      hands: [[], [], [], []], flowers: [[], [], [], []],
      melds: [[], [], [], []], discards: [[], [], [], []],
    };
    for (let s = 0; s < 4; s++) for (let i = 0; i < 13; i++) G.hands[s].push(G.live.shift());
    for (let n = 0; n < 4; n++) flowerFix(G, (dealer + n) % 4);
    drawFor(G, dealer);                 // the dealer starts with 14 tiles
    return G;
  }

  // Returns an error string, or null when the discard was accepted.
  function discard(G, seat, id) {
    if (G.over) return 'The hand is over.';
    if (seat !== G.turn) return 'Not your turn.';
    const h = G.hands[seat];
    const i = h.findIndex(t => t.id === id);
    if (i < 0) return 'That tile is not in your hand.';
    const t = h.splice(i, 1)[0];
    G.discards[seat].push(t);
    G.last = { seat, id: t.id };
    G.drawn = null;
    G.turn = (seat + 1) % 4;
    drawFor(G, G.turn);
    return null;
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
    return {
      hid: G.hid, me: seat, turn: G.turn, dealer: G.dealer, wind: G.wind, live: G.live.length,
      hand: mine, drawn, counts: G.hands.map(h => h.length),
      flowers: G.flowers, discards: G.discards, melds: G.melds,
      last: G.last, over: G.over,
    };
  }

  return { DEAD, deal, discard, view, shuffle, isFlowerKind };
})();
if (typeof module !== 'undefined') module.exports = MJ;
