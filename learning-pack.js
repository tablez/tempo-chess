// Each section owns exactly one existing local key. Imports use the same
// version checks and rollback transaction as the rest of the profile.
export const learning=['sprint','tactic','compose-chess','compose-xiang','compose-go','compose-five','starter-flight','starter-star','starter-jungle']
export const storageKey=k=>'tempo.'+(k.includes('-')?k.replace('-','.v1.'):k+'.v1')
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const num=(x,n=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=n
const flag=x=>typeof x==='boolean'
function check(ok,message='学习记录格式不符'){
 if(!ok)throw Error(message)
}
function progress(k,v){
 const max=k==='sprint'?19:23,rows={}
 check(object(v.rows)&&num(v.last,max))
 for(const [id,r] of Object.entries(v.rows)){
  check(num(+id,max)&&String(+id)===id&&object(r)&&flag(r.review))
  if(k==='tactic'){
   const {wins,tips,errors,clean,review}=r
   check([wins,tips,errors].every(n=>num(n))&&flag(clean)&&(!clean||wins))
   rows[id]={clean,review,wins,errors,tips}
  }else{
   const {clean,fail,help,best,review}=r
   check([clean,fail,help].every(n=>num(n))&&num(best,3)&&!!best===!!clean)
   const next=rows[id]={clean,help,fail,best,review}
   for(const [field,n] of Object.entries({latest:clean||help||fail,solve:clean,miss:fail,guided:help})){
    const tape=r[field]
    check(n?object(tape):tape===undefined,'闯关次数和棋谱不一致')
    if(!n)continue
    check(flag(tape.used)&&Array.isArray(tape.raw)&&num(tape.raw.length,5)&&tape.raw.length>0&&
     tape.raw.every(m=>+id<5?typeof m==='string'&&m.length<=5:Array.isArray(m)&&m.length===2&&m.every(Number.isInteger)))
    next[field]={raw:tape.raw,used:tape.used}
   }
  }
 }
 return {last:v.last,rows}
}
function starter(v){
 const {lessons,pos,attempt,tests,weak}=v
 const marks=x=>Array.isArray(x)&&x.length<=6&&x.every(n=>num(n,1))
 check(Array.isArray(lessons)&&lessons.length===6&&lessons.every(n=>num(n,2))&&num(pos,5))
 check(marks(attempt)&&attempt.length<6&&Array.isArray(tests)&&tests.length<=20&&tests.every(t=>marks(t)&&t.length===6))
 check(Array.isArray(weak)&&weak.length<=6&&weak.every(i=>num(i,5))&&new Set(weak).size===weak.length)
 return {lessons,pos,tests,attempt,weak}
}
function positions(k,v){
 check(Array.isArray(v.items)&&v.items.length<=60)
 function entry(x){
  check(object(x)&&typeof x.name==='string'&&x.name.length<=42&&flag(x.flip)&&object(x.p))
  const {k:game,n,t,b,fen=''}=x.p
  check(k==='compose-'+game&&typeof game==='string'&&Number.isInteger(n)&&[1,-1].includes(t)&&
   Array.isArray(b)&&b.length<=361&&b.every(Number.isInteger)&&typeof fen==='string'&&fen.length<=128)
  return {name:x.name,flip:x.flip,p:{k:game,n,t,b,fen}}
 }
 return {draft:entry(v.draft),items:v.items.map(entry)}
}
function clean(k,v){
 check(object(v))
 if(k.startsWith('starter-'))return starter(v)
 if(k.startsWith('compose-'))return positions(k,v)
 return progress(k,v)
}
function stats(p,data){
 if(data.items){
  p.note=data.items.length+' 个收藏 · 1 份草稿'
  p.count=1+data.items.length
 }else if(data.lessons){
  p.count=data.lessons.filter(Boolean).length+data.tests.length+Number(!!data.attempt.length)+data.weak.length
  p.note='独立 '+data.lessons.filter(x=>x===2).length+'/6 · 小考 '+data.tests.length+' 次'+(data.attempt.length?' · 待续':'')
 }else{
  const rows=Object.values(data.rows)
  p.count=rows.length
  p.note=rows.length+' 条记录 · 待重练 '+rows.filter(x=>x.review).length+' 关'
 }
}
export function learnPlan(k,sections){
 const key=storageKey(k),before=localStorage.getItem(key)
 const p={k,key,before,added:0,updated:0,skipped:0,conflicts:0,learning:true,importing:!!sections}
 try{
  if(before!==null)p.local=clean(k,JSON.parse(before))
 }catch{throw Error('本机学习记录异常，保留原数据')}
 if(sections)p.incoming=clean(k,sections[k])
 const src=p.incoming||p.local
 if(!src){p.count=0;return p}
 stats(p,src)
 return p
}
function mergeRows(p,local,remote){
 const counters=p.k==='sprint'?['clean','help','fail']:['wins','errors','tips']
 for(const [i,r] of Object.entries(remote.rows)){
  const a=local.rows[i]
  if(!a){local.rows[i]=r;p.added++;continue}
  const next={...a}
  for(const field of counters)next[field]=Math.max(a[field],r[field])
  if(p.k==='tactic')next.clean=a.clean||r.clean
  else{
   if(r.best&&(!a.best||r.best<a.best)){next.best=r.best;next.solve=r.solve}
   for(const t of ['latest','miss','guided'])if(!a[t]&&r[t])next[t]=r[t]
  }
  // No timestamps in these older formats. Preserve an existing local retry,
  // except when the first independent solve was brought from another device.
  if(!a.clean&&r.clean)next.review=r.review
  else if(!a.clean&&!r.clean)next.review=a.review||r.review
  if(equal(next,a)){
   if(p.k==='sprint'&&['miss','solve','guided'].some(t=>r[t]&&!equal(a[t],r[t])))p.conflicts++
   else p.skipped++
  }else{local.rows[i]=next;p.updated++}
 }
 return local
}
function mergeStarters(p,a,b){
 const merged={...a,lessons:a.lessons.map((x,i)=>Math.max(x,b.lessons[i])),tests:a.tests.slice()}
 // A test has no ID. Preserve local order and take the greater multiplicity.
 const pool=a.tests.map(x=>x.join(''))
 for(const test of b.tests){
  const i=pool.indexOf(test.join(''))
  if(i>=0)pool.splice(i,1)
  else if(merged.tests.length<20)merged.tests.push(test)
  else p.conflicts++
 }
 // A newer, finished local test may already contain the imported answers.
 const completed=pool.some(pattern=>pattern.startsWith(b.attempt.join('')))
 if(!a.attempt.length&&b.attempt.length&&!completed)merged.attempt=b.attempt
 else if(b.attempt.length&&!equal(a.attempt,b.attempt))p.conflicts++
 if(!a.tests.length&&!a.attempt.length&&!a.weak.length)merged.weak=b.weak
 if(!a.lessons.some(Boolean)&&!a.attempt.length)merged.pos=b.pos
 if(equal(a,merged))p.skipped++
 else p.updated++
 return merged
}
function mergePositions(p,a,b){
 const same=(x,y)=>equal(x.p,y.p)&&x.flip===y.flip
 const add=item=>{
  if(a.items.some(x=>same(x,item)))p.skipped++
  else if(a.items.length>=60)p.conflicts++
  else{a.items.push(item);p.added++}
 }
 for(const item of b.items)add(item)
 if(same(a.draft,b.draft))p.skipped++
 else if(!b.items.some(x=>same(x,b.draft)))add(b.draft)
 p.note+=' · 保留本机草稿，不同草稿存入收藏'
 if(p.conflicts)p.note+=' · 收藏已满'
 return a
}
function verify(k,books,signal){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./learning-check.js?rev=zc31')
  function stop(message,value){
   clearTimeout(timer);worker.terminate();signal?.removeEventListener('abort',cancel)
   if(message)reject(Error(message))
   else resolve(value)
  }
  const cancel=()=>stop('已取消核验')
  const timer=setTimeout(()=>stop('检查超时，请单独重试'),60000)
  if(signal?.aborted)return cancel()
  signal?.addEventListener('abort',cancel,{once:true})
  worker.onmessage=e=>e.data?stop(null,e.data):stop(k==='sprint'?'棋谱、过关目标或成绩不一致':'棋盘尺寸、棋子或 FEN 不一致')
  worker.onerror=e=>{e.preventDefault();stop('检查程序无法载入，请重试')}
  worker.postMessage({k,books})
 })
}
export async function verifyLearning(p,signal){
 const {k}=p
 if(k==='sprint'||k.startsWith('compose-')){
  const items=await verify(k,[p.local,p.incoming].filter(Boolean),signal)
  if(p.local)p.local=items.shift()
  if(p.incoming)p.incoming=items.shift()
 }
 if(p.importing){
  const a=p.local,b=p.incoming
  let next=b
  if(!a)p.added=b.lessons?1:p.count
  else if(b.items)next=mergePositions(p,a,b)
  else if(b.lessons)next=mergeStarters(p,a,b)
  else next=mergeRows(p,a,b)
  p.after=JSON.stringify(next)
 }else p.data=p.local
 p.checked=true
}
export function learnOutput(p,personal){
 const v=p.data
 if(personal||!v.items)return v
 const strip=(x,i)=>({...x,name:'局面 '+(i+1)})
 return {draft:{...v.draft,name:'导入草稿'},items:v.items.map(strip)}
}
