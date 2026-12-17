// Hand tips: looks at your own tiles (and only what you can see on the table) and suggests
// scoring plans, a discard, call advice, a win meter and dead-tile warnings.
// Everything is worked out on your own device from your own view of the game; nothing is sent to anyone.
const Hints = (() => {
  const SUITS = ['characters', 'dots', 'bamboo'];
  const suitOf = k => (k < 27 ? Math.floor(k / 9) : -1);
  const rank = k => k % 9;                       // 0..8 for suited tiles
  const DRAGON_ID = { 31: 'red', 32: 'green', 33: 'white' };
  const DRAGON_ZH = { 31: '中', 32: '發', 33: '白' };
  const WIND_ZH = ['東', '南', '西', '北'];

  // A rough "tiles away" for a hand made only of pungs (no runs) plus a pair.
  function pungDist(c, m) {
    const need = 4 - m;
    let t = 0, p = 0;
    for (let k = 0; k < 34; k++) { if (c[k] >= 3) t++; else if (c[k] === 2) p++; }
    t = Math.min(t, need);
    const eye = p > 0 ? 1 : 0, part = Math.min(p - eye, need - t);
    return 2 * (need - t) - part - eye + 1;      // 0 = complete
  }

  function analyze(v, R, D) {
    const { shanten, Score, isWinning } = D;
    const hv = id => (Score.HANDS[id] ? Score.hv(R, id) || 0 : 0);
    const H = id => Score.HANDS[id];
    const me = v.me;
    const hand = [...v.hand, ...(v.drawn ? [v.drawn] : [])].filter(t => t.k < 34);
    const c = Array(34).fill(0); hand.forEach(t => c[t.k]++);
    const myMelds = v.melds[me] || [], m = myMelds.length;
    const concealed = myMelds.every(x => x.concealed);
    const min = (v.rules && v.rules.min) || 0;
    const chicken = R.mode === 'chicken' || !min;
    const seatIdx = (me - v.dealer + 4) % 4, seatK = 27 + seatIdx, roundK = 27 + v.wind;
    const holding = hand.length % 3 === 2;          // you have the extra tile and must discard

    // what you can see: your hand, every discard, every face-up set
    const vis = Array(34).fill(0), see = t => { if (t && t.k != null && t.k < 34) vis[t.k]++; };
    hand.forEach(see); v.discards.forEach(d => d.forEach(see)); v.melds.forEach(ms => (ms || []).forEach(x => x.tiles.forEach(see)));
    const unseen = k => Math.max(0, 4 - vis[k]);
    const discarded = k => v.discards.reduce((n, d) => n + d.filter(t => t.k === k).length, 0);
    const meldKinds = x => x.tiles.map(t => t.k).filter(k => k != null);
    const restrict = (cc, ok) => cc.map((n, k) => (ok(k) ? n : 0));
    const dist0 = (cc, mm) => shanten(cc, mm) + 1;   // 0 = complete

    // ---------- plans ----------
    const plans = [];
    const addPlan = (id, fn, keep, extra) => {
      const f = hv(id); if (f <= 0) return;
      const d = fn(c, m); if (d == null || d > 6) return;
      plans.push(Object.assign({ id, en: H(id).en, zh: H(id).zh, faan: f, dist: d, fn, keep, honours: true }, extra || {}));
    };
    // flushes: pick the suit you hold most of
    const suitCount = [0, 1, 2].map(s => hand.filter(t => suitOf(t.k) === s).length + myMelds.reduce((n, x) => n + meldKinds(x).filter(k => suitOf(k) === s).length, 0));
    const s = suitCount.indexOf(Math.max(...suitCount));
    const meldsIn = ok => myMelds.every(x => meldKinds(x).every(ok));
    const inMixed = k => suitOf(k) === s || k >= 27, inFull = k => suitOf(k) === s;
    if (meldsIn(inMixed)) addPlan('mixed', (cc, mm) => dist0(restrict(cc, inMixed), mm), inMixed, { suit: s });
    if (meldsIn(inFull)) addPlan('full', (cc, mm) => dist0(restrict(cc, inFull), mm), inFull, { suit: s, honours: false });
    if (myMelds.every(x => x.type !== 'chi')) addPlan('allTrip', (cc, mm) => pungDist(cc, mm), k => c[k] >= 2);
    const simple = k => k < 27 && rank(k) >= 1 && rank(k) <= 7;
    if (meldsIn(simple)) addPlan('simples', (cc, mm) => dist0(restrict(cc, simple), mm), simple, { honours: false });
    // small three dragons: two dragon pungs and a dragon pair
    const dragonTiles = [31, 32, 33].reduce((n, k) => n + Math.min(3, c[k] + (myMelds.some(x => x.k === k) ? 3 : 0)), 0);
    if (dragonTiles >= 5 && [31, 32, 33].every(k => c[k] || myMelds.some(x => x.k === k)))
      addPlan('smallDragons', (cc, mm) => { const have = [31, 32, 33].reduce((n, k) => n + Math.min(3, cc[k] + (myMelds.some(x => x.k === k) ? 3 : 0)), 0); return Math.max(0, 8 - have) + Math.max(0, dist0(cc, mm) - 1); }, k => k >= 31);

    // ---------- honour pungs that add faan on top of any plan ----------
    const adds = [];
    const honour = (k, id, label, zh) => {
      const f = hv(id); if (f <= 0) return;
      const inMeld = myMelds.some(x => x.k === k && x.type !== 'chi');
      const n = c[k];
      if (inMeld || n >= 3) adds.push({ k, id, label, zh, faan: f, secured: true });
      else if (n === 2) adds.push({ k, id, label, zh, faan: f, need: 1, outs: unseen(k), dead: unseen(k) === 0 });
    };
    [31, 32, 33].forEach(k => honour(k, DRAGON_ID[k], H(DRAGON_ID[k]).en, DRAGON_ZH[k]));
    honour(seatK, 'wind', 'Seat wind', WIND_ZH[seatIdx]);
    if (roundK !== seatK) honour(roundK, 'wind', 'Round wind', WIND_ZH[v.wind]);
    // flowers you already have
    let flowerFaan = 0;
    const fl = (v.flowers && v.flowers[me]) || [];
    if (R.flowers !== false) {
      if (!fl.length) flowerFaan += hv('noFlowers');
      else flowerFaan += hv('seatFlower') * fl.filter(t => t.k === 34 + seatIdx || t.k === 38 + seatIdx).length;
    }
    const secured = adds.filter(a => a.secured).reduce((n, a) => n + a.faan, 0) + flowerFaan;
    const concealBonus = concealed ? hv('concealed') : 0;

    // estimate for each plan: its own faan plus what it can keep (honour pungs only fit plans that allow honours)
    plans.forEach(p => {
      p.est = p.faan + (p.honours ? secured : flowerFaan);
      p.meets = chicken || p.est >= min;
    });
    const baseDist = dist0(c, m);
    const baseEst = secured + concealBonus;
    plans.sort((a, b) => (b.meets - a.meets) || (a.dist * 3 - a.faan * 0.25) - (b.dist * 3 - b.faan * 0.25));   // closer plans first; a bigger hand only wins a tie
    const top = plans[0] || null;

    // ---------- suggested discard ----------
    let discard = null;
    if (holding && v.canDiscard) {
      const target = !chicken && top ? top : null;   // in Chicken Hands, the fastest win comes first
      const protect = new Set(adds.filter(a => !a.dead).map(a => a.k));
      let best = null;
      for (let k = 0; k < 34; k++) {
        if (!c[k]) continue;
        c[k]--;
        const d = target ? target.fn(c, m) : dist0(c, m);
        const sh = shanten(c, m);
        c[k]++;
        const fits = target ? target.keep(k) : false;   // with a plan, tiles that do not fit it go first
        const score = d * 10 + sh * 4 + (protect.has(k) ? 6 : 0) + (fits ? 3 : 0) - Math.min(3, discarded(k)) * 0.4;
        if (!best || score < best.score) best = { k, score };
      }
      if (best) {
        const k = best.k;
        const useless = !plans.slice(0, 3).some(p => p.keep(k)) && !protect.has(k);
        discard = { k, why: useless ? 'no use to any plan' : 'least useful to your plan' };
        // safety: how many are already out, and whether someone's sets look like a flush in that suit
        const out = discarded(k);
        if (out >= 2) discard.safe = `${out} already discarded`;
        for (let o = 0; o < 4; o++) {
          if (o === me) continue;
          const ms = (v.melds[o] || []).filter(x => x.tiles.every(t => t.k != null));
          if (ms.length < 2) continue;
          const su = new Set(ms.flatMap(meldKinds).map(suitOf));
          su.delete(-1);
          if (su.size === 1 && [...su][0] === suitOf(k)) discard.risk = { seat: o, suit: SUITS[suitOf(k)] };
          if (su.size === 0 && k >= 27) discard.risk = { seat: o, suit: 'honours' };
        }
      }
    }

    // ---------- win meter: what a win would be worth right now ----------
    let meter = null;
    if (!holding && baseDist === 1) {
      const vals = [], waits = [];
      for (let k = 0; k < 34; k++) {
        if (!isWinning([...hand, { id: -1, k }], m)) continue;
        waits.push(k);
        for (const self of [false, true]) {
          const sc = Score.evaluate({ tiles: [...hand, { id: -1, k }], melds: myMelds.map(x => ({ type: x.type, k: x.k, concealed: !!x.concealed })), flowers: fl, seatIdx, roundWind: v.wind, self, winK: k, rules: R });
          if (sc) vals.push({ faan: sc.faan, ok: Score.meetsMin(R, sc), self });
        }
      }
      if (vals.length) {
        const fs = vals.map(x => x.faan);
        meter = { lo: Math.min(...fs), hi: Math.max(...fs), allOk: vals.every(x => x.ok), someOk: vals.some(x => x.ok), selfOnly: vals.filter(x => x.ok).every(x => x.self) && vals.some(x => x.ok), waits, deadWaits: waits.every(k => unseen(k) === 0) };
      }
    }

    // ---------- dead tiles ----------
    const dead = [];
    adds.filter(a => a.dead).forEach(a => dead.push(`All ${a.zh} are gone: ${a.label} pung is impossible.`));
    if (meter && meter.deadWaits) dead.push('Every tile you are waiting on is gone. Change your wait.');

    return { chicken, min, plans, top, adds, secured, concealBonus, concealed, baseDist, baseEst, discard, meter, dead, holding, suitName: SUITS };
  }

  // What a call would do to your plan: used on the Pung / Chi / Kong / Win buttons.
  function callAdvice(v, R, D, opt) {
    const { Score } = D;
    const info = analyze(v, R, D);
    const k = v.claim.tile.k;
    const out = [];
    const hand = [...v.hand].filter(t => t.k < 34);
    const c = Array(34).fill(0); hand.forEach(t => c[t.k]++);
    const m = (v.melds[v.me] || []).length;
    const top = info.top;
    const lostConc = info.concealed && info.concealBonus > 0;
    const say = (tiles, isChi) => {
      const bits = [];
      if (top) {
        const okHere = [...tiles, k].every(top.keep) && !(top.id === 'allTrip' && isChi);
        if (!okHere) bits.push({ t: 'breaks ' + top.en, bad: true });
        else {
          const cc = c.slice(); tiles.forEach(x => cc[x]--);
          const d = top.fn(cc, m + 1);
          bits.push({ t: (d < top.dist ? 'helps ' : 'keeps ') + top.en });
        }
      }
      if (!isChi && k >= 27) {
        const a = info.adds.find(x => x.k === k);
        if (a) bits.push({ t: `+${a.faan} ${a.zh}` });
      }
      if (lostConc) bits.push({ t: `loses Concealed (-${info.concealBonus})`, bad: true });
      return bits;
    };
    const o = v.claim.mine;
    if (o.win) {
      const fl = (v.flowers && v.flowers[v.me]) || [];
      const ev = Score.evaluate({ tiles: [...hand, { id: -1, k }], melds: (v.melds[v.me] || []).map(x => ({ type: x.type, k: x.k, concealed: !!x.concealed })), flowers: fl, seatIdx: (v.me - v.dealer + 4) % 4, roundWind: v.wind, self: false, winK: k, rob: !!v.claim.rob, rules: R });
      if (ev) out.push({ act: 'win', bits: [{ t: `worth ${ev.faan} faan` }] });
    }
    if (o.kong) out.push({ act: 'kong', bits: say([k, k, k], false) });
    if (o.pung) out.push({ act: 'pung', bits: say([k, k], false) });
    (o.chi || []).forEach(p => out.push({ act: 'chi', pair: p, bits: say(p, true) }));
    return out;
  }

  return { analyze, callAdvice };
})();
if (typeof module !== 'undefined') module.exports = Hints;
