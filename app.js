'use strict';
const VERSION=27;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ic=(p,x='')=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${x}>${p}</svg>`;
const I={map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',route:'<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.500 19H15a3.500 3.500 0 000-7H9a3.500 3.500 0 010-7h6.500"/>',log:'<path d="M5 3h12a2 2 0 012 2v16H7a2 2 0 01-2-2zM9 8h6M9 12h6"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>',plus:'<path d="M12 5v14M5 12h14"/>',layer:'<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',loc:'<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',cam:'<path d="M4 7h4l2-3h4l2 3h4v12H4z"/><circle cx="12" cy="13" r="3.500"/>'};
const TYPES={spot:['Bon coin','#2e7d32'],prise:['Prise','#c25e00'],acces:['Accès, parking','#1f6fb8'],danger:['Danger','#c4161c']};
// dessins 24×24 : f = couleur du dessin, h = couleur des détails évidés
const GLYPH={spot:(f)=>`<path fill="${f}" d="M12 1.500l6 7.500h-2.800l4.300 6.500h-6V22h-3v-6.500h-6L8.800 9H6z"/>`,
prise:(f,h)=>`<path fill="${f}" d="M1.500 12C5 6 11.500 5.500 16 10l6-4.500v13L16 14c-4.500 4.500-11 4-14.500-2z"/><circle cx="6.800" cy="11" r="1.300" fill="${h}"/>`,
acces:(f,h)=>`<path fill="${f}" d="M5 6.500A2.500 2.500 0 017.400 5h9.200A2.500 2.500 0 0119 6.500l1.700 4.200A2.500 2.500 0 0122 13v6.500h-3.500V17.500h-13v2H2V13a2.500 2.500 0 011.300-2.300z"/><path fill="${h}" d="M7.300 7h9.400l1.300 3.300H6z"/><circle cx="6" cy="14" r="1.300" fill="${h}"/><circle cx="18" cy="14" r="1.300" fill="${h}"/>`,
danger:(f,h)=>`<path fill="${f}" stroke="${f}" stroke-width="2" stroke-linejoin="round" d="M12 3.500L21.500 20h-19z"/><path stroke="${h}" stroke-width="2.400" stroke-linecap="round" d="M12 9.500v4.500"/><circle cx="12" cy="17.300" r="1.400" fill="${h}"/>`};
const glyph=(t,f,h)=>(GLYPH[t]||GLYPH.spot)(f,h);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const fmtD=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(m<10000?2:1).replace('.',',')+' km';
const fmtT=ms=>{const m=Math.floor(ms/60000);return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
const fmtDate=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const hm=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const CARD=['N','NE','E','SE','S','SO','O','NO'],card=d=>CARD[Math.round(d/45)%8];
let tt;const toast=(m,ms=2600)=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,ms)};
const fail=e=>{console.error(e);toast(e?.name==='QuotaExceededError'?'Stockage plein : rien n’a été enregistré':'Erreur : '+(e?.message||e),5000)};
addEventListener('unhandledrejection',e=>fail(e.reason));

/* ---------- stockage ---------- */
const dbp=new Promise((ok,ko)=>{const r=indexedDB.open('touche',1);r.onupgradeneeded=()=>{for(const s of['spots','routes','runs','media'])r.result.createObjectStore(s,{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const tx=async(stores,fn)=>{const d=await dbp;return new Promise((ok,ko)=>{const t=d.transaction(stores,'readwrite');const r=fn(t);t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>ko(t.error)})};
const put=(s,o)=>tx([s],t=>t.objectStore(s).put(o)),del=(s,id)=>tx([s],t=>t.objectStore(s).delete(id)),all=s=>tx([s],t=>t.objectStore(s).getAll()),get=(s,id)=>tx([s],t=>t.objectStore(s).get(id));
let spots=[],routes=[],runs=[];
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{return null}};

/* ---------- carte ---------- */
const ign=(l,f)=>`https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${l}&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/${f}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
const LAY=[['Plan IGN',ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2','png'),'© IGN Géoplateforme'],['Vue aérienne',ign('ORTHOIMAGERY.ORTHOPHOTOS','jpeg'),'© IGN Géoplateforme'],['OpenStreetMap','https://tile.openstreetmap.org/{z}/{x}/{y}.png','© contributeurs OpenStreetMap'],['Profondeurs',null,'© IGN | Mer : EMODnet (CC BY 4.0) | Lacs : OFB (Licence Ouverte 2.0), modifié']];
const SEA=3,card_=()=>LAY[li===SEA?0:li]; // la carte de partage garde le plan IGN
const view=ls('view')||{c:[48.85,2.35],z:11};
const map=L.map('map',{zoomControl:false,attributionControl:false}).setView(view.c,view.z);
L.control.attribution({position:'bottomleft',prefix:false}).addTo(map);L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
let li=ls('layer')??0,base,sea;
const setLayer=()=>{base?.remove();sea?.remove();sea=null;const[,,a]=LAY[li],u=card_()[1];base=L.tileLayer(u,{attribution:a,maxNativeZoom:li===2?19:18,maxZoom:20,crossOrigin:'anonymous',keepBuffer:4}).addTo(map);if(li===SEA)sea=L.tileLayer.wms('https://ows.emodnet-bathymetry.eu/wms',{layers:'emodnet:mean_multicolour,emodnet:contours',format:'image/png',transparent:true,version:'1.1.1',opacity:.75,maxZoom:20}).addTo(map);setTimeout(()=>drawLakes(),0);ls('layer',li)};setLayer();
map.on('moveend',()=>{const c=map.getCenter();ls('view',{c:[c.lat,c.lng],z:map.getZoom()})});
const gSpots=L.layerGroup().addTo(map),gRoute=L.layerGroup().addTo(map),gRun=L.layerGroup().addTo(map);
const pin=t=>{const c=(TYPES[t]||TYPES.spot)[1];return L.divIcon({className:'pin',iconSize:[40,50],iconAnchor:[20,48],html:`<svg width="40" height="50" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 48C15 39 3 32 3 19.500a17 17 0 0134 0C37 32 25 39 20 48z" fill="${c}" stroke="#fff" stroke-width="2.500"/><g transform="translate(8.500 7.500) scale(.96)">${glyph(t,'#fff',c)}</g></svg>`})};
const num=(n,c='')=>L.divIcon({className:'num '+c,iconSize:[30,30],html:`<b>${n}</b>`});
function drawSpots(){gSpots.clearLayers();for(const s of spots)L.marker([s.lat,s.lng],{icon:pin(s.type),title:s.name||TYPES[s.type]?.[0]}).on('click',()=>{if(mode==='edit'){snap();ed.pts.push([s.lat,s.lng]);drawEd()}else if(mode!=='pick')openSpot(s)}).addTo(gSpots)}
const len=p=>p.reduce((a,q,i)=>i?a+map.distance(p[i-1],q):0,0);
const RAD=[15,30,50,100];let rad=RAD.includes(ls('rad'))?ls('rad'):30;
// distance la plus courte entre un point et le trajet a→b, pour ne pas rater un point entre deux relevés GPS
function passDist(p,a,b){const k=Math.cos(p[0]*Math.PI/180)*111320,v=q=>[(q.lng-p[1])*k,(q.lat-p[0])*111320],[bx,by]=v(b);if(!a)return Math.hypot(bx,by);const[ax,ay]=v(a),dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0;return Math.hypot(ax+t*dx,ay+t*dy)}
function drawRoute(g,pts,next=-1){g.clearLayers();if(next>=0&&next<pts.length)L.circle(pts[next],{radius:rad,color:'#d9341f',weight:2,fillOpacity:.12,interactive:false}).addTo(g);if(pts.length>1){L.polyline(pts,{color:'#fff',weight:8,opacity:.9}).addTo(g);L.polyline(pts,{color:'#0f3d3a',weight:4}).addTo(g)}pts.forEach((p,i)=>L.marker(p,{icon:num(i+1,next<0?'':i<next?'done':i===next?'next':''),interactive:false}).addTo(g))}

/* ---------- GPS ---------- */
let pos=null,follow=true,first=true,compass=null,meM,meC,watch;
const gpsMsg=(t,b)=>{const g=$('#gps');g.textContent=t;g.className=b?'bad':''};
function startGPS(){
  if(!navigator.geolocation)return gpsMsg('GPS indisponible sur cet appareil',1);
  if(watch!=null)navigator.geolocation.clearWatch(watch);
  watch=navigator.geolocation.watchPosition(onPos,e=>{gpsMsg(e.code===1?'GPS refusé : autorise la position dans Réglages':'Signal GPS perdu, je réessaie…',1)},{enableHighAccuracy:true,maximumAge:2000,timeout:20000});
}
function onPos(p){
  const c=p.coords;pos={lat:c.latitude,lng:c.longitude,acc:c.accuracy,head:c.heading,speed:c.speed||0,t:p.timestamp};
  gpsMsg(`GPS à ${Math.round(c.accuracy)} m près`);
  if(!meM){meC=L.circle(pos,{radius:pos.acc,color:'#1f7fd6',weight:1,fillOpacity:.12,interactive:false}).addTo(map);meM=L.marker(pos,{icon:L.divIcon({className:'me',iconSize:[20,20],html:'<i></i>'}),interactive:false,zIndexOffset:900}).addTo(map)}
  meM.setLatLng(pos);meC.setLatLng(pos).setRadius(pos.acc);
  if(follow&&mode!=='edit'&&mode!=='pick'){if(first)map.setView(pos,16);else map.panTo(pos)}first=false;
  if(run)onRunPos();
  if(cur==='log'&&NEAR.includes(filt)&&relist&&(!listAt||map.distance(listAt,pos)>25))relist();
}
map.on('dragstart',()=>{follow=false;$('#bLoc').classList.remove('on')});
$('#bLoc').innerHTML=ic(I.loc);$('#bLoc').classList.add('on');$('#bLayer').innerHTML=ic(I.layer);
$('#bLoc').onclick=()=>{follow=true;$('#bLoc').classList.add('on');if(pos)map.setView(pos,Math.max(map.getZoom(),16));else startGPS()};
$('#bLayer').onclick=()=>{li=(li+1)%LAY.length;setLayer();toast(LAY[li][0]+(li===2?' (avec réseau seulement)':li===SEA?' : rouge = peu profond, bleu = profond. Touche l’eau pour mesurer':''),li===SEA?5000:2600)};
let compassOn=false;
async function askCompass(){if(compassOn)return;try{const D=window.DeviceOrientationEvent;if(D?.requestPermission&&await D.requestPermission()!=='granted')return;compassOn=true;addEventListener('deviceorientation',e=>{if(e.webkitCompassHeading!=null){compass=e.webkitCompassHeading;turn()}})}catch{}}

/* ---------- navigation ---------- */
const tabs={map:['Carte',I.map],routes:['Circuits',I.route],log:['Journal',I.log],meteo:['Météo',I.sun]};
document.querySelectorAll('nav [data-p]').forEach(b=>{const[t,i]=tabs[b.dataset.p];b.innerHTML=ic(i)+t;b.onclick=()=>show(b.dataset.p)});
$('#mark').innerHTML=`<span>${ic(I.plus)}</span>Marquer`;
let cur='map';
function show(p){cur=p;document.querySelectorAll('nav [data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===p));const g=$('#page');g.hidden=p==='map';g.className=p==='routes'?'fix':p==='meteo'?'mt':'';g.onclick=null;g.scrollTop=0;if(p==='routes')pRoutes();if(p==='log')pLog();if(p==='meteo')pMeteo()}
const refresh=()=>{drawSpots();if(cur==='log')pLog();if(cur==='routes')pRoutes()};
let mode='idle',sheetGuard=null,sheetEnd=null;
function panel(h){const p=$('#panel');p.hidden=!h;p.innerHTML=h||'';document.body.classList.toggle('panel',!!h)}
function sheet(h,guard,end,fit){closeSheet(true);const s=$('#sheet');s.className=fit||'';s.innerHTML=h;s.hidden=$('#shade').hidden=false;s.scrollTop=0;sheetGuard=guard;sheetEnd=end;const x=s.querySelector('.close');if(x)x.onclick=()=>closeSheet()}
function closeSheet(force){if(!force&&sheetGuard?.()&&!confirm('Fermer sans enregistrer ?'))return;const e=sheetEnd;sheetGuard=sheetEnd=null;$('#sheet').hidden=$('#shade').hidden=true;$('#sheet').innerHTML='';e?.()}
$('#shade').onclick=()=>closeSheet();
const head=(t,s='')=>`<header><div><h2>${t}</h2><div class="mute">${s}</div></div><button class="close" aria-label="Fermer">${ic(I.x)}</button></header>`;

/* ---------- marquer un endroit ---------- */
$('#mark').onclick=()=>{
  if(mode==='edit')return toast('Termine d’abord ton circuit');if(mode==='pick')return;
  sheet(head('Marquer un endroit',pos?`GPS à ${Math.round(pos.acc)} m près`:'Position GPS pas encore trouvée')+`<div class="row" style="margin-top:16px;flex-direction:column"><button class="go" id="here" style="min-height:58px" ${pos?'':'disabled'}>${pos?'Là où je suis':'En attente du GPS…'}</button><button id="pick" style="min-height:58px">Choisir sur la carte</button></div>`);
  $('#here').onclick=()=>form({lat:pos.lat,lng:pos.lng,here:true});$('#pick').onclick=()=>{closeSheet(true);pick()};
};
map.on('contextmenu',e=>{if(mode==='idle'||mode==='run')form({lat:e.latlng.lat,lng:e.latlng.lng})});
function pick(cb){
  const back=mode;mode='pick';show('map');follow=false;$('#bLoc').classList.remove('on');$('#cross').hidden=false;
  panel(`<p>Déplace la carte pour placer la cible sur l’endroit.</p><div class="row"><button id="pc">Annuler</button><button class="go" id="po">Valider</button></div>`);
  const end=()=>{mode=back;$('#cross').hidden=true;panel()};
  $('#pc').onclick=end;$('#po').onclick=()=>{const c=map.getCenter();end();form({lat:c.lat,lng:c.lng})};
}
async function shrink(file,max,q){
  const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(url)}}
const toBuf=(c,q)=>new Promise((ok,ko)=>c.toBlob(async b=>b?ok(await b.arrayBuffer()):ko(new Error('photo illisible')),'image/jpeg',q));
const blobUrl=m=>URL.createObjectURL(new Blob([m.buf],{type:m.type}));
const ESP={'Eau douce':['Ablette','Anguille','Aspe','Barbeau','Black-bass','Brème','Brochet','Carassin','Carpe','Chevesne','Gardon','Goujon','Hotu','Ide mélanote','Ombre commun','Omble chevalier','Perche','Perche soleil','Poisson-chat','Rotengle','Sandre','Saumon','Silure','Tanche','Truite arc-en-ciel','Truite de mer','Truite fario','Vandoise'],'Mer':['Bar','Barracuda','Bonite','Chinchard','Congre','Daurade royale','Denti','Dorade grise','Lieu jaune','Maigre','Maquereau','Merlan','Mulet','Orphie','Pagre','Raie','Rouget','Sar','Seiche','Sole','Thon rouge','Vieille']};
const fishOf=s=>s.type==='spot'&&Array.isArray(s.fish)?s.fish:[];
const espKnown=x=>Object.values(ESP).flat().includes(x);
const espOpts=v=>`<option value="">Choisir…</option>${Object.entries(ESP).map(([g,l])=>`<optgroup label="${g}">${l.map(x=>`<option${x===v?' selected':''}>${x}</option>`).join('')}</optgroup>`).join('')}<option value="*"${v&&!espKnown(v)?' selected':''}>Autre espèce…</option>`;
// roulette : une valeur par cran de 40 px, calée par le défilement natif
function wheel(el,count,step,unit,i,on){
  i=Math.max(0,Math.min(count-1,i));el.innerHTML=Array.from({length:count},(_,k)=>`<div>${k*step} ${unit}</div>`).join('');el.tabIndex=0;el.setAttribute('role','spinbutton');
  const aria=()=>{el.setAttribute('aria-valuenow',i*step);el.setAttribute('aria-valuetext',i*step+' '+unit)};aria();
  el.onscroll=()=>{if(!el.offsetHeight)return;const k=Math.max(0,Math.min(count-1,Math.round(el.scrollTop/40)));if(k!==i){i=k;aria();on()}};
  el.onclick=e=>{const k=[...el.children].indexOf(e.target);if(k>=0)el.scrollTo({top:k*40,behavior:'smooth'})};
  el.onkeydown=e=>{const d={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10}[e.key];if(d){e.preventDefault();el.scrollTop=(i+d)*40}};
  return{get v(){return i*step},show(){el.scrollTop=i*40}};
}
async function form(s){
  const isNew=!s.id,stamp=s.t||Date.now();s={type:'spot',media:[],...s};
  let media=(await Promise.all((s.media||[]).map(id=>get('media',id)))).filter(Boolean),dirty=false,rec=null,stream=null,timer,urls=[],closed=false,busy=0;
  sheet(head(isNew?'Nouvel endroit':'Modifier',`${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`)+`
  <div class="sc"><div class="chips" id="fT">${Object.entries(TYPES).map(([k,[n]])=>`<button data-t="${k}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${glyph(k,'currentColor','var(--hole)')}</svg>${k==='acces'?'Parking':n}</button>`).join('')}</div>
  <div class="duo" id="fD"><div><label for="fN">Nom</label><input id="fN" value="${esc(s.name)}" placeholder="Le vieux saule" autocomplete="off"></div>
  <div id="fEb"><label for="fE">Espèce</label><select id="fE">${espOpts(s.species)}</select><input id="fE2" value="${esc(s.species)}" placeholder="Nom de l’espèce" aria-label="Autre espèce" autocomplete="off" style="margin-top:6px"></div></div>
  <div id="fB"><label for="fA">Espèces présentes</label><select id="fA">${espOpts('').replace('Choisir…','Ajouter une espèce…')}</select><div class="row" id="fAx" style="margin-top:8px" hidden><input id="fA2" placeholder="Nom de l’espèce" aria-label="Autre espèce présente" autocomplete="off" style="flex:1 1 0;width:auto"><button id="fA3" style="flex:none">Ajouter</button></div><div class="tags" id="fTg"></div></div>
  <div id="fP"><div class="wheels"><div><label id="lS"></label><div class="wh" id="wS"></div></div><div><label id="lW"></label><div class="wrow"><div class="wh" id="wK"></div><div class="wh" id="wG"></div></div></div></div>
  <label for="fL">Leurre ou appât</label><input id="fL" value="${esc(s.lure)}" autocomplete="off"></div>
  <label for="fC">Commentaire</label><textarea id="fC" rows="2" placeholder="Profondeur, courant, obstacles…">${esc(s.note)}</textarea>
  <div class="media"><label class="file">${'<span style="display:flex;gap:8px">'+ic(I.cam)+'Photo</span>'}<input id="fF" type="file" accept="image/*" multiple aria-label="Ajouter une photo"></label><button id="fR"></button></div>
  <div id="fM"></div></div><footer><button class="go" id="fOk">Enregistrer</button></footer>`,()=>dirty||rec,()=>{closed=true;stopRec();urls.forEach(URL.revokeObjectURL)},'fit form');
  const type=()=>{document.querySelectorAll('#fT button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===s.type));$('#fP').hidden=$('#fEb').hidden=s.type!=='prise';$('#fD').classList.toggle('one',s.type!=='prise');$('#fB').hidden=s.type!=='spot';if(s.type==='prise')[wS,wK,wG].forEach(w=>w.show())};
  const num0=v=>parseFloat(String(v||'').replace(',','.'))||0,g0=Math.round(num0(s.weight)*100)*10;let size=s.size||'',weight=s.weight||'';
  const lab=()=>{$('#lS').textContent='Taille : '+(size?size+' cm':'non notée');$('#lW').textContent='Poids : '+(weight?weight+' kg':'non noté')};
  const wS=wheel($('#wS'),301,1,'cm',Math.round(num0(s.size)),()=>{size=wS.v?String(wS.v):'';dirty=true;lab()});
  const onW=()=>{const g=wK.v*1000+wG.v;weight=g?String(g/1000).replace('.',','):'';dirty=true;lab()};
  const wK=wheel($('#wK'),151,1,'kg',Math.floor(g0/1000),onW),wG=wheel($('#wG'),100,10,'g',g0%1000/10,onW);lab();type();
  const fish=[...(Array.isArray(s.fish)?s.fish:[])];
  const tags=()=>$('#fTg').innerHTML=fish.map((x,i)=>`<button data-i="${i}" aria-label="Retirer ${esc(x)}">${esc(x)}${ic(I.x)}</button>`).join('');tags();
  const addFish=x=>{x=x.trim();if(!x)return;if(fish.some(y=>y.toLowerCase()===x.toLowerCase()))return toast(x+' : déjà dans la liste');fish.push(x);dirty=true;tags()};
  const addOther=()=>{addFish($('#fA2').value);$('#fA2').value='';$('#fAx').hidden=true};
  $('#fA').onchange=e=>{const x=e.target.value;e.target.value='';$('#fAx').hidden=x!=='*';if(x==='*')$('#fA2').focus();else addFish(x)};
  $('#fA3').onclick=addOther;$('#fA2').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addOther()}};
  $('#fTg').onclick=e=>{const b=e.target.closest('[data-i]');if(b){fish.splice(+b.dataset.i,1);dirty=true;tags()}};
  const esp=()=>$('#fE2').hidden=$('#fE').value!=='*';esp();$('#fE').onchange=()=>{esp();if($('#fE').value==='*'){if(espKnown($('#fE2').value))$('#fE2').value='';$('#fE2').focus()}};
  $('#fT').onclick=e=>{const b=e.target.closest('button');if(b){s.type=b.dataset.t;type()}};
  $('#sheet').oninput=()=>dirty=true;
  const drawM=()=>{if(closed)return;urls.forEach(URL.revokeObjectURL);urls=media.map(blobUrl);
    $('#fM').innerHTML=`<div class="pics">${media.map((m,i)=>m.type.startsWith('image')?`<div><img src="${urls[i]}" alt="Photo"><button data-d="${i}" aria-label="Retirer la photo">${ic(I.x)}</button></div>`:'').join('')}</div>`+media.map((m,i)=>m.type.startsWith('image')?'':`<div class="row" style="align-items:center"><audio controls src="${urls[i]}" style="flex:3;width:auto"></audio><button data-d="${i}" class="warn" style="flex:none">Retirer</button></div>`).join('')};
  drawM();$('#fM').onclick=e=>{const b=e.target.closest('[data-d]');if(b){media.splice(+b.dataset.d,1);dirty=true;drawM()}};
  $('#fF').onchange=async e=>{const files=[...e.target.files];e.target.value='';busy++;try{for(const f of files){const c=await shrink(f,1600);media.push({id:uid(),type:'image/jpeg',buf:await toBuf(c,.82),thumb:(await shrink(f,160)).toDataURL('image/jpeg',.7)});dirty=true}drawM()}catch(x){fail(x)}finally{busy--}};
  const recBtn=()=>{const b=$('#fR');if(b){b.className=rec?'rec':'';b.innerHTML=ic(I.mic)+(rec?'<span>Stop 0:00</span>':'Note vocale')}};recBtn();
  function stopRec(){clearInterval(timer);if(rec?.state==='recording')rec.stop();else stream?.getTracks().forEach(t=>t.stop())}
  let recDone=null;
  $('#fR').onclick=async()=>{
    if(rec)return stopRec();if(busy)return;busy++;
    try{
      if(!window.MediaRecorder||!navigator.mediaDevices)throw new Error('micro indisponible ici');
      stream=await navigator.mediaDevices.getUserMedia({audio:true});if(closed)return stream.getTracks().forEach(t=>t.stop());
      const mt=['audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t)),ch=[],r=rec=new MediaRecorder(stream,mt?{mimeType:mt}:{});
      r.ondataavailable=e=>e.data.size&&ch.push(e.data);
      recDone=new Promise(ok=>r.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const b=new Blob(ch,{type:r.mimeType||mt||'audio/mp4'});if(b.size)media.push({id:uid(),type:b.type,buf:await b.arrayBuffer()});rec=null;dirty=true;if(!closed){recBtn();drawM()}ok()});
      r.start();recBtn();const t0=Date.now();timer=setInterval(()=>{const x=Math.floor((Date.now()-t0)/1000),el=$('#fR span');if(el)el.textContent=`Stop ${Math.floor(x/60)}:${String(x%60).padStart(2,'0')}`},500);
    }catch(x){rec=null;toast(x.name==='NotAllowedError'?'Micro refusé : autorise-le dans Réglages':'Micro : '+x.message,4000)}finally{busy--}
  };
  $('#fOk').onclick=async()=>{
    if(busy)return toast('Encore une seconde, je prépare la photo');
    const ok=$('#fOk');ok.disabled=true;
    try{
      if(rec){stopRec();await recDone}
      const v=i=>$(i).value.trim(),old=s.media||[],o={id:s.id||uid(),t:stamp,lat:s.lat,lng:s.lng,type:s.type,name:v('#fN'),note:v('#fC'),media:media.map(m=>m.id),thumb:media.find(m=>m.thumb)?.thumb||'',voice:media.some(m=>m.type.startsWith('audio')),wx:s.wx||null,addr:s.addr||'',runId:s.runId||(isNew&&run?.id)||null};
      if(s.type==='spot'){if($('#fA2').value.trim())addOther();o.fish=fish}
      if(s.type==='prise')Object.assign(o,{species:v('#fE')==='*'?v('#fE2'):v('#fE'),size,weight,lure:v('#fL')});
      await tx(['spots','media'],t=>{const M=t.objectStore('media');media.forEach(m=>M.put(m));old.filter(id=>!o.media.includes(id)).forEach(id=>M.delete(id));t.objectStore('spots').put(o)});
      spots=spots.filter(x=>x.id!==o.id).concat(o);closeSheet(true);refresh();toast('Enregistré');
      if(isNew)weather(o.lat,o.lng).then(w=>{const live=spots.find(x=>x.id===o.id);if(live){live.wx=brief(w);return put('spots',live)}}).catch(()=>{});
    }catch(x){ok.disabled=false;fail(x)}
  };
}
// choix de l'app de navigation
function goTo(s){
  const p=(+s.lat).toFixed(6)+','+(+s.lng).toFixed(6),apps=[['Google Maps','https://www.google.com/maps/dir/?api=1&destination='+p],['Plans','https://maps.apple.com/?daddr='+p],['Waze','waze://?ll='+p+'&navigate=yes']]; // le lien web de Waze perd la destination sur iOS
  sheet(head('Y aller avec',esc(s.name||s.species||TYPES[s.type]?.[0]||''))+`<div class="nav3">${apps.map(([n,u])=>`<a class="btn" ${u.startsWith('https')?'target="_blank" rel="noopener" ':''}href="${esc(u)}">${n}</a>`).join('')}</div><button class="save" id="gB">Retour</button>`);
  $('#gB').onclick=()=>openSpot(s);$('.nav3').onclick=e=>{const a=e.target.closest('a');if(!a)return;if(a.target)return setTimeout(()=>closeSheet(true),300);
    const box=a.parentNode;document.addEventListener('visibilitychange',function f(){document.removeEventListener('visibilitychange',f);if(box.isConnected)closeSheet(true)})};
}
async function openSpot(s){
  const media=(await Promise.all((s.media||[]).map(id=>get('media',id)))).filter(Boolean),urls=media.map(blobUrl),T=TYPES[s.type]||TYPES.spot;
  const facts=[...fishOf(s),s.species,s.size&&s.size+' cm',s.weight&&s.weight+' kg',s.lure].filter(Boolean).join(' · ');
  sheet(head(esc(s.name||s.species||T[0]),`${T[0]}, ${fmtDate(s.t)}${pos?', à '+fmtD(map.distance(pos,s)):''}`)+
  `<div class="sc"><div class="gal">${media.map((m,i)=>m.type.startsWith('image')?`<button data-z="${i}" aria-label="Agrandir la photo"><img src="${urls[i]}" alt="Photo de l’endroit"></button>`:'').join('')}</div>${facts?`<h3 style="margin-top:10px">${esc(facts)}</h3>`:''}
  ${s.note?`<p style="white-space:pre-wrap;margin:8px 0 0">${esc(s.note)}</p>`:''}${media.map((m,i)=>m.type.startsWith('audio')?`<audio controls src="${urls[i]}"></audio>`:'').join('')}
  ${s.wx?`<p class="mute" style="margin:8px 0 0">Au moment du marquage : ${esc(s.wx.t)} °C, vent ${esc(s.wx.w)} km/h ${esc(s.wx.d)}, ${esc(s.wx.p)} hPa (${esc(s.wx.tr)})</p>`:''}</div>
  <footer class="g2"><button id="sG">Y aller</button><button class="go" id="sP">Carte de partage</button><button id="sV">Voir sur la carte</button><a class="btn" id="sS" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=${+s.lat},${+s.lng}">Street View</a><button id="sE">Modifier</button><button id="sD" class="warn">Supprimer</button></footer>`,null,()=>{$('#zoom')?.remove();urls.forEach(URL.revokeObjectURL)},'fit');
  $('#sheet .gal').onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;const z=document.createElement('button');z.id='zoom';z.setAttribute('aria-label','Fermer la photo');z.innerHTML=`<img src="${urls[b.dataset.z]}" alt="Photo en grand">`;z.onclick=()=>z.remove();document.body.append(z)};
  $('#sV').onclick=()=>{closeSheet();show('map');follow=false;$('#bLoc').classList.remove('on');map.setView(s,17)};
  $('#sE').onclick=()=>form(s);$('#sP').onclick=()=>shareCard(s);$('#sG').onclick=()=>goTo(s);
  $('#sD').onclick=async()=>{if(!confirm('Supprimer cet endroit, avec ses photos et ses notes vocales ?'))return;await tx(['spots','media'],t=>{(s.media||[]).forEach(id=>t.objectStore('media').delete(id));t.objectStore('spots').delete(s.id)});spots=spots.filter(x=>x.id!==s.id);closeSheet(true);refresh()};
}

/* ---------- carte de partage : toujours 1080×1800, SAFE = marge basse laissée vide pour les textes des réseaux ---------- */
const CW=1080,CH=1800,PHOTO_MIN=560,SAFE=110;
const timed=(u,ms=6000)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal}).finally(()=>clearTimeout(t))};
// adresse la plus proche (IGN), sinon la commune ; gardée avec l'endroit pour marcher ensuite hors ligne
async function address(s){
  if(s.addr)return s.addr;let a='';const la=(+s.lat).toFixed(6),lo=(+s.lng).toFixed(6);
  try{const f=(await(await timed(`https://data.geopf.fr/geocodage/reverse?lon=${lo}&lat=${la}&limit=1`)).json()).features?.[0];if(f?.properties?.label)a=(f.properties.distance>60?'Près de ':'')+f.properties.label}catch{}
  if(!a)try{const c=(await(await timed(`https://geo.api.gouv.fr/communes?lat=${la}&lon=${lo}&fields=nom,codeDepartement&format=json`)).json())[0];if(c)a=`${c.nom} (${c.codeDepartement})`}catch{}
  if(a){const live=spots.find(x=>x.id===s.id);if(live){live.addr=a;put('spots',live).catch(()=>{})}s.addr=a}return a;
}
const loadImg=(src,cors)=>new Promise((ok,ko)=>{const i=new Image();if(cors)i.crossOrigin='anonymous';const t=setTimeout(()=>ko(new Error('délai dépassé')),8000);i.onload=()=>{clearTimeout(t);ok(i)};i.onerror=()=>{clearTimeout(t);ko(new Error('image illisible'))};i.src=src});
async function mapCanvas(s,w,h){
  const z=16,k=1.6,n=2**z,wx=(+s.lng+180)/360*n,sn=Math.sin(s.lat*Math.PI/180),wy=(.5-Math.log((1+sn)/(1-sn))/(4*Math.PI))*n,T=256*k,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),cx=w/2,cy=h*.56;g.fillStyle='#d5e3de';g.fillRect(0,0,w,h);const jobs=[];
  for(let x=Math.floor(wx-cx/T);x<=Math.floor(wx+(w-cx)/T);x++)for(let y=Math.floor(wy-cy/T);y<=Math.floor(wy+(h-cy)/T);y++)
    jobs.push(loadImg(L.Util.template(card_()[1],{x,y,z}),1).then(i=>g.drawImage(i,Math.round(cx+(x-wx)*T),Math.round(cy+(y-wy)*T),Math.ceil(T)+1,Math.ceil(T)+1)));
  const ok=(await Promise.allSettled(jobs)).some(r=>r.status==='fulfilled');
  if(!ok){g.fillStyle='#50645f';g.font='600 30px -apple-system,system-ui,sans-serif';g.textAlign='center';g.fillText('Carte indisponible sans réseau',cx,h*.2)}
  g.drawImage(await icon(s.type,3),cx-60,cy-144,120,150);
  return c;
}
const icon=(t,k)=>loadImg('data:image/svg+xml,'+encodeURIComponent(pin(t).options.html.replace('<svg width="40" height="50"',`<svg xmlns="http://www.w3.org/2000/svg" width="${40*k}" height="${50*k}"`)));
const placeLink=s=>`https://www.google.com/maps/search/?api=1&query=${(+s.lat).toFixed(6)},${(+s.lng).toFixed(6)}`;
async function makeCard(s,withPos){
  const W=CW,P=56,IN=W-2*P,T=TYPES[s.type]||TYPES.spot,c=document.createElement('canvas');c.width=W;c.height=2600;const g=c.getContext('2d');
  const font=(x,w,z)=>x.font=`${w} ${z}px ui-rounded,-apple-system,system-ui,sans-serif`,F=(w,z)=>font(g,w,z);
  // photos, carte et adresse d'abord, la mise en page ensuite
  const ph=[];for(const id of s.media||[]){if(ph.length>3)break;const m=await get('media',id).catch(()=>null);if(!m?.type.startsWith('image'))continue;const u=blobUrl(m);try{ph.push(await loadImg(u))}catch{}finally{URL.revokeObjectURL(u)}}
  const[mc,ad]=withPos?await Promise.all([mapCanvas(s,IN,480),address(s)]):[],pinI=await icon(s.type,4);
  const wrap=(t,max,lines)=>{const out=[];for(const para of String(t).split('\n')){let l='';for(let w of para.split(/\s+/)){while(g.measureText(w).width>max){let n=w.length;while(n>1&&g.measureText(w.slice(0,n)).width>max)n--;if(l){out.push(l);l=''}out.push(w.slice(0,n));w=w.slice(n)}const x=l?l+' '+w:w;if(g.measureText(x).width>max){out.push(l);l=w}else l=x}out.push(l)}
    if(out.length>lines){let e=out[lines-1];while(e&&g.measureText(e+'…').width>max)e=e.slice(0,-1);out.length=lines;out[lines-1]=e.trimEnd()+'…'}return out};
  const box=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
  // dessine tous les textes à partir de y=0 et renvoie la hauteur prise
  const content=(mapH,noteL,titleL,tagL)=>{
    g.fillStyle='#0f3d3a';g.fillRect(0,0,W,c.height);let y=118;
    const text=(t,w,z,col,lines=1,gap=1.3,max=IN)=>{F(w,z);g.fillStyle=col;g.textAlign='left';for(const l of wrap(t,max,lines)){g.fillText(l,P,y);y+=z*gap}};
    const title=s.name||s.species||T[0];text(title,800,74,'#fff',titleL,1.1);
    y-=16;text([title===T[0]?'':T[0],fmtDate(s.t)].filter(Boolean).join(', '),500,34,'#cfe6e0');
    if(s.wx)text(`${s.wx.t} °C, vent ${s.wx.w} km/h ${s.wx.d}, ${s.wx.p} hPa`,500,34,'#cfe6e0');
    if(s.type==='prise'){const fig=[[s.size&&s.size+' cm','taille'],[s.weight&&s.weight+' kg','poids']].filter(f=>f[0]);
      if(s.name&&s.species){y+=32;text(s.species,700,50,'#fff',1,1.1)}
      if(fig.length){y+=54;fig.forEach(([v,l],i)=>{const x=P+i*IN/2;F(800,84);g.fillStyle='#fff';g.fillText(v,x,y);F(500,30);g.fillStyle='#cfe6e0';g.fillText(l,x,y+40)});y+=92}else y+=10;
      if(s.lure)text('Leurre ou appât : '+s.lure,600,36,'#fff',1)}
    const fish=fishOf(s);if(fish.length){y-=8;F(700,34);let x=P,row=1;for(let k=0;k<fish.length;k++){let f=fish[k];while(g.measureText(f).width>IN-200)f=f.slice(0,-2)+'…';let w=g.measureText(f).width+52;const left=fish.length-k,last=row===tagL&&left>1?130:0;
        if(x+w+last>W-P&&x>P){if(row===tagL){f='+'+left;w=g.measureText(f).width+52;k=fish.length}else{x=P;y+=76;row++}}
        g.fillStyle='#fff';box(x,y,w,64,32);g.fill();g.fillStyle='#0f3d3a';g.fillText(f,x+26,y+44);x+=w+12}y+=116}
    if(s.note&&noteL){y+=8;text(s.note,500,36,'#fff',noteL,1.28)}
    if(withPos){y-=8;g.save();box(P,y,IN,mapH,30);g.clip();g.drawImage(mc,0,(480-mapH)*.45,IN,mapH,P,y,IN,mapH);
      g.font='22px -apple-system,system-ui,sans-serif';const at=card_()[2],aw=g.measureText(at).width;g.fillStyle='#ffffffd9';g.fillRect(P,y+mapH-36,aw+34,36);g.fillStyle='#10211f';g.fillText(at,P+22,y+mapH-11);g.restore();y+=mapH+24;
      const q=qrcode(0,'M');q.addData(placeLink(s));q.make();const m=q.getModuleCount(),u=Math.floor(250/(m+8)),S=u*(m+8),qx=W-P-S,top=y;g.fillStyle='#fff';g.fillRect(qx,top,S,S);g.fillStyle='#000';for(let a=0;a<m;a++)for(let b=0;b<m;b++)if(q.isDark(a,b))g.fillRect(qx+(b+4)*u,top+(a+4)*u,u,u);
      y+=38;const mw=IN-S-32;if(ad)text(ad,700,36,'#fff',2,1.2,mw);text(`${(+s.lat).toFixed(5)}, ${(+s.lng).toFixed(5)}`,500,32,'#cfe6e0',1,1.3,mw);text('Scanne le code pour ouvrir l’endroit',500,28,'#cfe6e0',1,1.3,mw);
      F(700,26);g.fillStyle='#cfe6e0';g.fillText('Touche, carnet de pêche',P,top+S-8);y=top+S+SAFE}
    else{y+=14;F(700,26);g.fillStyle='#cfe6e0';g.fillText('Touche, carnet de pêche',P,y);y+=SAFE}
    return Math.ceil(y)};
  // on réduit la carte puis le commentaire jusqu'à laisser au moins PHOTO_MIN à la photo
  const room=CH-PHOTO_MIN;let h=0;for(const o of[[400,8,2,3],[360,6,2,3],[320,4,2,2],[300,3,2,2],[270,2,2,2],[250,2,1,1],[230,1,1,1]])if((h=content(...o))<=room)break;
  const k=Math.min(1,room/h),hh=Math.round(h*k),H=CH-hh,o=document.createElement('canvas');o.width=W;o.height=CH;const x=o.getContext('2d');x.fillStyle='#0f3d3a';x.fillRect(0,0,W,CH);
  x.drawImage(c,0,0,W,h,(W-W*k)/2,H,W*k,hh);
  // photo toujours plein cadre, recadrée au centre
  const cover=(i,X,Y,w,h)=>{const q=Math.max(w/i.width,h/i.height),sw=w/q,sh=h/q;x.drawImage(i,(i.width-sw)/2,(i.height-sh)/2,sw,sh,X,Y,w,h)};
  if(ph[0]){const r=ph.slice(1),sh=r.length?Math.round(Math.min(260,H*.28)):0,mh=H-sh-(sh?8:0),gw=(W-8*(r.length-1))/r.length;cover(ph[0],0,0,W,mh);r.forEach((i,n)=>cover(i,n*(gw+8),mh+8,gw,sh));x.drawImage(pinI,P,H-92,116,145)}
  else{x.fillStyle=T[1];x.fillRect(0,0,W,H);const z=Math.min(420,H*.6);x.drawImage(await loadImg('data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${z}" viewBox="0 0 24 24">${glyph(s.type,'#fff',T[1])}</svg>`)),(W-z)/2,(H-z)/2,z,z)}
  const b=await new Promise((ok,ko)=>o.toBlob(b=>b?ok(b):ko(new Error('image impossible à créer')),'image/jpeg',.9));c.width=c.height=o.width=o.height=0;
  return new File([b],((s.name||s.species||T[0]).replace(/[^\p{L}\d _-]/gu,'').trim()||'endroit')+'.jpg',{type:'image/jpeg'});
}
function shareCard(s){
  let url='',job=0,file=null,open=true;
  sheet(head('Carte de partage')+`<div class="srt" id="cP" style="grid-template-columns:1fr 1fr;margin-top:12px"><button data-w="1">Avec la position</button><button data-w="">Sans la position</button></div><p class="mute" id="cH" style="margin:8px 0"></p><div id="cI" aria-live="polite"></div><footer class="row"><button class="go" id="cS" disabled>Partager la carte</button><button id="cL">Copier le lien</button></footer>`,null,()=>{open=false;URL.revokeObjectURL(url)},'fit cardv');
  const draw=async w=>{const me=++job;file=null;$('#cS').disabled=true;document.querySelectorAll('#cP button').forEach(b=>b.setAttribute('aria-pressed',!!b.dataset.w===w));
    $('#cL').hidden=!w;$('#cH').textContent=w?'Plan, adresse, coordonnées et QR code visibles.':'Vérifie que la photo et les textes ne trahissent pas ton coin.';$('#cI').innerHTML='<p>Création de l’image…</p>';
    try{const f=await makeCard(s,w);if(!open||me!==job)return;file=f;URL.revokeObjectURL(url);url=URL.createObjectURL(f);$('#cI').innerHTML=`<img src="${url}" alt="Aperçu de l’image à partager">`;$('#cS').disabled=false}
    catch(e){if(open&&me===job){$('#cI').innerHTML='<p>Je n’ai pas pu créer l’image.</p>';fail(e)}}};
  $('#cP').onclick=e=>{const b=e.target.closest('button');if(b)draw(!!b.dataset.w)};$('#cL').onclick=()=>navigator.clipboard.writeText(placeLink(s)).then(()=>toast('Lien copié, colle-le dans un message'),()=>toast(placeLink(s),9000));$('#cS').onclick=()=>file&&sendFile(file).catch(fail);draw(true);
}

/* ---------- circuits ---------- */
let ed=null;
let rTab='r',rPg=0;
function pRoutes(){
  if(!runs.length)rTab='r';const g=$('#page'),done=rTab==='s',list=[...(done?runs:routes)].sort((a,b)=>b.t-a.t);
  g.innerHTML=`<h1>Circuits</h1><div class="row"><button class="go" id="rN">Créer un circuit</button><button id="rF">Sortie libre</button></div>
  ${routes.length&&!done?`<h3>Valider un point à moins de</h3><div class="srt" id="rR" style="grid-template-columns:repeat(4,1fr)">${RAD.map(r=>`<button data-r="${r}" aria-pressed="${r===rad}">${r} m</button>`).join('')}</div>`:''}
  ${runs.length?`<div class="srt" id="rT" style="grid-template-columns:1fr 1fr"><button data-t="r" aria-pressed="${!done}">Mes circuits</button><button data-t="s" aria-pressed="${done}">Sorties faites</button></div>`:''}
  <div id="rL"></div><div class="pager" id="rP"></div>`;
  const box=$('#rL'),n=Math.max(1,Math.floor((box.clientHeight+10)/140)),pages=Math.max(1,Math.ceil(list.length/n));rPg=Math.max(0,Math.min(rPg,pages-1));
  box.innerHTML=list.slice(rPg*n,rPg*n+n).map(r=>`<div class="card"><h3>${esc(r.name)}</h3><div class="mute">${done?`${fmtDate(r.t)}, ${fmtD(r.dist)} en ${fmtT(r.end-r.t)}, ${spots.filter(s=>s.runId===r.id).length} endroit(s)`:`${r.pts.length} points, ${fmtD(len(r.pts))}, environ ${fmtT(len(r.pts)/4000*36e5)} de marche`}</div><div class="row">${(done?[['see','Voir la trace'],['rr','Supprimer','warn']]:[['go','Lancer','go'],['ed','Modifier'],['more','Plus…']]).map(([a,t,c])=>`<button class="${c||''}" data-a="${a}" data-id="${esc(r.id)}">${t}</button>`).join('')}</div></div>`).join('')||`<div class="empty"><h3>Prépare ta sortie</h3><p>Pose tes points sur la carte, dans l’ordre où tu veux les faire. Au bord de l’eau, tu lances le circuit et l’app te guide.</p></div>`;
  $('#rP').innerHTML=pages>1?`<button data-g="-1" ${rPg?'':'disabled'}>‹ ${rPg?'Page '+rPg:'Début'}</button><button data-g="1" ${rPg<pages-1?'':'disabled'}>${rPg<pages-1?'Page '+(rPg+2):'Fin'} ›</button>`:'';
  $('#rP').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled){rPg+=+b.dataset.g;pRoutes()}};
  if($('#rT'))$('#rT').onclick=e=>{const b=e.target.closest('button');if(b){rTab=b.dataset.t;rPg=0;pRoutes()}};
  if($('#rR'))$('#rR').onclick=e=>{const b=e.target.closest('button');if(b){rad=+b.dataset.r;ls('rad',rad);if(run)drawRoute(gRoute,run.pts,run.next);pRoutes()}};
  $('#rN').onclick=()=>edit();$('#rF').onclick=()=>launch(null);box.onclick=e=>{const b=e.target.closest('[data-a]');if(b)routeAct(b.dataset.a,b.dataset.id)};
}
addEventListener('resize',()=>{if(cur==='routes'&&!$('#page').hidden)pRoutes()});
async function routeAct(a,id){
  const r=routes.find(x=>x.id===id),n=runs.find(x=>x.id===id);
  if(a==='go')launch(r);if(a==='ed')edit(r);
  if(a==='more'){sheet(head(esc(r.name),`${r.pts.length} points, ${fmtD(len(r.pts))}`)+`<div class="nav3"><button data-a="kom">Ouvrir dans Komoot</button><button data-a="gpx">Partager le GPX</button><button data-a="rm" class="warn">Supprimer le circuit</button></div>`);$('.nav3').onclick=e=>{const b=e.target.closest('[data-a]');if(b)routeAct(b.dataset.a,id)}}
  if(a==='kom'||a==='gpx'){(a==='kom'?openFile:sendFile)(new File([gpx(r)],(r.name.replace(/[^\p{L}\d _-]/gu,'').trim()||'circuit')+'.gpx',{type:'application/gpx+xml'}))?.catch(fail);closeSheet(true)}
  if(a==='rm'&&confirm(`Supprimer le circuit « ${r.name} » ?`)){await del('routes',id);routes=routes.filter(x=>x.id!==id);closeSheet(true);pRoutes()}
  if(a==='rr'&&confirm('Supprimer cette sortie ? Les endroits marqués restent.')){await del('runs',id);runs=runs.filter(x=>x.id!==id);pRoutes()}
  if(a==='see'){if(run)return toast('Termine d’abord la sortie en cours');if(n.track.length<2)return toast('Pas de trace enregistrée');show('map');follow=false;$('#bLoc').classList.remove('on');gRun.clearLayers();const l=L.polyline(n.track,{color:'#1f7fd6',weight:5}).addTo(gRun);map.fitBounds(l.getBounds(),{padding:[50,90]});panel(`<p>${esc(n.name)}, ${fmtD(n.dist)}</p><div class="row"><button id="xT">Masquer la trace</button></div>`);$('#xT').onclick=()=>{gRun.clearLayers();panel()}}
}
// trace avec un point tous les 25 m au plus : mieux acceptée et tracé conservé par les autres apps
const gpx=r=>{const o=[];r.pts.forEach((p,i)=>{if(i){const a=r.pts[i-1],n=Math.ceil(map.distance(a,p)/25);for(let k=1;k<n;k++)o.push([a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n])}o.push(p)});
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Touche" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(r.name)}</name><trkseg>${o.map(p=>`<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"></trkpt>`).join('')}</trkseg></trk></gpx>`};
function edit(r){
  if(run)return toast('Termine d’abord la sortie en cours');if(mode==='pick')return;
  ed={id:r?.id||uid(),name:r?.name||'',pts:(r?.pts||[]).map(p=>[...p]),hist:[]};mode='edit';follow=false;$('#bLoc').classList.remove('on');gRun.clearLayers();show('map');
  if(ed.pts.length)map.fitBounds(ed.pts,{padding:[60,120]});
  panel(`<p id="eI"></p><div class="row"><button id="eU">Annuler le point</button><button id="eL">Boucler</button></div><div class="row" style="margin-top:8px"><button id="eX">Quitter</button><button class="go" id="eS">Enregistrer</button></div>`);
  $('#eU').onclick=()=>{if(ed.hist.length){ed.pts=ed.hist.pop();drawEd()}};
  $('#eL').onclick=()=>{if(ed.pts.length<3)return toast('Il faut au moins 3 points');snap();ed.pts.push([...ed.pts[0]]);drawEd()};
  const end=()=>{ed=null;mode='idle';panel();gRoute.clearLayers();show('routes')};
  $('#eX').onclick=()=>{if(!ed.hist.length||confirm('Quitter sans enregistrer le circuit ?'))end()};
  $('#eS').onclick=()=>{if(ed.pts.length<2)return toast('Pose au moins 2 points');sheet(head('Nom du circuit',fmtD(len(ed.pts)))+`<label for="eN">Nom</label><input id="eN" value="${esc(ed.name)}" placeholder="Tour de l’étang"><button class="go save" id="eK">Enregistrer le circuit</button>`);
    $('#eK').onclick=async()=>{const o={id:ed.id,name:$('#eN').value.trim()||'Circuit sans nom',pts:ed.pts,t:Date.now()};await put('routes',o);routes=routes.filter(x=>x.id!==o.id).concat(o);closeSheet(true);end()}};
  drawEd();
}
const snap=()=>ed.hist.push(ed.pts.map(p=>[...p]));
function drawEd(){
  drawRoute(gRoute,[]);const p=ed.pts;if(p.length>1){L.polyline(p,{color:'#fff',weight:8,opacity:.9}).addTo(gRoute);L.polyline(p,{color:'#0f3d3a',weight:4}).addTo(gRoute)}
  p.forEach((q,i)=>L.marker(q,{icon:num(i+1),draggable:true,zIndexOffset:500}).on('dragend',e=>{snap();const l=e.target.getLatLng();ed.pts[i]=[l.lat,l.lng];drawEd()}).on('click',()=>{snap();ed.pts.splice(i,1);drawEd();toast('Point retiré')}).addTo(gRoute));
  $('#eI').textContent=p.length?`${p.length} point${p.length>1?'s':''}, ${fmtD(len(p))}. Glisse un point pour le bouger, touche-le pour le retirer.`:'Touche la carte pour poser tes points dans l’ordre.';
}
map.on('click',e=>{if(mode==='edit'){snap();ed.pts.push([e.latlng.lat,e.latlng.lng]);drawEd()}});

/* ---------- profondeur des lacs : grilles lacs/*.png (gris × pas = mètres, 0 = hors de l'eau) ---------- */
map.createPane('depth').style.zIndex=350;map.getPane('depth').style.pointerEvents='none';
let lakeIdx=null;const lakeOn=new Map(),lakeDots=L.layerGroup(),lakeWait=new Set();
const lakeB=k=>L.latLngBounds([k.b[0],k.b[1]],[k.b[2],k.b[3]]);
const RAMP=[[214,32,44],[240,110,40],[248,205,60],[120,200,110],[50,150,200],[28,60,140]];
async function loadLake(k){
  const i=await loadImg('lacs/'+k.f+'.png'),w=i.naturalWidth,h=i.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,v=new Uint8Array(w*h);for(let p=0;p<v.length;p++)v[p]=d[p*4];
  const top=k.m/k.s,iso=(k.m<=8?1:k.m<=25?2:k.m<=60?5:10)/k.s,lut=[];for(let q=0;q<256;q++){const t=Math.min(1,q/top)*(RAMP.length-1),a=Math.min(RAMP.length-2,t|0),f=t-a;lut.push(RAMP[a].map((x,n)=>x+(RAMP[a+1][n]-x)*f))}
  for(let p=0;p<v.length;p++){const q=v[p],o=p*4;if(!q){d[o+3]=0;continue}const r=(p+1)%w?v[p+1]:q,b=p+w<v.length?v[p+w]:q,n=(q/iso)|0,line=(r&&((r/iso)|0)!==n)||(b&&((b/iso)|0)!==n),m=line?.55:1,z=lut[q];d[o]=z[0]*m;d[o+1]=z[1]*m;d[o+2]=z[2]*m;d[o+3]=255}
  g.putImageData(im,0,0);const url=URL.createObjectURL(await new Promise((ok,ko)=>c.toBlob(b=>b?ok(b):ko(new Error('lac illisible')))));c.width=c.height=0;
  return{k,v,w,h,url,layer:L.imageOverlay(url,lakeB(k),{pane:'depth',opacity:.85})};
}
const dropLake=f=>{const o=lakeOn.get(f);if(o){o.layer.remove();URL.revokeObjectURL(o.url);lakeOn.delete(f)}};
async function drawLakes(){
  if(li!==SEA){[...lakeOn.keys()].forEach(dropLake);lakeDots.remove();return}
  if(!lakeIdx){let I;try{const r=await fetch('lacs/index.json');if(!r.ok)return;I=await r.json()}catch{return}
    if(lakeIdx)return drawLakes();lakeIdx=I;
    lakeIdx.forEach(k=>L.circleMarker(lakeB(k).getCenter(),{radius:7,color:'#fff',weight:2,fillColor:'#1c3c8c',fillOpacity:1}).on('click',e=>{if(mode!=='idle'&&mode!=='run')return;L.DomEvent.stopPropagation(e);follow=false;$('#bLoc').classList.remove('on');map.fitBounds(lakeB(k),{padding:[30,60]});toast(`${k.n}, jusqu’à ${String(k.m).replace('.',',')} m`,4000)}).addTo(lakeDots))}
  if(li!==SEA)return;const far=map.getZoom()<11;far?lakeDots.addTo(map):lakeDots.remove();
  const v=map.getBounds().pad(.1),want=far?[]:lakeIdx.filter(k=>v.intersects(lakeB(k)));
  for(const f of[...lakeOn.keys()])if(!want.some(k=>k.f===f))dropLake(f);
  for(const k of want){if(lakeOn.has(k.f)||lakeWait.has(k.f))continue;lakeWait.add(k.f);
    try{const o=await loadLake(k);if(li===SEA&&map.getZoom()>=11&&map.getBounds().pad(.1).intersects(lakeB(k))){lakeOn.set(k.f,o);o.layer.addTo(map)}else URL.revokeObjectURL(o.url)}catch(e){console.error(e)}finally{lakeWait.delete(k.f)}}
}
map.on('moveend',()=>{if(li===SEA)drawLakes()});
function lakeDepth(p){
  for(const o of lakeOn.values()){const b=lakeB(o.k);if(!b.contains(p))continue;const P=q=>map.project(q,16),a=P(b.getNorthWest()),z=P(b.getSouthEast()),c=P(p),x=Math.floor((c.x-a.x)/(z.x-a.x)*o.w),y=Math.floor((c.y-a.y)/(z.y-a.y)*o.h),q=o.v[y*o.w+x];if(q)return{m:q*o.k.s,n:o.k.n}}
  return null}

// profondeur au point touché : lac d'abord, sinon mer (EMODnet, maille d'environ 115 m)
let dJob=0;
map.on('click',async e=>{
  if(li!==SEA||(mode!=='idle'&&mode!=='run'))return;const me=++dJob,p=e.latlng.wrap(),lac=lakeDepth(p);if(lac)return toast(`Environ ${lac.m.toFixed(lac.m<20?1:0).replace('.',',')} m de fond, ${lac.n}`,4000);toast('Mesure…',8000);let m;
  try{const r=await timed(`https://rest.emodnet-bathymetry.eu/depth_sample?geom=POINT(${p.lng.toFixed(5)}%20${p.lat.toFixed(5)})`);m=r.ok?(await r.json()).avg??null:null}catch{m=undefined}
  if(me!==dJob||li!==SEA)return;
  toast(m===undefined?'Profondeur indisponible, vérifie le réseau':m===null||m>=0?'Pas de profondeur connue ici':`Environ ${(-m).toFixed(-m<20?1:0).replace('.',',')} m de fond`,4000);
});

/* ---------- sortie en cours ---------- */
let run=null,prev=null,lock=null,trackL,ac;
const wake=async()=>{try{if(run&&document.visibilityState==='visible')lock=await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){wake();startGPS();ac?.resume?.()}});
function beep(){try{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.setValueAtTime(.3,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.6);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.6)}catch{}navigator.vibrate?.(200)}
function launch(r){
  if(run)return toast('Une sortie est déjà en cours');if(mode!=='idle')return toast('Termine d’abord ce que tu fais sur la carte');
  askCompass();try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}
  run={id:uid(),name:r?.name||'Sortie libre',pts:r?.pts||[],next:0,track:[],dist:0,t:Date.now()};panel();resume();show('map');
  toast('Garde l’écran allumé : iOS coupe le GPS quand il s’éteint',5000);
}
function resume(){mode='run';prev=null;gRun.clearLayers();trackL=L.polyline(run.track,{color:'#1f7fd6',weight:5}).addTo(gRun);drawRoute(gRoute,run.pts,run.next);follow=true;$('#bLoc').classList.add('on');if(pos){map.setView(pos,16);onRunPos()}hud();wake()}
function onRunPos(){
  if(pos.acc<=Math.max(40,rad)){const l=run.track.at(-1),d=l?map.distance(l,pos):0;if(!l||d>Math.max(6,pos.acc/2)){run.dist+=d;run.track.push([+pos.lat.toFixed(6),+pos.lng.toFixed(6)]);trackL.addLatLng(pos)}
    
    const a=prev&&pos.t-prev.t<30000?prev:null;prev=pos;if(run.next<run.pts.length&&passDist(run.pts[run.next],a,pos)<=rad)advance(true)}
  ls('run',run);hud();
}
function advance(ok){run.next++;if(ok)beep();drawRoute(gRoute,run.pts,run.next);toast(run.next>=run.pts.length?'Circuit bouclé, bien joué':ok?`Point ${run.next} atteint`:'Point passé');ls('run',run);hud()}
const bearing=(a,b)=>{const r=Math.PI/180,y=Math.sin((b[1]-a.lng)*r)*Math.cos(b[0]*r),x=Math.cos(a.lat*r)*Math.sin(b[0]*r)-Math.sin(a.lat*r)*Math.cos(b[0]*r)*Math.cos((b[1]-a.lng)*r);return(Math.atan2(y,x)/r+360)%360};
const heading=()=>pos?.speed>1&&pos.head!=null&&!isNaN(pos.head)?pos.head:compass??0;
function turn(){if(run&&pos&&run.next<run.pts.length)for(const a of document.querySelectorAll('#hud .arr,#lock .arr'))a.style.transform=`rotate(${bearing(pos,run.pts[run.next])-heading()}deg)`}
function hud(){
  const h=$('#hud');h.hidden=!run;if(!run)return;const has=run.next<run.pts.length,q=has&&run.pts[run.next],d=has&&pos?map.distance(pos,q):null,rest=d!=null?d+len(run.pts.slice(run.next)):0;
  if(!h.firstChild){h.innerHTML=`<svg class="arr" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="28" fill="#fff"/><path d="M28 8l13 34-13-8-13 8z" fill="#d9341f"/></svg><div><b></b><small></small></div><div class="row"><button class="lk">Verrouiller</button><button class="skip">Passer</button><button class="end">Terminer</button></div>`;h.querySelector('.skip').onclick=()=>advance(false);h.querySelector('.end').onclick=finish;h.querySelector('.lk').onclick=lockOn}
  h.querySelector('.arr').style.visibility=has&&pos?'':'hidden';h.querySelector('.skip').hidden=!has;
  h.querySelector('b').textContent=has?(d==null?'GPS…':fmtD(d)):fmtD(run.dist);
  h.querySelector('small').textContent=has?`${d==null?'':'cap '+card(bearing(pos,q))+', '}point ${run.next+1} sur ${run.pts.length}, reste ${fmtD(rest)}, ${fmtT(Date.now()-run.t)}`:`${run.pts.length?'Circuit terminé':'Sortie libre'}, ${fmtT(Date.now()-run.t)}`;turn();
  const k=$('#lock');k.querySelector('b').textContent=h.querySelector('b').textContent;k.querySelector('small').textContent=h.querySelector('small').textContent;k.querySelector('.arr').style.display=has&&pos?'':'none';$('#lockG').textContent=$('#gps').textContent;
}
setInterval(()=>run&&hud(),15000);
/* écran noir verrouillé : ignore l'eau, le GPS continue tant que l'écran reste allumé */
function lockOn(){closeSheet(true);hud();$('#lock').hidden=false;wake().then(()=>{if(!lock||lock.released)toast('Mets le verrouillage auto sur Jamais dans Réglages, Luminosité et affichage',7000)})}
{const s=$('#slide'),k=s.querySelector('i');let x0=null,dx=0;const max=()=>s.clientWidth-64,end=ok=>{const done=ok&&dx>=max()*.9;x0=null;dx=0;k.style.transform='';if(done)$('#lock').hidden=true};
k.addEventListener('pointerdown',e=>{if(x0!=null)return;x0=e.clientX;k.setPointerCapture(e.pointerId)});
k.addEventListener('pointermove',e=>{if(x0==null)return;dx=Math.max(0,Math.min(max(),e.clientX-x0));k.style.transform=`translateX(${dx}px)`});
k.addEventListener('pointerup',()=>end(true));k.addEventListener('pointercancel',()=>end(false));
$('#lock').addEventListener('touchmove',e=>e.preventDefault(),{passive:false})}
async function finish(){
  if(mode==='pick')return toast('Valide d’abord l’endroit');if(!confirm('Terminer la sortie ?'))return;const o={id:run.id,name:run.name,t:run.t,end:Date.now(),dist:run.dist,track:run.track};await put('runs',o);runs.push(o);run=null;ls('run',null);mode='idle';lock?.release?.().catch(()=>{});lock=null;gRun.clearLayers();gRoute.clearLayers();hud();
  const S=spots.filter(s=>s.runId===o.id);sheet(head('Sortie terminée',esc(o.name))+`<div class="fig" style="margin-top:18px"><div><b>${fmtD(o.dist)}</b>parcourus</div><div><b>${fmtT(o.end-o.t)}</b>dehors</div><div><b>${S.filter(s=>s.type==='prise').length}</b>prise(s)</div></div><button class="go save close2">Fermer</button>`);$('.close2').onclick=()=>closeSheet();
}

