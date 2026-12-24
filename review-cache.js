// Derived analyses live apart from the player's games. Only the rules worker
// may turn a persisted score into a playable recommendation.
const dbName='zchess-reviews-v1:'+new URL('./',import.meta.url).pathname
const limit=36
let handle
function database(){
 if(handle)return handle
 handle=new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1)
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('results')
   req.result.createObjectStore('index')
  }
  req.onerror=req.onblocked=()=>reject(Error('storage'))
  req.onsuccess=()=>{
   const db=req.result
   db.onversionchange=()=>{db.close();handle=null}
   resolve(db)
  }
 })
 return handle
}
const timed=(p,ms=2400)=>new Promise((ok,fail)=>{
 const t=setTimeout(()=>fail(Error('timeout')),ms)
 p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);fail(e)})
})
const result=req=>new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})
const total=(k,g)=>g.moves.length+(k==='chess'?1:0)
const signature=(k,g)=>JSON.stringify([1,k,g.id,g.n||8,g.mode,g.side||g.color,g.moves,g.dead||[],!!g.provisional])
function inspect(game,k,rows,training=false){
 return new Promise((ok,no)=>{
  const w=new Worker('./review-check.js?rev=zc34')
  const timer=setTimeout(()=>{w.terminate();no(Error('worker timeout'))},30000)
  const finish=x=>{clearTimeout(timer);w.terminate();if(x)ok(x);else no(Error('review unavailable'))}
  w.onmessage=e=>finish(e.data)
  w.onerror=e=>{e.preventDefault();finish(null)}
  w.postMessage({k,n:game.n,moves:game.moves,rows,training})
 })
}
export async function trainingReport(k,game){
 const db=await timed(database())
 const rows=await timed(result(db.transaction('results').objectStore('results').get(signature(k,game))))
 if(!rows)throw Error('报告已移除')
 return inspect(game,k,rows,true)
}
export async function indexGames(k,games){
 const db=await timed(database())
 const headers=await timed(result(db.transaction('index').objectStore('index').getAll()))
 const found=new Map(headers.filter(x=>x?.k===k).map(x=>[x.key,x]))
 return games.map(g=>{
  const h=found.get(signature(k,g))
  return h&&Number.isInteger(h.count)&&h.count>0&&h.count<=total(k,g)?h:null
 })
}
export async function removeGame(k,id){
 try{
  const db=await timed(database())
  const tx=db.transaction(['index','results'],'readwrite')
  const req=tx.objectStore('index').openCursor()
  req.onsuccess=()=>{
   const cursor=req.result
   if(!cursor)return
   if(cursor.value?.k===k&&cursor.value?.id===id){
    tx.objectStore('results').delete(cursor.key);cursor.delete()
   }
   cursor.continue()
  }
 }catch{}
}
function priority(k,r){
 if(!r)return -1
 if(k!=='chess')return r.light?0:1
 return r.grade*4+(/^Stockfish 17/.test(r.source)?1:0)
}
function commit(db,entry,batch,replace){
 return new Promise((ok,no)=>{
  const tx=db.transaction(['index','results'],'readwrite')
  tx.oncomplete=()=>ok()
  tx.onabort=()=>no(tx.error)
  const index=tx.objectStore('index'),results=tx.objectStore('results')
  const {key,k,length}=entry
  const req=results.get(key)
  const safe=fn=>()=>{
   try{fn()}catch(e){try{tx.abort()}catch{};no(e)}
  }
  req.onsuccess=safe(()=>{
   const previous=req.result||{},rows={}
   let count=0,light=0
   for(let i=k==='chess'?0:1;i<=length;i++){
    const a=previous[i],b=batch[i]
    const s=b&&(!a||replace.has(i)||priority(k,b)>=priority(k,a))?b:a
    if(!s)continue
    rows[i]=s;count++
    if(s.grade===0||s.light)light++
   }
   results.put(rows,key)
   index.put({...entry,count,light,when:Date.now()},key)
   const all=index.getAll()
   all.onsuccess=safe(()=>{
    const others=all.result.filter(x=>x?.key!==key).sort((a,b)=>b.when-a.when)
    for(const old of others.slice(limit-1)){index.delete(old.key);results.delete(old.key)}
   })
  })
 })
}
const pending=new Set()
function flushAll(){for(const flush of [...pending])flush()}
addEventListener('pagehide',flushAll)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAll()})
export function cache(k,game,notify){
 const key=signature(k,game),length=game.moves.length
 const entry={key,length,k,id:game.id}
 let db,dirty={},timer,writing=0,repair=new Set(),stored=0,loaded=0,failed=false,visited=0
 const state=()=>({failed,loaded,stored,saving:writing>0||!!timer,visited})
 function failure(){failed=true;notify()}
 function flush(){
  clearTimeout(timer);timer=0;pending.delete(flush)
  if(!db||!Object.keys(dirty).length||failed)return
  const batch=dirty,fix=repair
  dirty={};repair=new Set();writing++
  const count=visited
  commit(db,entry,batch,fix).then(()=>{stored=Math.max(stored,count)},failure).finally(()=>{writing--;notify()})
 }
 function add(i,score,last=false){
  if(!db||failed)return
  dirty[i]=score
  visited++
  if(last||!stored&&!writing||Object.keys(dirty).length>=8)flush()
  else if(!timer){pending.add(flush);timer=setTimeout(flush,160)}
 }
 async function restore(){
  try{
   db=await timed(database())
   const data=await timed(result(db.transaction('results').objectStore('results').get(key)))
   if(!data)return {}
   const clean=await inspect(game,k,data)
   for(const i of Object.keys(data))if(!clean[i])repair.add(+i)
   stored=loaded=visited=Object.keys(clean).length
   return clean
  }catch{failure();return {}}
 }
 return {restore,flush,add,state}
}
