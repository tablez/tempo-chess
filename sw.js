'use strict'
// Only an explicit download in the hall installs this worker. The active
// pointer switches in one Cache.put after every asset has been verified.
const root=self.registration.scope,base='zchess:'+root
const pointer=root+'offline-active',pins=new Map()
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
async function snapshot(e){
 const existing=e.request.mode!=='navigate'&&pins.get(e.clientId)
 if(existing)return existing
 const entry=await caches.match(pointer,{cacheName:base})
 const name=entry&&await entry.text()
 return name?.startsWith(base+'pack:')?name:null
}
async function serve(e,file){
 try{
  const slot=await snapshot(e)
  if(slot){
   const found=await caches.match(root+file,{cacheName:slot})
   if(found){
    if(e.resultingClientId){
     if(pins.size>500)pins.clear()
     pins.set(e.resultingClientId,slot)
    }
    return found
   }
  }
 }catch{}
 return fetch(e.request)
}
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||r.headers.has('Range')||!r.url.startsWith(root))return
 const u=new URL(r.url)
 const file=u.pathname.slice(new URL(root).pathname.length)||'index.html'
 if(!/^[\w.-]+\.(?:js|html|css|svg)$/.test(file)&&file!=='stockfish.wasm')return
 if(file==='sw.js'||u.searchParams.has('zc-file'))return
 e.respondWith(serve(e,file))
})
