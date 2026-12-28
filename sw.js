// Change APP ici ET VERSION dans app.js à chaque mise à jour des fichiers.
const APP='touche-27',TILES='tiles',MAX=4000;
const SHELL=['./','index.html','app.css','app.js','leaflet.js','qrcode.js','leaflet.css','manifest.webmanifest','icon-180.png','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('touche-')&&n!==APP).map(n=>caches.delete(n)))).then(()=>caches.open(TILES)).then(async c=>{for(const r of await c.keys())if(new URL(r.url).hostname==='tile.openstreetmap.org')await c.delete(r)}).then(()=>self.clients.claim())));
let n=0;
async function tile(r){
  const c=await caches.open(TILES),hit=await c.match(r.url);if(hit)return hit;
  const res=await fetch(r);
  if(res.ok){c.put(r.url,res.clone()).catch(()=>{});if(++n%100===0){const k=await c.keys();for(const x of k.slice(0,Math.max(0,k.length-MAX)))c.delete(x)}}
  return res;
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  // OpenStreetMap interdit le hors ligne sur ses serveurs : seuls les fonds IGN sont gardés
  if(u.hostname==='data.geopf.fr'&&u.pathname.startsWith('/wmts'))e.respondWith(tile(e.request));
  // profondeurs des lacs : gardées une fois vues (changer lacs-1 si les fichiers changent)
  else if(u.origin===location.origin&&u.pathname.includes('/lacs/'))e.respondWith(caches.open('lacs-1').then(async c=>{const hit=await c.match(u.href);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(u.href,r.clone()).catch(()=>{});return r}));
  else if(u.origin===location.origin)e.respondWith(caches.open(APP).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});
