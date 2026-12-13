/* The 3D table (three.js). Units are "table units": a tile is 1 wide, 1.364 tall, 0.74 thick.
   x runs to your right, y away from you, z up. You always sit at the bottom edge.
   Seats are counted anticlockwise from you: 0 you, 1 right, 2 across, 3 left. */
const Board = (() => {
  const A = 1, B = 1.364, C = 0.74;      // tile width, height, thickness
  const H = 9 + B / 2;                    // outer half-size of the wall ring (walls lie in a pinwheel)
  const TH = 14;                          // half-size of the table top
  const TILT = 40;                        // camera angle from straight down; larger = lower camera
  const GAP = 1;                          // tiles in a row are drawn a touch narrower so the joins show
  const DS = 0.95;                        // discard tile scale
  const PER_ROW = 6;                      // discards per row, like riichi tables
  const ROW0 = 3.3;                       // distance from table centre to the first discard row
  const BACK = ['#f4b64e', '#d98a2b'];    // tile backs, Mahjong Soul amber
  const WIND_CH = '東南西北';

  let renderer, scene, camera, wrap, cv, dyn, plaqueTex, plaqueCv, plateBox;
  let ready = false, last = null, raf = 0, W = 0, HT = 0, failed = false;
  const M = {}, FACE = [], plates = [];
  let geo, loaded = 0;
  function note(msg) { if (failed) return; const p = wrap.querySelector('.nogl'); if (p) p.textContent = msg; wrap.classList.toggle('nogl', !!msg); }
  function fail(msg) { failed = true; wrap.classList.add('nogl'); const p = wrap.querySelector('.nogl'); if (p) p.textContent = msg; console.error(msg); }

  // ---------- helpers ----------
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function glyph(ctx, ch, cx, cy, size, fill) {
    const G = GLYPHS[ch], s = size / 1000;
    ctx.save(); ctx.translate(cx - G.cx * s, cy + G.cy * s); ctx.scale(s, -s);
    ctx.fillStyle = fill; ctx.fill(new Path2D(G.d)); ctx.restore();
  }
  function rng(seed) {                    // small seeded random generator: same table on every phone
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hashStr = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // ---------- textures and materials ----------
  function canvasTex(cv2, aniso = true) {
    const t = new THREE.CanvasTexture(cv2);
    t.colorSpace = THREE.SRGBColorSpace;
    if (aniso) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  // Soft carpet: fine fibres at two scales over a deep base colour, kept low-contrast so it never glares.
  function feltTex(base) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, S, S);
    const r = rng(11);
    for (let i = 0; i < 9000; i++) {
      const px = r() * S, py = r() * S, a = r() * Math.PI, l = 2 + r() * 5;
      x.strokeStyle = r() < .5 ? `rgba(255,255,255,${(.012 + r() * .025).toFixed(3)})` : `rgba(0,0,0,${(.03 + r() * .05).toFixed(3)})`;
      x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    const t2 = canvasTex(c); t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(26, 26); return t2;
  }

  let theme = { felt: '#1b2a4e', back: '#dba04a' };
  function applyTheme() {
    if (!M.felt) return;
    if (M.felt.map) M.felt.map.dispose();
    M.felt.map = feltTex(theme.felt); M.felt.needsUpdate = true;
    M.back.color.set(theme.back);
    render();
  }
  function setTheme(th) { theme = Object.assign({}, theme, th); applyTheme(); }

  function loadFace(k, quiet) {                   // a tile face: body + the SVG art, as a texture
    return new Promise(res0 => {
      let done = false;
      const res = c => { if (done) return; done = true; if (!quiet) { loaded++; note('Loading the table… ' + loaded + '/42'); } res0(c); };
      const W2 = 132, H2 = 180, c = document.createElement('canvas'); c.width = W2; c.height = H2;
      setTimeout(() => res(c), 5000);
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, W2, H2); g.addColorStop(0, '#fcf7e8'); g.addColorStop(.52, '#f2e9cd'); g.addColorStop(1, '#e4d8b4');
      x.fillStyle = g; x.fillRect(0, 0, W2, H2);
      const img = new Image();
      img.onload = () => { try { x.drawImage(img, 0, 0, W2, H2); } catch (e) { console.error(e); } res(c); };
      img.onerror = () => res(c);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Tiles.standalone(k, W2, H2));
    });
  }

  async function refreshFaces() {            // redraw the suit tiles (after the corner numbers are switched on or off)
    if (!FACE[0]) return;
    const cs = await Promise.all(Array.from({ length: 34 }, (_, k) => loadFace(k, true)));
    cs.forEach((c, k) => { if (FACE[k].map) FACE[k].map.dispose(); FACE[k].map = canvasTex(c); FACE[k].needsUpdate = true; });
    render();
  }

  async function buildAssets() {
    M.ivory = new THREE.MeshLambertMaterial({ color: 0xefe6cb, vertexColors: true });
    M.back = new THREE.MeshLambertMaterial({ color: theme.back, vertexColors: true });
    M.felt = new THREE.MeshLambertMaterial({ map: feltTex(theme.felt) });
    M.gold = new THREE.MeshBasicMaterial({ color: 0xf0c75e, transparent: true, opacity: .95 });
    const faces = await Promise.all(Array.from({ length: 42 }, (_, k) => loadFace(k)));
    faces.forEach((c, k) => { FACE[k] = new THREE.MeshLambertMaterial({ map: canvasTex(c), vertexColors: true }); });
  }

  // One shared tile shape: an ivory slab (face up, +z) on a coloured base, corners softly rounded.
  // Groups (material slots): 0 face, 1 ivory sides, 2 back, 3 base sides (the back colour).
  function makeGeo() {
    const bs = 0.062, bt = 0.05, R = 0.088;            // bevel size/thickness, corner radius (all in tile units)
    const sh = new THREE.Shape();
    const x0 = -A / 2 + bs, x1 = A / 2 - bs, y0 = -B / 2 + bs, y1 = B / 2 - bs, r = R - bs * .5;
    sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r);
    sh.quadraticCurveTo(x1, y1, x1 - r, y1); sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r);
    sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    const slab = (total, z) => {
      const g = new THREE.ExtrudeGeometry(sh, { depth: total - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: 0, bevelSegments: 2, curveSegments: 4 });
      g.translate(0, 0, z + bt); return g;
    };
    const base = slab(C * 0.3, -C / 2), top = slab(C * 0.7, -C / 2 + C * 0.3);   // 30% coloured back, 70% ivory
    const parts = [[top, 0, 1], [base, 2, 3]], pos = [], nor = [], uv = [], col = [], groups = [];
    let vert = 0;
    for (const [g, capMat, sideMat] of parts) {
      g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
        const nz = Math.abs(n.getZ(i)), c = nz > 0.12 && nz < 0.97 ? 1.14 : 1;   // rounded edges are lifted so they catch the light
        col.push(c, c, c);
        uv.push((p.getX(i) + A / 2 - bs) / (A - 2 * bs), (p.getY(i) + B / 2 - bs) / (B - 2 * bs));
      }
      for (const gr of g.groups) groups.push({ start: vert + gr.start, count: gr.count, mat: gr.materialIndex === 0 ? capMat : sideMat });
      vert += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    groups.forEach(g => out.addGroup(g.start, g.count, g.mat));
    return out;
  }
  const tileMesh = faceMat => new THREE.Mesh(geo, [faceMat, M.ivory, M.back, M.back]);

  // ---------- the scene ----------
  function init(wrapEl, canvasEl) {
    wrap = wrapEl; cv = canvasEl; plateBox = wrap.querySelector('#plates');
    if (typeof THREE === 'undefined') return fail('The table needs three.min.js. Upload it to the repo, then reload.');
    if (typeof Tiles.standalone !== 'function') return fail('tiles.js is out of date. Upload the newest tiles.js, then reload.');
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    } catch (e) { return fail("This phone can't draw the 3D table. Try updating iOS or closing other tabs."); }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 1, 600);
    scene.add(new THREE.AmbientLight(0xffffff, 0.74));
    const sun = new THREE.DirectionalLight(0xffffff, 0.44); sun.position.set(-6, -10, 16); scene.add(sun);
    geo = makeGeo();

    plaqueCv = document.createElement('canvas'); plaqueCv.width = plaqueCv.height = 512;
    plaqueTex = canvasTex(plaqueCv);

    for (let r = 0; r < 4; r++) {
      const p = document.createElement('div'); p.className = 'plate';
      p.innerHTML = '<span class="pw"></span><span class="pn"><b></b><i></i></span>';
      plateBox.appendChild(p); plates.push(p);
    }
    new ResizeObserver(() => { if (fit()) { layoutPlates(); render(); } }).observe(wrap);
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => render());

    note('Loading the table… 0/42');
    buildAssets().then(() => {
     try {
      const top = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), M.felt); scene.add(top);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })); plaque.position.z = .05; scene.add(plaque);
      ready = true; note(''); applyTheme();
      if (fit()) layoutPlates();
      if (last) update(last);
     } catch (e) { fail('Table error: ' + (e && e.message || e)); }
    }).catch(e => fail('Table error: ' + (e && e.message || e)));
  }

  // Frame the table in the space the page leaves for it (overlays at the top and bottom take room).
  function reserves() {
    const bar = wrap.querySelector('.gbar'), side = wrap.querySelector('.side');
    const top = bar ? bar.offsetHeight + 6 : 0;
    const bot = side && side.offsetWidth > wrap.clientWidth * 0.7 ? side.offsetHeight + 8 : 0;
    return [top, bot];
  }
  function fit() {
    if (failed || !wrap) return false;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return false;
    W = w; HT = h;
    const [rt, rb] = reserves(), eh = Math.max(80, h - rt - rb);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.clearViewOffset();
    camera.aspect = w / eh;
    const tilt = TILT * Math.PI / 180, dir = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt));
    const hw = w / eh < 0.9 ? 11.8 : 13.6;       // narrow screens crop the side hands rather than shrink the table
    const pts = [[-hw, -11.2, 0], [hw, -11.2, 0], [hw, 13.6, 1.4], [-hw, 13.6, 1.4]].map(p => new THREE.Vector3(...p));
    const target = new THREE.Vector3(), q = new THREE.Vector3();
    let dist = 70;
    camera.up.set(0, 0, 1);
    for (let i = 0; i < 18; i++) {
      camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { q.copy(p).project(camera); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.99;
      const half = dist * Math.tan(camera.fov * Math.PI / 360);
      const rx = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), ry = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      target.addScaledVector(rx, (x0 + x1) / 2 * half * camera.aspect).addScaledVector(ry, (y0 + y1) / 2 * half);
    }
    camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.setViewOffset(w, eh, 0, -rt, w, h);
    camera.updateMatrixWorld(true);
    return true;
  }

  // Name plates sit in the blank corners of the screen: you bottom-left, the player on your right bottom-right,
  // across top-right, the player on your left top-left.
  function layoutPlates() {
    if (failed) return;
    const side = wrap.querySelector('.side'), [rt, rb] = reserves();
    const sideRight = side && side.offsetWidth <= wrap.clientWidth * 0.7;
    plates.forEach((p, r) => {
      const pw = p.offsetWidth, ph = p.offsetHeight, m = 8;
      const x = (r === 0 || r === 3) ? m : W - pw - m;
      let y;
      if (r === 3 || r === 2) y = rt + 2;
      else if (r === 0) y = HT - rb - ph - m;
      else y = HT - rb - ph - m - (sideRight ? side.offsetHeight + 12 : 0);
      if (r === 1 && sideRight) y = Math.max(y, rt + 2 + plates[2].offsetHeight + 6);   // stack under the across player's card
      p.style.left = x.toFixed(1) + 'px'; p.style.top = Math.max(rt, y).toFixed(1) + 'px';
    });
  }

  // ---------- the centre plaque: round, tiles left, and every seat's wind and chips ----------
  function drawPlaque(v) {
    const S = 512, x = plaqueCv.getContext('2d');
    x.clearRect(0, 0, S, S);
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#22345f'); g.addColorStop(1, '#131f3d');
    rr(x, 6, 6, S - 12, S - 12, 70); x.fillStyle = g; x.fill();
    x.strokeStyle = '#5f7fc4'; x.lineWidth = 6; rr(x, 14, 14, S - 28, S - 28, 62); x.stroke();
    x.fillStyle = '#0d1630'; rr(x, 118, 118, S - 236, S - 236, 34); x.fill();
    x.strokeStyle = '#3a5aa0'; x.lineWidth = 3; rr(x, 118, 118, S - 236, S - 236, 34); x.stroke();
    x.textAlign = 'center';
    x.fillStyle = '#f0c75e'; x.font = '700 44px system-ui, -apple-system, sans-serif';
    x.fillText(['East', 'South', 'West', 'North'][v.wind] + ' round', S / 2, 208);
    x.fillStyle = '#8fa6d8'; x.font = '600 30px system-ui, -apple-system, sans-serif'; x.fillText('tiles left', S / 2, 274);
    x.fillStyle = '#ffffff'; x.font = '700 96px system-ui, -apple-system, sans-serif'; x.fillText(String(v.live), S / 2, 358);
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4, wd = (s - v.dealer + 4) % 4, on = v.turn === s && !v.over;
      x.save(); x.translate(S / 2, S / 2); x.rotate(-r * Math.PI / 2); x.translate(-S / 2, -S / 2);
      // one label per side, centred in the band between the frame and the middle box (the band's centre is 66px from the edge)
      const chips = String(v.chips ? v.chips[s] : 500), cy = S - 66;
      x.font = '700 38px system-ui, -apple-system, sans-serif'; const tw = x.measureText(chips).width, gw = 46, gap = 16, w = gw + gap + tw, x0 = S / 2 - w / 2;
      if (on) { x.shadowColor = 'rgba(255,178,62,.85)'; x.shadowBlur = 12; rr(x, x0 - 24, cy - 26, w + 48, 52, 14); x.fillStyle = '#ffb23e'; x.fill(); x.shadowBlur = 0; }
      glyph(x, WIND_CH[wd], x0 + gw / 2, cy, 44, on ? '#1a1205' : (s === v.dealer ? '#ff7468' : '#dbe5ff'));
      x.fillStyle = on ? '#1a1205' : '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(chips, x0 + gw + gap, cy + 2); x.textBaseline = 'alphabetic';
      x.restore();
    }
    plaqueTex.needsUpdate = true;
  }

  // ---------- build everything for one view of the game ----------
  function rebuild(v) {
    if (dyn) scene.remove(dyn);
    dyn = new THREE.Group(); scene.add(dyn);
    const frames = [0, 1, 2, 3].map(r => { const g = new THREE.Group(); g.rotation.z = r * Math.PI / 2; dyn.add(g); return g; });

    // the four walls: two tiles high, face down, drawn from the break point anticlockwise
    for (let p = 0; p < 144; p++) {
      if (v.wall[p] === '0') continue;
      const rel = (((p / 36) | 0) - v.me + 4) % 4, q = p % 36, j = q >> 1, upper = !(q & 1);
      const m = tileMesh(M.ivory); m.rotation.x = Math.PI; m.scale.x = GAP;
      m.position.set(-H + A * (j + .5), -H + B / 2, upper ? C * 1.5 : C * .5);
      frames[rel].add(m);
    }

    // other players' hands: tiles standing, backs toward the centre; a gap before a fresh draw
    for (let r = 1; r < 4; r++) {
      const s = (v.me + r) % 4, n = v.counts[s], drew = n % 3 === 2 && v.turn === s && !v.over;
      for (let i = 0; i < n; i++) {
        const m = tileMesh(M.ivory); m.rotation.x = Math.PI / 2; m.scale.x = GAP;
        m.position.set(-7 + A * (i + .5) + (drew && i === n - 1 ? .5 : 0), -(TH - 1.3), B / 2);
        frames[r].add(m);
      }
    }

    // flowers and seasons set aside, face up, in front of each player's wall
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4;
      v.flowers[s].forEach((t, i) => {
        const m = tileMesh(FACE[t.k]); m.scale.setScalar(.85);
        m.position.set(-6.2 + 1.1 * i + .5, -(H + 1.05), C * .85 / 2); frames[r].add(m);
      });
    }

    // each player's discards in rows of six in front of their wall, readable from their own seat
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4;
      v.discards[s].forEach((t, i) => {
        const row = (i / PER_ROW) | 0, col = i % PER_ROW;
        const m = tileMesh(FACE[t.k]); m.scale.setScalar(DS);
        m.position.set((col - (PER_ROW - 1) / 2) * (A * DS + .03), -(ROW0 + B * DS / 2 + row * (B * DS + .04)), C * DS / 2);
        frames[r].add(m);
        if (v.last && v.last.id === t.id) {
          const h = new THREE.Mesh(new THREE.PlaneGeometry(A * DS + .36, B * DS + .36), M.gold);
          h.position.set(m.position.x, m.position.y, .02); frames[r].add(h);
        }
      });
    }

    drawPlaque(v);
  }

  function updatePlates(v) {
    plates.forEach((p, r) => {
      const s = (v.me + r) % 4, wd = (s - v.dealer + 4) % 4;
      p.classList.toggle('turn', v.turn === s && !v.over);
      p.classList.toggle('dealer', s === v.dealer);
      p.querySelector('.pw').textContent = WIND_CH[wd];
      p.querySelector('b').textContent = v.players[s] + (r === 0 ? ' (you)' : '');
      p.querySelector('i').textContent = (v.chips ? v.chips[s] : 500) + ' chips';
    });
  }

  function update(v) {
    last = v;
    if (failed) return;
    updatePlates(v);
    if (!ready) return;
    try { rebuild(v); render(); } catch (e) { fail('Table error: ' + (e && e.message || e)); }
  }

  function render() {
    if (failed || !ready || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderer.render(scene, camera); });
  }

  return { init, update, setTheme, refreshFaces, fit: () => { if (fit()) { layoutPlates(); render(); } }, get failed() { return failed; } };
})();
