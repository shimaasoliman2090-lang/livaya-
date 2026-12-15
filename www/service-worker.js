const V='livaya-v1',FILES=['./','index.html','style.css','logic.js','app.js','manifest.json','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).catch(()=>caches.match('index.html'))));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const id=(e.notification.data||{}).id,act=e.action||'open';
  e.waitUntil((async()=>{
    const cs=await clients.matchAll({type:'window',includeUncontrolled:true});
    if(cs.length){try{await cs[0].focus()}catch(_){}if(act!=='open')cs[0].postMessage({act,id});return}
    await clients.openWindow('./'+(act!=='open'?`?act=${act}&id=${encodeURIComponent(id)}`:''));
  })());
});
