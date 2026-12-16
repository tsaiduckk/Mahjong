/* The 3D table (three.js). Units are "table units": a tile is 1 wide, 1.364 tall, 0.74 thick.
   x runs to your right, y away from you, z up. You always sit at the bottom edge.
   Seats are counted anticlockwise from you: 0 you, 1 right, 2 across, 3 left. */
const Board = (() => {
  const A = 1, B = 1.364, C = 0.74;      // tile width, height, thickness
  const H = 9 + B / 2;                    // outer half-size of the wall ring (walls lie in a pinwheel)
  const TH = 14;                          // half-size of the table top
  let tiltWide = 38;                   // landscape screens: a lower camera, so the table spreads across the width like Mahjong Soul
  const TILT = 32;                        // camera angle from straight down; larger = lower camera
  const GAP = 1;                          // tiles in a row are drawn a touch narrower so the joins show
  const DS = 1.15;                        // discard tile scale
  const PLQ = 6 * (A * DS + .03);         // the centre plaque is exactly one row of six discards wide
  const ROW0 = PLQ / 2 + .04;             // first discard row sits right against the plaque
  const ROW_X0 = -PLQ / 2;                    // rows line up with the plaque edges; the four rows never meet at the corners
  const PER_ROW = 6;                      // discards per row, like riichi tables
  const BACK = ['#f4b64e', '#d98a2b'];    // tile backs, Mahjong Soul amber
  const WIND_CH = '東南西北';
  const SHOW_WALL = false;
  let wideMode = false;                   // landscape layout: side players sit further out, your flowers move beside your called sets
  const sideOut = r => wideMode && (r === 1 || r === 3) ? 1.9 : 0;   // extra distance for the players on your left and right                // Mahjong Soul style: the wall is hidden, the tiles-left count is on the plaque

  let renderer, scene, camera, wrap, cv, dyn, plaqueTex, plaqueCv, plateBox;
  let curFrames = null, flats = [], hlK = null, hlMeshes = [];   // table tiles lying face up, and the kind to light up
  let ready = false, last = null, raf = 0, W = 0, HT = 0, failed = false;
  const M = {}, FACE = [], plates = [];
  let geo, loaded = 0, fitKey = '', plateKey = '';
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
    if (aniso) t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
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

  let theme = { felt: '#1b2a4e', back: '#dba04a', face: 'white' };
  const FACES = { white: { g: ['#ffffff', '#f6f6f3', '#e4e4df'], body: 0xf1f1ec }, ivory: { g: ['#fcf7e8', '#f2e9cd', '#e4d8b4'], body: 0xefe6cb } };
  function applyTheme() {
    if (!M.felt) return;
    if (M.felt.map) M.felt.map.dispose();
    M.felt.map = feltTex(theme.felt); M.felt.needsUpdate = true;
    M.back.color.set(theme.back);
    render();
  }
  function setTheme(th) {
    const faceWas = theme.face; theme = Object.assign({}, theme, th); applyTheme();
    if (theme.face !== faceWas && M.ivory) { M.ivory.color.setHex((FACES[theme.face] || FACES.white).body); refreshFaces(); }
  }

  function loadFace(k, quiet) {                   // a tile face: body + the SVG art, as a texture
    return new Promise(res0 => {
      let done = false;
      const res = c => { if (done) return; done = true; if (!quiet) { loaded++; note('Loading the table… ' + loaded + '/42'); } res0(c); };
      const W2 = 396, H2 = 540, c = document.createElement('canvas'); c.width = W2; c.height = H2;
      setTimeout(() => res(c), 5000);
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, W2, H2); const fc = (FACES[theme.face] || FACES.white).g; g.addColorStop(0, fc[0]); g.addColorStop(.52, fc[1]); g.addColorStop(1, fc[2]);
      x.fillStyle = g; x.fillRect(0, 0, W2, H2);
      const img = new Image();
      img.onload = () => { try { x.drawImage(img, 0, 0, W2, H2); } catch (e) { console.error(e); } res(c); };
      img.onerror = () => res(c);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent((window.TilesBold || Tiles).standalone(k, W2, H2))   // table tiles use the bold faces;
    });
  }

  async function refreshFaces() {            // redraw the suit tiles (after the corner numbers are switched on or off)
    if (!FACE[0]) return;
    const cs = await Promise.all(Array.from({ length: 34 }, (_, k) => loadFace(k, true)));
    cs.forEach((c, k) => { if (FACE[k].map) FACE[k].map.dispose(); FACE[k].map = canvasTex(c); FACE[k].needsUpdate = true; });
    render();
  }

  async function buildAssets() {
    M.ivory = new THREE.MeshLambertMaterial({ color: (FACES[theme.face] || FACES.white).body, vertexColors: true });
    M.back = new THREE.MeshLambertMaterial({ color: theme.back, vertexColors: true });
    M.felt = new THREE.MeshLambertMaterial({ map: feltTex(theme.felt) });
    M.gold = new THREE.MeshBasicMaterial({ color: 0xf0c75e, transparent: true, opacity: .95 });
    M.hl = new THREE.MeshBasicMaterial({ color: 0x45e0ff, transparent: true, opacity: .95 });
    M.hlRing = new THREE.MeshBasicMaterial({ color: 0x5ae6ff, transparent: true, opacity: .98, depthWrite: false });
    M.hlTop = new THREE.MeshBasicMaterial({ color: 0x3fd8ff, transparent: true, opacity: .16, depthWrite: false });   // a very light wash over the face
    M.goldWrap = new THREE.MeshBasicMaterial({ color: 0xffd36a });
    M.goldGlow = new THREE.MeshBasicMaterial({ color: 0xf0c75e, transparent: true, opacity: .16, depthWrite: false });
    const faces = await Promise.all(Array.from({ length: 42 }, (_, k) => loadFace(k)));
    // faces are not shaded by the lights, so the ink keeps full contrast like printed tiles (the sides and backs still are)
    faces.forEach((c, k) => { FACE[k] = new THREE.MeshBasicMaterial({ map: canvasTex(c), vertexColors: true }); });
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
      p.innerHTML = '<span class="pa"></span><span class="pw"></span><span class="pn"><b></b><i></i></span><span class="tl"></span>';
      plateBox.appendChild(p); plates.push(p);
    }
    new ResizeObserver(() => { if (fit()) { layoutPlates(); render(); } }).observe(wrap);
    if (window.visualViewport) {   // pinch-zoom: redraw at the new sharpness once the fingers stop
      let zt = 0; window.visualViewport.addEventListener('resize', () => { clearTimeout(zt); zt = setTimeout(() => { if (fit()) { layoutPlates(); render(); } }, 150); });
    }
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => render());

    note('Loading the table… 0/42');
    buildAssets().then(() => {
     try {
      const top = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), M.felt); scene.add(top);
      { // Mahjong Soul style table: a wooden rim, dark floor beyond it, and a faint square with corner lines on the felt
        const RIM = 15.4, RW = .9, wood = new THREE.MeshLambertMaterial({ color: 0x6b3a22 }), dark = new THREE.MeshBasicMaterial({ color: 0x06080f });
        const line = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .13, depthWrite: false });
        for (let i = 0; i < 4; i++) {
          const g = new THREE.Group(); g.rotation.z = i * Math.PI / 2; scene.add(g);
          const odd = i % 2 === 1, ry = odd ? RIM + 1.9 : RIM, rx = odd ? RIM : RIM + 1.9;   // wider than deep, like a real table seen from your seat
          const rim = new THREE.Mesh(new THREE.BoxGeometry(2 * rx + 2 * RW, RW, .7), wood); rim.position.set(0, -(ry + RW / 2), .35); g.add(rim);
          const fl = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), dark); fl.position.set(0, -(ry + RW + 60), .01); g.add(fl);
          const Ly = odd ? 12.2 : 10.4, Lx = odd ? 10.4 : 12.2, t = .07;
          const edge = new THREE.Mesh(new THREE.PlaneGeometry(2 * Lx + t, t), line); edge.position.set(0, -Ly, .012); g.add(edge);
          const dx = Lx - 3.3, dy = Ly - 3.3, diag = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(dx, dy), t), line);
          diag.position.set(-(Lx + 3.3) / 2, -(Ly + 3.3) / 2, .012); diag.rotation.z = Math.atan2(dy, dx); g.add(diag);
        }
      }
      { // a raised slab with softly rounded corners; the printed face is mapped onto its top
        const W = PLQ, R = .32, sh = new THREE.Shape(), a = W / 2;
        sh.moveTo(-a + R, -a); sh.lineTo(a - R, -a); sh.absarc(a - R, -a + R, R, -Math.PI / 2, 0); sh.lineTo(a, a - R); sh.absarc(a - R, a - R, R, 0, Math.PI / 2);
        sh.lineTo(-a + R, a); sh.absarc(-a + R, a - R, R, Math.PI / 2, Math.PI); sh.lineTo(-a, -a + R); sh.absarc(-a + R, -a + R, R, Math.PI, Math.PI * 1.5);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 10 });
        plaqueTex.repeat.set(1 / W, 1 / W); plaqueTex.offset.set(.5, .5);
        const top = new THREE.MeshBasicMaterial({ map: plaqueTex }), side = new THREE.MeshLambertMaterial({ color: 0x2a3d70 });
        const plaque = new THREE.Mesh(geo, [top, side]); plaque.position.z = .03; scene.add(plaque);
      }
      ready = true; note(''); applyTheme();
      if (fit()) layoutPlates();
      if (last) update(last);
     } catch (e) { fail('Table error: ' + (e && e.message || e)); }
    }).catch(e => fail('Table error: ' + (e && e.message || e)));
  }

  // Frame the table in the space the page leaves for it (overlays at the top and bottom take room).
  function reserves() {
    const bar = wrap.querySelector('.gbar'), side = wrap.querySelector('.side');
    const hand = document.getElementById('hand'), overlay = !!hand && getComputedStyle(hand).position === 'absolute';
    const top = overlay ? 4 : bar ? bar.offsetHeight + 6 : 0;          // landscape: the table runs right up to the top, the menu links sit in the corners
    const bot = overlay ? Math.round(hand.offsetHeight)      // landscape: the hand floats over the table
      : side && side.offsetWidth > wrap.clientWidth * 0.7 ? side.offsetHeight + 8 : 0;
    return [top, bot];
  }
  function fit() {
    if (failed || !wrap) return false;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return false;
    W = w; HT = h;
    const [rt, rb] = reserves(), eh = Math.max(80, h - rt - rb);
    const zoom0 = window.visualViewport ? window.visualViewport.scale || 1 : 1, hand0 = document.getElementById('hand');
    const wide0 = !!hand0 && getComputedStyle(hand0).position === 'absolute';
    const key = [w, h, rt, rb, zoom0, window.devicePixelRatio, wide0, tiltWide].join();
    if (key === fitKey) return 2;   // same size and layout: the camera, canvas and cards are already right
    fitKey = key;
    // full screen resolution, and more while the page is pinch-zoomed so zoomed-in table tiles stay sharp
    // (capped so the drawing never passes about 7 million pixels, which phones handle comfortably)
    const zoom = window.visualViewport ? Math.max(1, Math.min(3, window.visualViewport.scale || 1)) : 1;
    const base = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
    renderer.setPixelRatio(Math.min(base * zoom, Math.max(base, Math.sqrt(7e6 / (w * h)))));
    renderer.setSize(w, h, false);
    camera.clearViewOffset();
    const hand = document.getElementById('hand'), wide = !!hand && getComputedStyle(hand).position === 'absolute';
    if (wide !== wideMode) { wideMode = wide; if (last && ready) { rebuild(last); built = true; } }
    camera.fov = wide ? 24 : 36;               // landscape: a longer lens, so the far side is not shrunk by perspective
    camera.aspect = w / eh;
    const tilt = (wide ? tiltWide : TILT) * Math.PI / 180, dir = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt));
    const hw = w / eh < 0.9 ? 11.8 : 13.6;       // narrow screens crop the side hands rather than shrink the table
    const pts = (wide
      ? [[-17.2, -7, 0], [17.2, -7, 0], [-17.2, 8, 0], [17.2, 8, 0], [-7.6, 13.6, 1.4], [7.6, 13.6, 1.4], [-5, -9.4, 0], [5, -9.4, 0]]   // the other three hands at the edges, your discards and flowers at the bottom
      : [[-hw, -11.2, 0], [hw, -11.2, 0], [hw, 13.6, 1.4], [-hw, 13.6, 1.4]]).map(p => new THREE.Vector3(...p));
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
    evenPlates();
    const side = wrap.querySelector('.side'), [rt, rb] = reserves();
    const hand = document.getElementById('hand'), overlay = !!hand && getComputedStyle(hand).position === 'absolute';
    if (overlay) {
      // landscape, like Mahjong Soul: each name sits on the table beside that player's hand
      const m = 8, bar = wrap.querySelector('.gbar'), bh = bar ? bar.offsetHeight : 0, q = new THREE.Vector3();
      const at = (x, y, z) => { q.set(x, y, z).project(camera); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * HT]; };
      plates.forEach((p, r) => {
        const pw = p.offsetWidth, ph = p.offsetHeight;
        let x, y, a;
        if (r === 0) { a = at(-10.5, -10.4, 0); x = a[0] - pw / 2; y = a[1] - ph / 2; }       // you: above your hand, to the left
        else if (r === 1) { a = at(15.9, 1.5, 0); x = a[0] + 4; y = a[1] - ph / 2; }          // right: outside their hand
        else if (r === 3) { a = at(-15.9, 1.5, 0); x = a[0] - pw - 4; y = a[1] - ph / 2; }    // left: outside their hand
        else { a = at(8.4, 12.9, 1); x = a[0] + 6; y = a[1] - ph / 2; }                       // across: past the end of their hand
        x = Math.max(m, Math.min(W - pw - m, x)); y = Math.max(bh + 2, Math.min(HT - rb - ph - 4, y));
        p.style.left = x.toFixed(1) + 'px'; p.style.top = y.toFixed(1) + 'px';
      });
      return;
    }
    const sideRight = side && side.offsetWidth > 0 && side.offsetWidth <= wrap.clientWidth * 0.7;   // a hidden panel has no width and must not push a card up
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
  let plaquePulse = 0, pulseT = 0;
  function pulseLoop(on) {   // the tiles-left number breathes while ten or fewer remain
    if (on && !pulseT) pulseT = setInterval(() => { if (!last || document.hidden || !wrap.offsetWidth) return; plaquePulse = .5 + .5 * Math.sin(performance.now() / 260); drawPlaque(last); render(); }, 90);
    else if (!on && pulseT) { clearInterval(pulseT); pulseT = 0; plaquePulse = 0; }
  }
  function drawPlaque(v) {
    const S = 512, x = plaqueCv.getContext('2d');
    x.clearRect(0, 0, S, S);
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#22345f'); g.addColorStop(1, '#131f3d');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.strokeStyle = '#5f7fc4'; x.lineWidth = 6; rr(x, 16, 16, S - 32, S - 32, 22); x.stroke();
    x.fillStyle = '#0d1630'; rr(x, 118, 118, S - 236, S - 236, 34); x.fill();
    x.strokeStyle = '#3a5aa0'; x.lineWidth = 3; rr(x, 118, 118, S - 236, S - 236, 34); x.stroke();
    x.textAlign = 'center';
    x.fillStyle = '#f0c75e'; x.font = '700 44px system-ui, -apple-system, sans-serif';
    x.fillText(['East', 'South', 'West', 'North'][v.wind] + ' round', S / 2, 208);
    x.fillStyle = '#8fa6d8'; x.font = '600 30px system-ui, -apple-system, sans-serif'; x.fillText('tiles left', S / 2, 274);
    const low10 = v.live <= 10 && !v.over;
    if (low10) { x.save(); x.shadowColor = 'rgba(255,150,40,' + (.35 + .65 * plaquePulse) + ')'; x.shadowBlur = 10 + 26 * plaquePulse; }
    x.fillStyle = low10 ? (v.live <= 4 ? '#ff7a4a' : '#ffb23e') : '#ffffff'; x.font = '700 96px system-ui, -apple-system, sans-serif'; x.fillText(String(v.live), S / 2, 358);
    if (low10) x.restore();
    pulseLoop(low10);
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

  // ---------- outlines ----------
  function rrPath(p, w, h, r) {   // a rounded rectangle centred on 0,0
    const x = -w / 2, y = -h / 2;
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p;
  }
  const rrCache = {};
  const roundRect = (w, h, r) => { const k = [w, h, r].map(n => n.toFixed(3)).join(); return rrCache[k] || (rrCache[k] = new THREE.ShapeGeometry(rrPath(new THREE.Shape(), w, h, r), 6)); };
  // a band that hugs a tile's sides from the felt up to just above its face: tile size w x h, band thickness t, height d
  const bandCache = {};
  function wrapBand(w, h, t, d, mat) {
    const key = [w, h, t, d].map(n => n.toFixed(3)).join();
    let g = bandCache[key];
    if (!g) {
      const r = .13 * w, gap = .012, sh = rrPath(new THREE.Shape(), w + 2 * (t + gap), h + 2 * (t + gap), r + t);
      sh.holes.push(rrPath(new THREE.Path(), w + 2 * gap, h + 2 * gap, r));
      g = bandCache[key] = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 });
    }
    return new THREE.Mesh(g, mat);
  }

  // ---------- effects ----------
  // an automatic table: the four walls rise out of the felt, wait while the dice roll, then sink as the tiles are dealt
  // The wall goes up when a hand is dealt and stays up until the dealer rolls; it sinks once the tiles are drawn.
  let wallG = null, dealHid = null, dealStart = 0;
  const easeC = t => 1 - Math.pow(1 - t, 3), WLOW = -C * 2.4;
  function wallUp() {
    if (wallG) return;
    const g = wallG = buildWall(); g.position.z = WLOW;
    fx(700, t => { if (wallG === g) { g.position.z = WLOW * (1 - easeC(t)); g.visible = true; } });
  }
  function wallDown(delay) {
    const g = wallG; if (!g) return; wallG = null;
    fx(800, t => { g.position.z = WLOW * easeC(t); g.visible = g.position.z > WLOW + .02; }, { delay, done: () => g.parent && g.parent.remove(g) });
  }
  function buildWall() {
    const g = new THREE.Group(); fxFrame(0).parent.add(g);
    for (let r = 0; r < 4; r++) {
      const f = new THREE.Group(); f.rotation.z = r * Math.PI / 2; g.add(f);
      for (let j = 0; j < 18; j++) for (const upper of [true, false]) {
        const m = tileMesh(M.ivory); m.rotation.x = Math.PI; m.scale.x = GAP;
        m.position.set(-H + A * (j + .5), -H + B / 2, upper ? C * 1.5 : C * .5); f.add(m);
      }
    }
    return g;
  }
  // a gold glow under a freshly called set
  function flash(r, x, y, w, h, dur) {
    const mat = M.gold.clone(); mat.opacity = 0; mat.depthWrite = false;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, .03); fxFrame(r).add(p);
    fx(900, t => { mat.opacity = t < .3 ? t / .3 * .9 : .9 * (1 - (t - .3) / .7); p.scale.setScalar(1 + .12 * Math.sin(Math.PI * Math.min(1, t * 2))); }, { delay: dur * .6, done: () => { if (p.parent) p.parent.remove(p); p.geometry.dispose(); mat.dispose(); } });
  }
  // a ring that spreads from the spot a claimed discard left
  function ripple(pos) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .9, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .75, 40), mat); ring.position.set(pos.x, pos.y, .05); fxFrame(pos.r).add(ring);
    fx(650, t => { ring.scale.setScalar(1 + t * 2.6); mat.opacity = .9 * (1 - t); }, { done: () => { if (ring.parent) ring.parent.remove(ring); ring.geometry.dispose(); mat.dispose(); } });
  }

  // ---------- build everything for one view of the game ----------
  function rebuild(v) {
    if (dyn) scene.remove(dyn);
    tweens.length = 0;
    const newHand = seen.hid !== v.hid;
    dyn = new THREE.Group(); scene.add(dyn);
    const frames = [0, 1, 2, 3].map(r => { const g = new THREE.Group(); g.rotation.z = r * Math.PI / 2; dyn.add(g); return g; });
    curFrames = frames; flats = []; hlMeshes = []; let lastPos = null;

    // the four walls: two tiles high, face down, drawn from the break point clockwise, replacements from the far end
    for (let p = 0; p < 144 && SHOW_WALL; p++) {
      if (v.wall[p] === '0') continue;
      const rel = (((p / 36) | 0) - v.me + 4) % 4, q = p % 36, j = q >> 1, upper = !(q & 1);
      const m = tileMesh(M.ivory); m.rotation.x = Math.PI; m.scale.x = GAP;
      m.position.set(-H + A * (j + .5), -H + B / 2, upper ? C * 1.5 : C * .5);
      frames[rel].add(m);
    }

    // a new hand: the wall rises and waits for the dealer's roll; once rolled, the tiles are drawn and the wall sinks
    const waiting = !!v.awaitRoll && !v.over;
    if (newHand && !waiting && wallG) wallDown(0);
    if (newHand && waiting) wallUp();
    const fresh0 = newHand && !waiting && v.discards.every(d => !d.length) && !v.over;   // a fresh deal without a roll step
    const rolled = !newHand && seen.waiting && !waiting;
    if (fresh0) { wallUp(); }
    const dealNow = fresh0 || rolled, now0 = performance.now();
    if (dealNow) { dealHid = v.hid; dealStart = now0 + (rolled ? 1300 : 1000); wallDown(dealStart - now0 + 1100); }   // the deal follows the dice
    // a move made while the tiles are still being dealt redraws the table: carry on the same deal instead of starting again
    const inDeal = !waiting && dealHid === v.hid && now0 < dealStart + 1500;
    const D0 = inDeal ? dealStart - now0 : 0;
    seen.waiting = waiting;
    const dealing = inDeal || (newHand && !waiting && !fresh0);

    // other players' hands: tiles standing, backs toward the centre; a gap before a fresh draw
    for (let r = 1; r < 4; r++) {
      const s = (v.me + r) % 4, n = waiting ? 0 : v.counts[s], drew = n % 3 === 2 && v.turn === s && !v.over;   // no hands until the dice are rolled
      for (let i = 0; i < n; i++) {
        const m = tileMesh(M.ivory); m.rotation.x = Math.PI / 2; m.scale.x = GAP;
        m.position.set(-7 + A * (i + .5) + (drew && i === n - 1 ? .5 : 0), -(TH - 1.3 + sideOut(r)), B / 2);
        frames[r].add(m);
        if (dealing) tween(m, V3(m.position.x, m.position.y + 1.3, m.position.z + .8), 260, { delay: D0 + Math.min(3, i >> 2) * 240 + (i & 3) * 30 + r * 50, pop: .85 });   // drawn in, four at a time
      }
    }

    // sets a player has called, laid face up at the right-hand end of their hand row (yours are shown over the hand);
    // the lane lies beyond the flowers so the two never touch, and the spacing tightens if the hand is crowded
    for (let r = 1; r < 4; r++) {
      const s = (v.me + r) % 4, tiles = (v.melds[s] || []).flatMap(mm => mm.tiles), S = .86;
      const ms = v.melds[s] || [], fresh = !newHand && ms.length > seen.melds[s] ? ms.slice(seen.melds[s]).reduce((n, mm) => n + mm.tiles.length, 0) : 0;
      const step = Math.min(A * S + .03, Math.max(.4, (14.4 - v.counts[s] - .5) / Math.max(1, tiles.length)));
      if (fresh) flash(r, 7 - step * (tiles.length - fresh / 2), -(13.0 + sideOut(r)), step * fresh + .3, B * S + .3, 420);
      tiles.forEach((t, off) => {
        const m = t.k == null ? tileMesh(M.ivory) : tileMesh(FACE[t.k]);
        if (t.k == null) m.rotation.x = Math.PI;
        m.scale.setScalar(S);
        m.position.set(7 - step * (off + .5), -(13.0 + sideOut(r)), C * S / 2);
        frames[r].add(m);
        if (t.k != null) flats.push({ r, x: m.position.x, y: m.position.y, s: S, k: t.k });
        if (off >= tiles.length - fresh) {
          const claimed = seen.lastPos && ms.some(mm => mm.claimed === t.id && mm.from != null);
          if (claimed) { const [fx2, fy2] = across(seen.lastPos.x, seen.lastPos.y, seen.lastPos.r, r); tween(m, V3(fx2, fy2, 1.2), 420, { arc: 2.2 }); }   // the called tile flies over from the discards
          else tween(m, V3(m.position.x, m.position.y + 2, m.position.z + 1.6), 300, { delay: 200 + (off - (tiles.length - fresh)) * 50, pop: .5 });
        }
      });
    }

    const anyCall = !newHand && [0, 1, 2, 3].some(s => (v.melds[s] || []).length > seen.melds[s] && (v.melds[s] || []).slice(seen.melds[s]).some(mm => mm.claimed != null && mm.from != null));
    if (anyCall && seen.lastPos) ripple(seen.lastPos);

    // flowers and seasons set aside, face up, in front of each player's wall
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4;
      if (r === 0 && wideMode) continue;
      (waiting ? [] : v.flowers[s]).forEach((t, i) => {
        const m = tileMesh(FACE[t.k]); m.scale.setScalar(1);
        m.position.set(-6.2 + 1.08 * i + .5, -(r === 0 ? H + 1.1 : H + 1.7 + sideOut(r)), C / 2); frames[r].add(m);
        flats.push({ r, x: m.position.x, y: m.position.y, s: 1, k: t.k });
        if (dealing) tween(m, V3(m.position.x, m.position.y - 1.2, m.position.z + 1.2), 280, { delay: D0 + 1050 + i * 90 + r * 60, pop: .6 });   // flowers come out after the deal
        else if (!newHand && i >= seen.flowers[s]) {   // a flower is set aside, and blooms
          tween(m, V3(m.position.x, m.position.y - 2, m.position.z + 2), 320, { pop: .5 });
          setTimeout(() => emit('bloom', toScreen(r, -6.2 + 1.08 * i + .5, -(r === 0 ? H + 1.1 : H + 1.7 + sideOut(r)), C)), 260);
        }
      });
    }

    // each player's discards in rows of six in front of their wall, readable from their own seat
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4;
      v.discards[s].forEach((t, i) => {
        const row = (i / PER_ROW) | 0, col = i % PER_ROW;
        const m = tileMesh(FACE[t.k]); m.scale.setScalar(DS);
        m.position.set(ROW_X0 + (col + .5) * (A * DS + .03), -(ROW0 + B * DS / 2 + row * (B * DS + .04)), C * DS / 2);
        frames[r].add(m);
        flats.push({ r, x: m.position.x, y: m.position.y, s: DS, k: t.k });
        if (v.last && v.last.id === t.id) {
          // the newest discard: a gold band wrapped round the tile's edges, with a faint glow on the felt around it
          const h = new THREE.Group(), w = A * DS, hh = B * DS;
          h.add(wrapBand(w, hh, .085 * DS, C * DS + .02, M.goldWrap));
          const glow = new THREE.Mesh(roundRect(w + .5, hh + .5, .3), M.goldGlow); glow.position.z = .008; h.add(glow);
          h.position.set(m.position.x, m.position.y, 0); frames[r].add(h);
          flats[flats.length - 1].last = true;
          lastPos = { r, x: m.position.x, y: m.position.y };
          if (seen.last !== t.id) {   // the newest discard glides out from the player's hand and drops onto its spot
            const y0 = r === 0 ? -(TH + .5) : -(TH - 1.3 + sideOut(r));
            tween(m, V3(m.position.x * .3, y0, m.position.z + 1.2), 380, { arc: 1.6, bounce: true });
            h.visible = false; setTimeout(() => { h.visible = true; render(); }, 380);
          }
        }
      });
    }

    seen.hid = v.hid; seen.last = v.last && v.last.id; seen.lastPos = lastPos || seen.lastPos;
    for (let s = 0; s < 4; s++) { seen.melds[s] = (v.melds[s] || []).length; seen.flowers[s] = (v.flowers[s] || []).length; }
    applyHL();
    drawPlaque(v);
  }

  // a bright frame under every revealed tile (discards, flowers, called sets) of the kind you are pointing at
  function applyHL() {
    hlMeshes.forEach(m => { if (m.parent) m.parent.remove(m); });
    hlMeshes = [];
    if (hlK == null || !curFrames || !M.hl) return;
    for (const f of flats) {
      if (f.k !== hlK || f.last) continue;   // the gold band on the newest discard wins over the blue
      // a thin cyan band wrapped round the tile's edges, like the gold one but slimmer
      const band = wrapBand(A * f.s, B * f.s, .055 * f.s, C * f.s + .015, M.hlRing);
      band.position.set(f.x, f.y, 0); curFrames[f.r].add(band); hlMeshes.push(band);
      const tint = new THREE.Mesh(roundRect(A * f.s * .94, B * f.s * .94, .1 * f.s), M.hlTop);   // and a very light wash over the face
      tint.position.set(f.x, f.y, C * f.s + .012); curFrames[f.r].add(tint); hlMeshes.push(tint);
    }
  }
  function setHighlight(k) { k = k == null ? null : k; if (k === hlK) return; hlK = k; applyHL(); render(); }

  function updatePlates(v) {
    plates.forEach((p, r) => {
      const s = (v.me + r) % 4, wd = (s - v.dealer + 4) % 4;
      p.classList.toggle('turn', v.turn === s && !v.over);
      p.classList.toggle('dealer', s === v.dealer);
      p.querySelector('.pw').textContent = WIND_CH[wd];
      p.querySelector('.pa').textContent = (v.avatars && v.avatars[s]) || '';
      p.classList.toggle('away', !!(v.away && v.away[s]));
      p.querySelector('b').textContent = v.players[s] + (r === 0 ? ' (you)' : '');
      p.querySelector('i').textContent = (v.chips ? v.chips[s] : 500) + ' chips';
      // win tally: hands won this game, with a little pop when it goes up
      const tl = p.querySelector('.tl'), n = v.tally && v.wins ? v.wins[s] || 0 : 0, was = +(tl.dataset.n || 0);
      tl.textContent = n ? '🏆 ' + n : ''; tl.hidden = !n; tl.dataset.n = n;
      if (n > was) { tl.classList.remove('pop'); void tl.offsetWidth; tl.classList.add('pop'); }
    });
  }

  // all four cards as wide as the longest name, so they match
  function evenPlates() {
    plates.forEach(p => { p.style.minWidth = ''; p.style.left = '0px'; });   // measured at the left edge, where nothing squeezes them
    const w = Math.max(...plates.map(p => p.offsetWidth));
    if (w > 0) plates.forEach(p => { p.style.minWidth = w + 'px'; });   // a minimum, so a name can never be cut short
  }
  function update(v) {
    const same = v === last && ready && built;
    last = v;
    if (failed) return;
    updatePlates(v);
    const pk = plates.map(p => p.textContent).join('|');
    if (pk !== plateKey) { plateKey = pk; evenPlates(); fitKey = ''; }   // names changed: re-measure the cards, then let fit() place them again
    if (!ready || same) return;   // a re-render of the same view (picking a tile, a setting) leaves the table and its animations alone
    try { rebuild(v); built = true; render(); } catch (e) { fail('Table error: ' + (e && e.message || e)); }
  }
  let built = false;

  // ---------- motion: tiles glide to where they land ----------
  const tweens = []; let animRaf = 0;
  // effects that outlive a rebuild (wall rising, ripples, flashes): each runs fn(t) for t from 0 to 1
  const fxs = []; let fxRoot = null, fxFrames = null;
  function fxFrame(r) {
    if (!fxRoot) { fxRoot = new THREE.Group(); scene.add(fxRoot); fxFrames = [0, 1, 2, 3].map(q => { const g = new THREE.Group(); g.rotation.z = q * Math.PI / 2; fxRoot.add(g); return g; }); }
    return fxFrames[r];
  }
  function fx(dur, fn, { delay = 0, done } = {}) { fxs.push({ t0: performance.now() + delay, dur, fn, done }); if (!animRaf) animRaf = requestAnimationFrame(step); }
  // a point in frame a, as seen from frame b (each frame is the table turned a quarter for each seat)
  function across(x, y, a, b2) { const t = (a - b2) * Math.PI / 2, c = Math.cos(t), s = Math.sin(t); return [x * c - y * s, x * s + y * c]; }
  // where a point of a frame lands on screen, for effects drawn over the table
  function toScreen(r, x, y, z) {
    const v = V3(...across(x, y, r, 0), z); v.project(camera);
    const rc = cv.getBoundingClientRect();
    return { x: rc.left + (v.x + 1) / 2 * rc.width, y: rc.top + (1 - v.y) / 2 * rc.height };
  }
  const emit = (type, d) => { try { api.onFx && api.onFx(type, d); } catch (e) { } };
  const seen = { hid: null, last: null, melds: [0, 0, 0, 0], flowers: [0, 0, 0, 0], waiting: false };
  // move a mesh from `from` to where it was placed; arc lifts it on the way; pop grows it from small
  function tween(mesh, from, dur, { delay = 0, arc = 0, pop = 0, bounce = false } = {}) {
    const to = mesh.position.clone(), s1 = mesh.scale.clone();
    mesh.position.copy(from); if (pop) mesh.scale.copy(s1).multiplyScalar(pop);
    if (delay > 0) mesh.visible = false;   // a delayed tile stays hidden until its own animation starts, so it never sits waiting in mid-air
    tweens.push({ mesh, from: from.clone(), to, s1, pop, arc, dur, bounce, t0: performance.now() + delay });
    if (!animRaf) animRaf = requestAnimationFrame(step);
  }
  function step(now) {
    let live = false;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i]; let t = (now - w.t0) / w.dur;
      if (t < 0) { live = true; continue; }
      if (!w.mesh.visible) w.mesh.visible = true;
      if (t >= 1) t = 1; else live = true;
      const e = w.bounce ? 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) : 1 - Math.pow(1 - t, 3);   // bounce: overshoots a touch, then settles
      w.mesh.position.lerpVectors(w.from, w.to, e); w.mesh.position.z += w.arc * Math.sin(Math.PI * t);
      if (w.pop) w.mesh.scale.copy(w.s1).multiplyScalar(w.pop + (1 - w.pop) * e);
      if (t >= 1) tweens.splice(i, 1);
    }
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i]; let t = (now - f.t0) / f.dur;
      if (t < 0) { live = true; continue; }
      if (t >= 1) t = 1; else live = true;
      f.fn(t);
      if (t >= 1) { fxs.splice(i, 1); if (f.done) f.done(); }
    }
    if (!failed && ready) renderer.render(scene, camera);
    animRaf = live ? requestAnimationFrame(step) : 0;
  }
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  function render() {
    if (failed || !ready || raf || animRaf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderer.render(scene, camera); });
  }

  const api = { onFx: null, dealInfo: () => ({ hid: dealHid, start: dealStart }), toScreen: (r, x, y, z) => toScreen(r, x, y, z), init, update, setTilt(d) { tiltWide = d; if (fit()) { layoutPlates(); render(); } }, setTheme, refreshFaces, setHighlight, fit: () => { if (fit() === true) { layoutPlates(); render(); } }, get failed() { return failed; } };
  return api;
})();
