
const key="fogbound-0317-5eacd6cd0a46ce", assets=["./app-192.png","./app-512.png","./apple-touch-icon.png","./assets/index-CVXGe0jX.css","./assets/index-Df3Hh9hB.js","./fonts/ma-shan-zheng.txt","./fonts/ma-shan-zheng.woff2","./index.html","./manifest.webmanifest","./three-license.txt"]
self.addEventListener('install',event=>event.waitUntil(
  caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('fogbound-0317-') && name!==key)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  event.respondWith((async()=>{
    const cache=await caches.open(key)
    const saved=await cache.match(req.mode==='navigate'?'./index.html':req,{ignoreSearch:true,ignoreVary:true})
    return saved || fetch(req)
  })())
})
