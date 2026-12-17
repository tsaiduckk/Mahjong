const C='hkmj-v93';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.webmanifest','scoring.js','engine.js','glyphs.js','tiles.js','tiles_bold.js','board.js','hints.js','three.min.js','sounds/click.mp3','sounds/claim.mp3','sounds/kongchip.mp3','sounds/chow.mp3','sounds/pung.mp3','sounds/kong.mp3','sounds/flower.mp3','sounds/turn.mp3','sounds/reveal.mp3'])));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/music/'))return;   // music streams straight from the site
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok&&r.status===200){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request)));
});
