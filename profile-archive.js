import {games} from './lab-store.js?rev=zc11'
export const categories=['match','lab'].flatMap(kind=>games.map(k=>kind+'-'+k))
const prefix='tempo.lab.v1.'
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x)
const identity=c=>JSON.stringify([c.k,c.n,c.moves])
const matchKey=r=>JSON.stringify([r.mode,r.color??r.side,r.n,r.level,r.moves])
const sameGame=r=>JSON.stringify([matchKey(r),r.date])
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(ok,msg='文件内容不符合本项格式'){
 if(!ok)throw Error(msg)
}
function snapshot(key){
 const before=localStorage.getItem(key)
 return {key,before}
}
function decode(raw){
 try{return JSON.parse(raw)}
 catch{throw Error('本机有无法读取的记录，已保留原数据')}
}
function cards(k){
 const rows=[]
 for(const key of Object.keys(localStorage).filter(x=>x.startsWith(prefix)).sort()){
  const item=snapshot(key)
  let c
  try{c=JSON.parse(item.before)}catch{continue}
  if(c?.k!==k)continue
  check(validId(c.id)&&key===prefix+c.id&&Array.isArray(c.moves),'本机题库有异常，已保留原题')
  rows.push({...item,c})
 }
 return rows
}
function ordinary(k){
 const active=snapshot(k==='chess'?'tempo.current':'tempo.'+k+'.active')
 const book=snapshot(k==='chess'?'tempo.games':'tempo.'+k+'.book')
 const current=decode(active.before),list=book.before===null?[]:decode(book.before)
 check(Array.isArray(list)&&[current,...list].every(x=>x===null||Array.isArray(x?.moves))&&!list.includes(null),'本机棋谱格式异常')
 return {active,book,current,list}
}
function outgoing({list,current}){
 const all=new Map()
 let active=null
 for(const r of [...list,current]){
  if(!r?.moves.length||r.mode==='study'||r.mode==='lesson')continue
  const id=validId(r.id)?r.id:crypto.randomUUID()
  const old=all.get(id)
  if(old&&matchKey(old)===matchKey(r)){
   all.set(id,{...r,id,title:old.title||r.title,replayed:old.replayed||r.replayed,reviewed:old.reviewed||r.reviewed,notes:{...old.notes,...r.notes}})
  }else{
   if(old){
    // Keep a distinct archived snapshot, even if an old client reused the active ID.
    const archived=crypto.randomUUID()
    all.set(archived,{...old,id:archived})
   }
   all.set(id,{...r,id})
  }
  if(r===current)active=id
 }
 return {active,items:[...all.values()]}
}
export function archivePlan(section,incoming){
 check(categories.includes(section))
 const [kind,k]=section.split('-'),lab=kind==='lab'
 const local=lab?cards(k):ordinary(k)
 const source=incoming?incoming[section]:lab?{items:local.map(x=>x.c)}:outgoing(local)
 check(Array.isArray(source?.items))
 check(source.items.length<=2000,'单项超过 2000 条，未处理此项')
 if(!lab&&source.active!=null)check(validId(source.active)&&source.items.some(x=>x?.id===source.active))
 const inputs=lab?local.map(({key,before})=>({key,before})):[local.active,local.book]
 return {k:section,game:k,lab,local,inputs,source,importing:!!incoming,writes:[],count:source.items.length,added:0,updated:0,skipped:0,conflicts:0}
}
function validate(plan,signal){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./archive-check.js?rev=zc20a')
  const stop=(msg,out)=>{
   clearTimeout(timer);worker.terminate();signal?.removeEventListener('abort',cancel)
   if(msg)reject(Error(msg))
   else resolve(out)
  }
  const cancel=()=>stop('已取消')
  const timer=setTimeout(()=>stop('验棋超时，请重试'),90000)
  if(signal?.aborted)return cancel()
  signal?.addEventListener('abort',cancel,{once:true})
  worker.onerror=e=>{e.preventDefault();stop('验棋程序未能加载，请重试')}
  worker.onmessage=({data})=>{
   if(data.out)stop('',data.out)
   else stop(data.number?'第 '+data.number+' 条棋谱、变化或记录有误':'无法载入棋规，请重试')
  }
  try{worker.postMessage({k:plan.game,lab:plan.lab,items:plan.source.items})}
  catch{stop('无法检查此项内容')}
 })
}
function mergeCards(p,items){
 const known=new Map(p.local.map(row=>[identity(row.c),row]))
 const seen=new Set()
 for(const c of items){
  const pos=identity(c),row=known.get(pos)
  if(seen.has(pos)){p.skipped++;continue}
  seen.add(pos)
  if(!row){
   const key=prefix+c.id
   if(localStorage.getItem(key)!==null){p.conflicts++;continue}
   p.writes.push({key,before:null,after:JSON.stringify(c)})
   p.added++;continue
  }
  const old=row.c
  if(c.rounds===old.rounds&&c.hits===old.hits&&c.streak===old.streak&&c.due===old.due&&c.first===old.first){
   p.skipped++;continue
  }
  if(c.rounds>old.rounds&&c.hits>=old.hits&&c.hits-old.hits<=c.rounds-old.rounds&&
   c.last>=(old.last||0)&&(!old.rounds||old.first===c.first)){
   const next={...old}
   for(const field of ['rounds','hits','streak','due','first','last','lastCode','cleared'])next[field]=c[field]
   p.writes.push({key:row.key,before:row.before,after:JSON.stringify(next)})
   p.updated++
  }else p.conflicts++
 }
}
function mergeMatches(p,items){
 const {book,active,list,current}=p.local
 const records=list.slice(),ids=new Map(),copies=new Map()
 let here=current,branches=0
 const index=r=>{
  if(!r)return
  if(validId(r.id))ids.set(r.id,r)
  copies.set(sameGame(r),r)
 }
 records.forEach(index);index(current)
 for(const r of items){
  const old=copies.get(sameGame(r))||ids.get(r.id)
  if(old){
   if(matchKey(old)!==matchKey(r)){
    // Two devices continued the same starting record. Never overwrite the local branch.
    const older=r.moves.length<old.moves.length&&r.moves.every((m,i)=>same(m,old.moves[i]))
    if(older||same(r.moves,old.moves)){p.conflicts++;continue}
    const copy={...r,id:crypto.randomUUID()}
    records.push(copy);index(copy);branches++;p.added++
    continue
   }
   if(!!old.provisional!==!!r.provisional||!same(old.dead||[],r.dead||[])){
    p.conflicts++;continue
   }
   const merge=x=>{
    if(!x||x!==old&&(!validId(old.id)||x.id!==old.id||matchKey(x)!==matchKey(r)))return x
    const out={...x}
    if(r.reviewed)out.reviewed=true
    if(r.replayed)out.replayed=true
    if(r.title&&!x.title)out.title=r.title
    if(Object.keys(r.notes).length)out.notes={...r.notes,...x.notes}
    return same(x,out)?x:out
   }
   let changed=false
   const next=merge(here)
   if(next!==here){here=next;changed=true;index(next)}
   for(let i=0;i<records.length;i++){
    const m=merge(records[i])
    if(m!==records[i]){records[i]=m;index(m);changed=true}
   }
   if(changed)p.updated++;else p.skipped++
   continue
  }
  p.added++;records.push(r);index(r)
  if(r.id===p.source.active){
   if(here?.moves.length)p.note+=' · 本机有当前局，存入战绩'
   else{here=r;p.note+=' · 还原当前局'}
  }
 }
 if(branches)p.note+=' · 不同走法另存 '+branches+' 局'
 if(!same(list,records)){
  const time=r=>p.game==='chess'?Date.parse(r.date):r.date
  records.sort((a,b)=>time(b)-time(a))
  p.writes.push({...book,after:JSON.stringify(records)})
 }
 if(here!==current)p.writes.push({...active,after:JSON.stringify(here)})
}
export async function verifyArchive(p,signal){
 const items=await validate(p,signal)
 const n=items.length
 p.note=p.lab?n+' 题 · 已练 '+items.filter(c=>c.rounds).length+' 题':n+' 局 · '+items.reduce((sum,x)=>sum+x.moves.length,0)+' 手'
 if(!p.lab){
  const pending=items.filter(x=>x.provisional).length
  if(pending)p.note+=' · 待确认数子 '+pending+' 局'
  const notes=items.reduce((n,x)=>n+Object.keys(x.notes).length,0)
  if(notes)p.note+=' · 笔记 '+notes+' 条'
 }
 if(p.importing){
  if(p.lab)mergeCards(p,items)
  else mergeMatches(p,items)
 }else p.data=p.lab?{items}:{items,active:p.source.active}
 p.checked=true
}
export function stable(p){
 if(p.lab){
  const list=cards(p.game)
  if(list.length!==p.inputs.length)return false
  if(list.some((r,i)=>r.key!==p.inputs[i].key||r.before!==p.inputs[i].before))return false
 }
 return p.inputs.every(x=>localStorage.getItem(x.key)===x.before)
}
export function output(p,privateText){
 if(privateText)return p.data
 const items=p.data.items.map(x=>p.lab?{...x,title:''}:{...x,title:'',notes:{}})
 return {...p.data,items}
}
