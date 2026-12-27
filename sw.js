// Change APP ici ET VERSION dans app.js à chaque mise à jour des fichiers.
const APP='touche-15',TILES='tiles',MAX=4000;
const SHELL=['./','index.html','app.css','app.js','leaflet.js','qrcode.js','leaflet.css','manifest.webmanifest','icon-180.png','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('touche-')&&n!==APP).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
let n=0;
async function tile(r){
  const c=await caches.open(TILES),hit=await c.match(r.url);if(hit)return hit;
  const res=await fetch(r);
  if(res.ok){c.put(r.url,res.clone()).catch(()=>{});if(++n%100===0){const k=await c.keys();for(const x of k.slice(0,Math.max(0,k.length-MAX)))c.delete(x)}}
  return res;
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if((u.hostname==='data.geopf.fr'&&u.pathname.startsWith('/wmts'))||u.hostname==='tile.openstreetmap.org')e.respondWith(tile(e.request));
  else if(u.origin===location.origin)e.respondWith(caches.open(APP).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});
