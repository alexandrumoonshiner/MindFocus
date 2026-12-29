const CACHE='mindfocus-shell-v1.31.0-1';
const ASSETS=['./','./index.html','./styles.css?v=1.31.0','./app.mjs?v=1.31.0','./timer-sound.mjs?v=1.31.0','./core.mjs?v=1.31.0','./storage.mjs?v=1.31.0','./crypto.mjs?v=1.31.0','./sync.mjs?v=1.31.0','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mindfocus-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 const recognized=ASSETS.some(path=>new URL(path,self.registration.scope).href===u.href);
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match(new URL('./index.html',self.registration.scope).href)));return;}
 if(recognized)e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
});
