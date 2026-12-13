/* The 3D table (three.js). Units are "table units": a tile is 1 wide, 1.364 tall, 0.74 thick.
   x runs to your right, y away from you, z up. You always sit at the bottom edge.
   Seats are counted anticlockwise from you: 0 you, 1 right, 2 across, 3 left. */
const Board = (() => {
  const A = 1, B = 1.364, C = 0.74;      // tile width, height, thickness
  const H = 9 + B / 2;                    // outer half-size of the wall ring (walls lie in a pinwheel)
  const TH = 14;                          // half-size of the table top
  const TILT = 42;                        // camera angle from straight down; larger = lower camera
  const PILE_SCALE = 1.25;                // discards are drawn a little bigger so they can be read
  const WIND_CH = '東南西北';

  let renderer, scene, camera, wrap, cv, dyn, plaqueTex, plaqueCv, plateBox;
  let ready = false, last = null, raf = 0, W = 0, HT = 0, failed = false;
  const M = {}, FACE = [], plates = [];
  let geo;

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

  function stripe(vertical) {              // side of a tile: ivory front part, green back part
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = '#ece1c1'; x.fillRect(0, 0, 32, 32);
    x.fillStyle = '#25785a';
    if (vertical) x.fillRect(0, 0, 32, 13); else x.fillRect(0, 0, 13, 32);
    return canvasTex(c, false);
  }

  function backTex() {
    const c = document.createElement('canvas'); c.width = 132; c.height = 180;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 132, 180); g.addColorStop(0, '#34906b'); g.addColorStop(1, '#1d6648');
    rr(x, 0, 0, 132, 180, 10); x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(8,40,26,.55)'; x.lineWidth = 4; rr(x, 8, 8, 116, 164, 6); x.stroke();
    x.strokeStyle = 'rgba(190,230,205,.18)'; x.lineWidth = 2;
    for (let y = 30; y < 160; y += 14) { x.beginPath(); x.moveTo(16, y); x.lineTo(116, y); x.stroke(); }
    return canvasTex(c);
  }

  function feltTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = '#20604a'; x.fillRect(0, 0, 256, 256);
    const r = rng(7);
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${(r() * .06).toFixed(3)})`; x.fillRect(r() * 256, r() * 256, 1.6, 1.6); }
    const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
  }

  function loadFace(k) {                   // a tile face: body + the SVG art, as a texture
    return new Promise(res => {
      const W2 = 132, H2 = 180, c = document.createElement('canvas'); c.width = W2; c.height = H2;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, W2, H2); g.addColorStop(0, '#fcf7e8'); g.addColorStop(.52, '#f2e9cd'); g.addColorStop(1, '#e4d8b4');
      rr(x, 0, 0, W2, H2, 10); x.fillStyle = g; x.fill();
      x.strokeStyle = 'rgba(120,92,38,.35)'; x.lineWidth = 3; rr(x, 2, 2, W2 - 4, H2 - 4, 9); x.stroke();
      const img = new Image();
      img.onload = () => { x.drawImage(img, 0, 0, W2, H2); res(c); };
      img.onerror = () => res(c);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Tiles.standalone(k, W2, H2));
    });
  }

  async function buildAssets() {
    M.sideX = new THREE.MeshLambertMaterial({ map: stripe(false) });
    M.sideY = new THREE.MeshLambertMaterial({ map: stripe(true) });
    M.back = new THREE.MeshLambertMaterial({ map: backTex() });
    M.ivory = new THREE.MeshLambertMaterial({ color: 0xece1c1 });
    M.felt = new THREE.MeshLambertMaterial({ map: feltTex() });
    M.rim = new THREE.MeshLambertMaterial({ color: 0x24160e });
    M.gold = new THREE.MeshBasicMaterial({ color: 0xf0c75e, transparent: true, opacity: .95 });
    const faces = await Promise.all(Array.from({ length: 42 }, (_, k) => loadFace(k)));
    faces.forEach((c, k) => { FACE[k] = new THREE.MeshLambertMaterial({ map: canvasTex(c) }); });
  }

  // One shared tile shape. Groups: x sides, y sides, face (+z), back (-z).
  function makeGeo() {
    const g = new THREE.BoxGeometry(A, B, C);
    g.clearGroups(); g.addGroup(0, 12, 0); g.addGroup(12, 12, 3); g.addGroup(24, 6, 1); g.addGroup(30, 6, 2);
    return g;
  }
  const tileMesh = faceMat => new THREE.Mesh(geo, [M.sideX, faceMat, M.back, M.sideY]);

  // ---------- the scene ----------
  function init(wrapEl, canvasEl) {
    wrap = wrapEl; cv = canvasEl; plateBox = wrap.querySelector('#plates');
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    } catch (e) { failed = true; wrap.classList.add('nogl'); return; }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 1, 400);
    scene.add(new THREE.AmbientLight(0xffffff, 0.68));
    const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-6, -10, 16); scene.add(sun);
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

    buildAssets().then(() => {
      // table top and rim
      const top = new THREE.Mesh(new THREE.PlaneGeometry(TH * 2, TH * 2), M.felt); scene.add(top);
      for (const [w, h, x, y] of [[2 * TH + 2, 1, 0, TH + .5], [2 * TH + 2, 1, 0, -TH - .5], [1, 2 * TH, TH + .5, 0], [1, 2 * TH, -TH - .5, 0]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .9), M.rim); m.position.set(x, y, .45); scene.add(m);
      }
      const pm = [M.ivory, M.ivory, M.ivory, M.ivory, new THREE.MeshLambertMaterial({ map: plaqueTex }), M.ivory];
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.6, .24), pm); plaque.position.z = .12; scene.add(plaque);
      ready = true;
      if (fit()) layoutPlates();
      if (last) update(last);
    });
  }

  // Frame the whole table in the available space, whatever shape it is.
  function fit() {
    if (failed || !wrap) return false;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return false;
    W = w; HT = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tilt = TILT * Math.PI / 180, dir = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt));
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * (TH + 1.2), b * (TH + 1.2), 0));
    const target = new THREE.Vector3(), q = new THREE.Vector3();
    let dist = 70;
    camera.up.set(0, 0, 1);
    for (let i = 0; i < 16; i++) {
      camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { q.copy(p).project(camera); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.985;
      const half = dist * Math.tan(camera.fov * Math.PI / 360);
      const rx = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), ry = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      target.addScaledVector(rx, (x0 + x1) / 2 * half * camera.aspect).addScaledVector(ry, (y0 + y1) / 2 * half);
    }
    camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    return true;
  }

  // Name plates sit in a corner of each player's side, as normal upright text.
  function layoutPlates() {
    if (failed) return;
    const Z = new THREE.Vector3(0, 0, 1);
    plates.forEach((p, r) => {
      const v = new THREE.Vector3(-10.6, -(TH - 1.5), 0).applyAxisAngle(Z, r * Math.PI / 2).project(camera);
      p.style.left = ((v.x * .5 + .5) * W).toFixed(1) + 'px';
      p.style.top = ((-v.y * .5 + .5) * HT).toFixed(1) + 'px';
    });
  }

  // ---------- the centre plaque ----------
  function drawPlaque(v) {
    const S = 512, x = plaqueCv.getContext('2d');
    x.clearRect(0, 0, S, S);
    const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#fcf7e8'); g.addColorStop(1, '#e4d8b4');
    rr(x, 6, 6, S - 12, S - 12, 38); x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(60,45,20,.45)'; x.lineWidth = 5; rr(x, 14, 14, S - 28, S - 28, 32); x.stroke();
    glyph(x, WIND_CH[v.wind], S / 2, 175, 150, '#be2f26');
    x.fillStyle = '#4a3f28'; x.font = '600 34px system-ui, -apple-system, sans-serif'; x.textAlign = 'center';
    x.fillText('tiles left', S / 2, 290);
    x.fillStyle = '#1c1b19'; x.font = '700 112px system-ui, -apple-system, sans-serif';
    x.fillText(String(v.live), S / 2, 395);
    // each seat's wind, turned to face that seat; the one to play is marked
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4, wd = (s - v.dealer + 4) % 4;
      x.save(); x.translate(S / 2, S / 2); x.rotate(-r * Math.PI / 2); x.translate(-S / 2, -S / 2);
      if (v.turn === s && !v.over) { rr(x, S / 2 - 46, 428, 92, 62, 14); x.fillStyle = '#f0c75e'; x.fill(); }
      glyph(x, WIND_CH[wd], S / 2, 459, 54, s === v.dealer ? '#be2f26' : '#1c1b19');
      x.restore();
    }
    plaqueTex.needsUpdate = true;
  }

  // ---------- the scattered discard pile ----------
  function slotsFor(hid) {
    const r = rng(hashStr(hid)), cells = [], n = 10, step = 1.65, lim = (n - 1) * step / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = -lim + i * step, y = -lim + j * step;
      if (Math.abs(x) < 3.5 && Math.abs(y) < 3.5) continue;      // keep the plaque clear
      cells.push([x, y]);
    }
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    return cells.map(([x, y]) => ({ x: x + (r() - .5) * .5, y: y + (r() - .5) * .5, yaw: (r() - .5) * .9 }));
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
      const m = tileMesh(M.ivory); m.rotation.x = Math.PI;
      m.position.set(-H + A * (j + .5), -H + B / 2, upper ? C * 1.5 : C * .5);
      frames[rel].add(m);
    }

    // other players' hands: tiles standing, backs toward the centre; a gap before a fresh draw
    for (let r = 1; r < 4; r++) {
      const s = (v.me + r) % 4, n = v.counts[s], drew = n % 3 === 2 && v.turn === s && !v.over;
      for (let i = 0; i < n; i++) {
        const m = tileMesh(M.ivory); m.rotation.x = Math.PI / 2;
        m.position.set(-7 + A * (i + .5) + (drew && i === n - 1 ? .5 : 0), -(TH - 1.3), B / 2);
        frames[r].add(m);
      }
    }

    // flowers and seasons set aside, face up, in front of each player's wall
    for (let r = 0; r < 4; r++) {
      const s = (v.me + r) % 4;
      v.flowers[s].forEach((t, i) => {
        const m = tileMesh(FACE[t.k]); m.scale.setScalar(.85);
        m.position.set(-7 + 1.1 * i + .5, -(H + 1.05), C * .85 / 2); frames[r].add(m);
      });
    }

    // the shared pile, scattered like a real table; the newest discard gets a gold edge
    const slots = slotsFor(v.hid);
    v.pile.forEach((t, i) => {
      const sl = slots[i % slots.length];
      const m = tileMesh(FACE[t.k]); m.scale.setScalar(PILE_SCALE); m.rotation.z = sl.yaw;
      m.position.set(sl.x, sl.y, C * PILE_SCALE / 2 + i * .0025); dyn.add(m);
      if (v.last && v.last.id === t.id) {
        const h = new THREE.Mesh(new THREE.PlaneGeometry(A * PILE_SCALE + .42, B * PILE_SCALE + .42), M.gold);
        h.rotation.z = sl.yaw; h.position.set(sl.x, sl.y, .015); dyn.add(h);
      }
    });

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
    rebuild(v); render();
  }

  function render() {
    if (failed || !ready || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderer.render(scene, camera); });
  }

  return { init, update, fit: () => { if (fit()) { layoutPlates(); render(); } }, get failed() { return failed; } };
})();
