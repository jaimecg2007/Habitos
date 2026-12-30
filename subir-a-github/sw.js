// Permite abrir la app sin conexión. Los datos de Supabase nunca pasan por esta caché.
const CACHE="habitos-v1", CDN=["cdnjs.cloudflare.com","cdn.jsdelivr.net","fonts.googleapis.com","fonts.gstatic.com"];
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("habitos-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(async()=>{
  const c=await caches.open(CACHE);
  await Promise.allSettled(["./","styles.css","config.js","logic.js","store.js","app.js","manifest.webmanifest","icon-192.png",
    "https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js","https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js",
    "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.js","https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"].map(u=>c.add(u)));
})));
self.addEventListener("fetch",e=>{
  const r=e.request, u=new URL(r.url); if(r.method!=="GET") return;
  const own=u.origin===location.origin; if(!own&&!CDN.includes(u.hostname)) return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE), k=r.mode==="navigate"?"./":r;
    if(!own){ const hit=await c.match(k); if(hit) return hit; }
    try{ const x=await fetch(r,own?{cache:"no-cache"}:undefined); if(x.ok) c.put(k,x.clone()); return x; }
    catch(x){ const hit=await c.match(k); if(hit) return hit; throw x; }
  })());
});