/* ---------- journal ---------- */
// filtres triés par distance ; relist redessine la liste quand on a bougé
const NEAR=['spot','acces'];let relist=null,listAt=null;
let filt='',q='',srt=ls('sort')||{k:'t',d:-1};
const SORT={t:['Date','plus récentes d’abord','plus anciennes d’abord'],size:['Taille','plus grandes d’abord','plus petites d’abord'],weight:['Poids','plus lourdes d’abord','plus légères d’abord']};
function pLog(){
  const P=spots.filter(s=>s.type==='prise'),n=v=>parseFloat(String(v||'').replace(',','.'))||0,best=[...P].sort((a,b)=>n(b.size)-n(a.size))[0],sp={};P.forEach(s=>s.species&&(sp[s.species]=(sp[s.species]||0)+1));
  $('#page').innerHTML=`<h1>Journal</h1><div class="fig"><div><b>${P.length}</b>prise${P.length>1?'s':''}</div><div><b>${best&&n(best.size)?esc(best.size)+' cm':'–'}</b>${best&&n(best.size)?esc(best.species||'record'):'record'}</div><div><b>${spots.length}</b>endroit${spots.length>1?'s':''}</div></div>
  ${Object.keys(sp).length?`<p class="mute">${Object.entries(sp).sort((a,b)=>b[1]-a[1]).map(([k,v])=>esc(k)+' '+v).join(' · ')}</p>`:''}
  <input id="lQ" type="search" value="${esc(q)}" placeholder="Chercher un lieu, une espèce, un leurre" aria-label="Chercher"><div class="chips" id="lF">${[['','Tout'],...Object.entries(TYPES).map(([k,v])=>[k,v[0]])].map(([k,n])=>`<button data-f="${k}" aria-pressed="${k===filt}">${n}</button>`).join('')}</div>${filt==='prise'?`<div class="srt" id="lS2" role="group" aria-label="Trier les prises">${Object.entries(SORT).map(([k,[n]])=>`<button data-k="${k}" aria-pressed="${k===srt.k}">${n}${k===srt.k?(srt.d<0?' ↓':' ↑'):''}</button>`).join('')}</div><p class="mute" style="margin:6px 0 0">Prises les ${SORT[srt.k][srt.d<0?1:2]}</p>`:''}${NEAR.includes(filt)?'<p class="mute" id="lN" style="margin:0"></p>':''}<div id="lL"></div>
  <h2>Sauvegarde</h2><p class="mute">Tout est stocké uniquement sur ce téléphone. Exporte de temps en temps pour ne rien perdre.</p><div class="row"><button id="lE">Exporter</button><label class="btn file">Importer<input id="lI" type="file" accept=".json,application/json" aria-label="Importer une sauvegarde"></label></div><p class="mute" style="margin-top:24px">Touche, version ${VERSION}</p>`;
  const list=()=>{const near=NEAR.includes(filt)&&pos,dm=near?new Map(spots.map(s=>[s.id,map.distance(pos,s)])):null;listAt=near?{lat:pos.lat,lng:pos.lng}:null;
    if($('#lN'))$('#lN').textContent=near?'Du plus proche au plus loin de toi':'En attente du GPS, triés par date';
    const k=q.toLowerCase(),L=spots.filter(s=>(!filt||s.type===filt)&&[s.name,s.note,s.species,s.lure,...fishOf(s)].join(' ').toLowerCase().includes(k)).sort((a,b)=>{if(near)return dm.get(a.id)-dm.get(b.id);if(filt!=='prise')return b.t-a.t;if(srt.k==='t')return(a.t-b.t)*srt.d;
      const x=n(a[srt.k]),y=n(b[srt.k]);return !x||!y?(y?1:0)-(x?1:0)||b.t-a.t:(x-y)*srt.d||b.t-a.t});
    $('#lL').innerHTML=L.map(s=>`<button class="item" data-s="${esc(s.id)}">${/^data:image\/jpeg;base64,[\w+/=]+$/.test(s.thumb)?`<img src="${s.thumb}" alt="">`:`<span class="ph">${pin(s.type).options.html}</span>`}<div><h3>${esc(s.name||s.species||TYPES[s.type]?.[0])}</h3><p class="mute">${esc([fishOf(s).join(', '),s.name&&s.species,s.size&&s.size+' cm',s.weight&&s.weight+' kg',s.note].filter(Boolean).join(' · ')||TYPES[s.type]?.[0])}</p><p class="mute">${near?`<b style="color:var(--ink)">à ${fmtD(dm.get(s.id))}</b>, `:''}${fmtDate(s.t)}</p></div>${s.voice?ic(I.mic):''}</button>`).join('')||`<div class="empty"><h3>${spots.length?'Rien ne correspond':'Ton carnet est vide'}</h3><p>${spots.length?'Essaie un autre mot ou un autre filtre.':'Touche Marquer au bord de l’eau pour garder ton premier endroit.'}</p></div>`};list();relist=list;
  $('#lQ').oninput=e=>{q=e.target.value;list()};$('#lF').onclick=e=>{const b=e.target.closest('button');if(b){filt=b.dataset.f;pLog()}};
  if($('#lS2'))$('#lS2').onclick=e=>{const b=e.target.closest('button');if(b){const k=b.dataset.k;srt=k===srt.k?{k,d:-srt.d}:{k,d:-1};ls('sort',srt);pLog()}};
  $('#lL').onclick=e=>{const b=e.target.closest('[data-s]');if(b)openSpot(spots.find(s=>s.id===b.dataset.s))};$('#lE').onclick=doExport;$('#lI').onchange=e=>e.target.files[0]&&doImport(e.target.files[0]);
}
// la feuille de partage web ne propose pas Komoot : on passe par l'aperçu de fichier d'iOS, qui a son propre bouton Partager
function save(file){const a=document.createElement('a'),u=URL.createObjectURL(file);a.href=u;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e5)}
function openFile(file){toast('Touche Partager, puis Komoot',6000);save(file)}
// à appeler directement depuis un appui : iOS ouvre alors sa feuille de partage
async function sendFile(file){if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')throw e}return}save(file)}
function share(file){sheet(head('Fichier prêt',esc(file.name))+`<button class="go save" id="shB">Partager ou enregistrer</button>`);$('#shB').onclick=()=>sendFile(file).then(()=>closeSheet(true)).catch(fail)}
const b64=b=>new Promise((ok,ko)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>ko(r.error);r.readAsDataURL(new Blob([b]))});
async function doExport(){toast('Préparation…',20000);const m=[];for(const x of await all('media'))m.push(JSON.stringify({id:x.id,type:x.type,thumb:x.thumb,b64:await b64(x.buf)}));
  const f=new File([JSON.stringify({app:'touche',v:1,spots,routes,runs}).slice(0,-1),',"media":[',...m.flatMap((x,i)=>i?[',',x]:[x]),']}'],`touche-${new Date().toLocaleDateString('sv')}.json`,{type:'application/json'});$('#toast').hidden=true;share(f)}
