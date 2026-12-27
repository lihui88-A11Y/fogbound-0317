import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replace(/^dist\//, './').replaceAll('\\', '/'))
  .sort()
const hash = createHash('sha256')
for (const path of files) hash.update(path).update(readFileSync('dist/' + path))
const key = 'fogbound-0317-' + hash.digest('hex').slice(0, 14)
writeFileSync(
  'dist/sw.js',
  `
const key=${JSON.stringify(key)}, assets=${JSON.stringify(files)}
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
`,
)