async function doImport(f){try{const d=JSON.parse(await f.text());if(d.app!=='touche')throw new Error('ce n’est pas une sauvegarde Touche');
  const ok=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng);if(!d.spots.every(ok))throw new Error('sauvegarde abîmée');
  const md=d.media.map(m=>({id:m.id,type:m.type,thumb:m.thumb,buf:Uint8Array.from(atob(m.b64),c=>c.charCodeAt(0)).buffer}));
  await tx(['spots','routes','runs','media'],t=>{for(const s of['spots','routes','runs'])d[s].forEach(o=>t.objectStore(s).put(o));md.forEach(o=>t.objectStore('media').put(o))});await load();refresh();toast(`Sauvegarde importée : ${d.spots.length} endroit(s)`)}catch(e){fail(e)}}

/* ---------- météo ---------- */
let wc=null;
async function weather(lat,lng){
  if(wc&&Date.now()-wc.at<6e5&&map.distance([lat,lng],wc.p)<3000)return wc.d;
  const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}&current=temperature_2m,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&hourly=weather_code,is_day,temperature_2m,pressure_msl,precipitation_probability,wind_speed_10m&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&past_days=1&forecast_days=2`);
  if(!r.ok)throw new Error('météo indisponible');const d=await r.json();wc={d,at:Date.now(),p:[lat,lng]};return d;
}
const hi=d=>Math.max(3,d.hourly.time.findLastIndex(t=>t<=d.current.time));
const trend=d=>{const i=hi(d),x=d.hourly.pressure_msl[i]-d.hourly.pressure_msl[i-3];return x>1?'en hausse':x<-1?'en baisse':'stable'};
const brief=d=>({t:Math.round(d.current.temperature_2m),w:Math.round(d.current.wind_speed_10m),d:card(d.current.wind_direction_10m),p:Math.round(d.current.pressure_msl),tr:trend(d)});
const sky=c=>c===0?'Ciel dégagé':c<3?'Peu nuageux':c===3?'Couvert':c<50?'Brouillard':c<60?'Bruine':c<70?'Pluie':c<80?'Neige':c<83?'Averses':c<90?'Averses de neige':'Orage';
// logos météo 32×32, d'après le code WMO d'Open-Meteo
function wxIcon(c,day,size){
  const cl='<path fill="var(--cloud)" d="M9.500 25a6 6 0 01-.7-11.960A8 8 0 0124 14.200 5.500 5.500 0 0123.500 25z"/>',up=`<g transform="translate(0 -5)">${cl}</g>`;
  const sun=(x,y,r)=>`<g fill="#f2b632" stroke="#f2b632" stroke-width="2.200" stroke-linecap="round"><circle cx="${x}" cy="${y}" r="${r}" stroke="none"/>${[0,45,90,135,180,225,270,315].map(a=>{const q=a*Math.PI/180,p=k=>`${(x+Math.cos(q)*r*k).toFixed(1)} ${(y+Math.sin(q)*r*k).toFixed(1)}`;return`<path d="M${p(1.5)}L${p(1.85)}"/>`}).join('')}</g>`;
  const moonI=(x,y,k)=>`<path fill="#e9c46a" transform="translate(${x} ${y}) scale(${k})" d="M3-9A9.500 9.500 0 109 4 8 8 0 013-9z"/>`,star=(x,y,k)=>day?sun(x,y,k):moonI(x,y,k/7);
  const drops=(n,col='#4a9fe0')=>[[10,1],[16,3],[22,1]].slice(0,n).map(([x,d])=>`<path stroke="${col}" stroke-width="2.400" stroke-linecap="round" d="M${x} ${22.500+d}l-1.600 4.200"/>`).join('');
  const flakes=[[10,25],[16,28],[22,25]].map(([x,y])=>`<g stroke="var(--snow)" stroke-width="1.700" stroke-linecap="round"><path d="M${x-2.2} ${y}h4.400M${x-1.1} ${y-1.9}l2.200 3.800M${x+1.1} ${y-1.9}l-2.200 3.800"/></g>`).join('');
  const b=c===0?star(16,16,8):c<3?star(20.500,11,5.200)+`<g transform="translate(-2 2)">${cl}</g>`:c===3?cl:c<50?up+'<path stroke="var(--cloud)" stroke-width="2.400" stroke-linecap="round" d="M6 24h20M9 28.500h14"/>':c<60?up+drops(2):c<70?up+drops(3):c<80?up+flakes:c<83?star(23,8,4.500)+up+drops(3):c<90?star(23,8,4.500)+up+flakes:up+drops(1)+'<path fill="#f2b632" d="M18 17l-5 7h3.500l-1.500 6 6-8h-3.600l2.100-5z"/>';
  return`<svg class="wi" width="${size}" height="${size}" viewBox="0 0 32 32" role="img" aria-label="${sky(c)}">${b}</svg>`;
}
// décor du bandeau météo : dégradé selon le temps et l'heure, plus nuages, étoiles, pluie, neige ou éclairs
function wxScene(c,day,low){
  const kind=c===0?'clear':c<3?'part':c===3?'over':c<50?'fog':c<70||c>=80&&c<83?'rain':c<80||c>=83&&c<90?'snow':'storm';
  const bg={clear:['#0d5aa3','#2b76b6','#050d26','#1b2f5c'],part:['#165a98','#2f6c98','#0a1430','#293a5c'],over:['#33444e','#475963','#141d25','#303c47'],fog:['#46545a','#556366','#20282c','#3e484c'],rain:['#263846','#3a4f5e','#0d161f','#273642'],snow:['#3d5469','#506577','#18222f','#3a4757'],storm:['#222638','#383d54','#0c0d18','#2a2c40']}[kind];
  let[a,b]=day?bg:bg.slice(2);if(low&&(kind==='clear'||kind==='part'))[a,b]=['#2f3a75','#9c4a3a'];
  // nuages opaques, teintés à partir du ciel : ils se recouvrent proprement
  const mix=p=>'#'+[1,3,5].map(i=>Math.round(parseInt(b.slice(i,i+2),16)*(1-p)+255*p).toString(16).padStart(2,'0')).join('');
  const cloud=(x,y,k,o,t)=>`<g class="drift" style="animation-duration:${t}s"><path transform="translate(${x} ${y}) scale(${k})" fill="${mix(o)}" d="M9.500 25a6 6 0 01-.7-11.960A8 8 0 0124 14.200 5.500 5.500 0 0123.500 25z"/></g>`;
  const rnd=i=>{const v=Math.sin(i*127.1+11.7)*43758.5;return v-Math.floor(v)},many=(n,f)=>Array.from({length:n},(_,i)=>f(rnd(i),rnd(i+500),rnd(i+900))).join('');
  const fall=(cls,x)=>`<g class="${cls}">${x}<g transform="translate(0 -300)">${x}</g></g>`;let o='';
  if((kind==='clear'||kind==='part')&&!day&&!low)o+=many(60,(x,y,z)=>x<.62&&y>.5?'':`<circle cx="${(x*400).toFixed()}" cy="${(y*230).toFixed()}" r="${(.5+z).toFixed(1)}" fill="#fff" opacity="${(.35+z*.6).toFixed(2)}"/>`);
  if(kind==='clear'||kind==='part')o+=`<circle cx="335" cy="${low?190:95}" r="150" fill="url(#gl)"/>`;
  if(kind==='part')o+=cloud(-60,-70,7,.1,46)+cloud(150,-75,6,.16,60);
  if('over rain snow storm'.includes(kind))o+=cloud(130,-60,12,.03,70)+cloud(-110,-130,11,.07,52)+cloud(170,-150,11,.12,60)+cloud(40,-125,8,.17,44);
  if(kind==='fog')o+=[40,95,150,205,260].map((y,i)=>`<g class="drift" style="animation-duration:${30+i*8}s"><rect x="${-60+i%2*60}" y="${y}" width="440" height="26" rx="13" fill="#fff" opacity=".09"/></g>`).join('');
  if(kind==='rain'||kind==='storm')o+=fall('rain',many(c<60?22:48,(x,y,z)=>`<path d="M${(x*420).toFixed()} ${(y*300).toFixed()}l-3 ${(10+z*10).toFixed()}" stroke="#cfe6ff" stroke-width="1.300" stroke-linecap="round" opacity="${(.2+z*.25).toFixed(2)}"/>`));
  if(kind==='snow')o+=fall('snow',many(44,(x,y,z)=>`<circle cx="${(x*400).toFixed()}" cy="${(y*300).toFixed()}" r="${(1+z*2).toFixed(1)}" fill="#fff" opacity="${(.3+z*.4).toFixed(2)}"/>`));
  if(kind==='storm')o+='<path class="bolt" d="M215 0l-34 92h28l-22 78 62-100h-32l30-70z" fill="#ffe9a8" opacity=".3"/>';
  return{bg:`linear-gradient(${a},${b})`,svg:`<svg class="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="gl"><stop offset="0" stop-color="${low?'#ffb36b':day?'#ffe08a':'#cfdcff'}" stop-opacity="${day||low?.45:.22}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>${o}</svg>`};
}
function moon(){const a=((Date.now()-Date.UTC(2000,0,6,18,14))/864e5/29.530588853%1+1)%1;return[['Nouvelle lune','Premier croissant','Premier quartier','Gibbeuse croissante','Pleine lune','Gibbeuse décroissante','Dernier quartier','Dernier croissant'][Math.round(a*8)%8],Math.round((1-Math.cos(2*Math.PI*a))/2*100)]}
async function pMeteo(){
  const c=pos||map.getCenter(),g=$('#page');g.innerHTML='<h1>Météo</h1><p class="mute">Chargement…</p>';let d;
  try{d=await weather(c.lat,c.lng)}catch{if(cur==='meteo'){g.innerHTML='<h1>Météo</h1><div class="empty"><h3>Météo indisponible</h3><p>Pas de réseau, ou le service ne répond pas. La carte déjà vue et ton carnet marchent sans.</p></div><button id="mR">Réessayer</button>';$('#mR').onclick=pMeteo}return}
  if(cur!=='meteo')return;const n=d.current,b=brief(d),i=hi(d),sr=d.daily.sunrise[1]*1e3,ss=d.daily.sunset[1]*1e3,m=moon(),day=new Date(sr).setHours(0,0,0,0),pc=t=>((t-day)/864e5*100).toFixed(1);
  const near=[...d.daily.sunrise,...d.daily.sunset].some(t=>Math.abs(n.time-t)<2400),sc=wxScene(n.weather_code,n.is_day!==0,near);
  g.innerHTML=`<div class="wx" style="background:${sc.bg}">${sc.svg}<div class="top"><div class="t">${b.t}°</div>${wxIcon(n.weather_code,n.is_day!==0,112)}</div><h3 style="font-size:22px">${sky(n.weather_code)}</h3><p>${pos?'À ta position':'Au centre de la carte'}, ${hm(n.time*1e3)}</p></div>
  <div class="fig"><div><b>${b.w} km/h</b>vent de ${b.d}</div><div><b>${Math.round(n.wind_gusts_10m)} km/h</b>rafales</div><div><b>${b.p}</b>hPa, ${b.tr}</div></div>
  <h2>Prochaines 24 heures</h2><div class="hrs" tabindex="0" role="group" aria-label="Prévisions heure par heure">${d.hourly.time.slice(i,i+25).map((t,k)=>`<div>${k&&new Date(t*1e3).getHours()===0?'Demain':new Date(t*1e3).getHours()+' h'}${d.hourly.weather_code?.[i+k]!=null?wxIcon(d.hourly.weather_code[i+k],d.hourly.is_day?.[i+k]!==0,34):''}<b>${Math.round(d.hourly.temperature_2m[i+k])}°</b><span>${Math.round(d.hourly.wind_speed_10m[i+k])} km/h</span><span class="pl">${d.hourly.precipitation_probability[i+k]??0} %</span></div>`).join('')}</div><p class="mute">Température, vent et risque de pluie</p>
  <h2>Soleil et lune</h2><div class="sun"><i style="left:${pc(sr)}%;right:${100-pc(ss)}%"></i><u style="left:${pc(Date.now())}%"></u></div><p>Lever ${hm(sr)}, coucher ${hm(ss)}. ${m[0]}, éclairée à ${m[1]} %.</p>
  <p class="mute">Repères : coup du matin ${hm(sr-36e5)} à ${hm(sr+36e5)}, coup du soir ${hm(ss-36e5)} à ${hm(ss+36e5)}.</p><p class="mute src">Météo : <a href="https://open-meteo.com/" style="color:inherit">Open-Meteo</a></p>`;
}

/* ---------- pas de zoom de page : seule la carte zoome (Leaflet gère le pincement lui-même) ---------- */
for(const t of['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&!e.target.closest?.('#map')&&e.cancelable)e.preventDefault()},{passive:false});

/* ---------- démarrage ---------- */
async function load(){[spots,routes,runs]=await Promise.all(['spots','routes','runs'].map(all))}
load().then(()=>{refresh();const r=ls('run');if(r){run=r;resume();toast('Sortie reprise où elle en était')}}).catch(fail);
startGPS();navigator.storage?.persist?.().catch(()=>{});
// mise à jour : vérifiée à chaque retour dans l'app, appliquée dès que rien n'est en cours
if('serviceWorker'in navigator){
  const sw=navigator.serviceWorker,had=!!sw.controller;let ready=false;
  const apply=()=>{if(!ready)return;if(mode==='idle'&&$('#sheet').hidden&&!run){ready=false;location.reload()}else toast('Mise à jour prête : elle s’installera quand tu auras fini',4000)};
  sw.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(ready)apply();else r.update().catch(()=>{})}})).catch(()=>{});
  sw.addEventListener('controllerchange',()=>{if(had){ready=true;apply()}});
}
