import {games,scoreKey} from './records.js?rev=zc17'
import {validBook,progress} from './rating.js?rev=zc17'
import {library} from './lines-data.js?rev=zc13'
import {notebook} from './lines-store.js?rev=zc13'
import {categories,archivePlan,verifyArchive,stable,output} from './profile-archive.js?rev=zc20a'

import {learning,storageKey,learnPlan,verifyLearning,learnOutput} from './learning-pack.js?rev=zc31'
const format='ZChess.Training.1'
export const keys=[...games,'path','lines',...categories,...learning]
const exactKey=k=>learning.includes(k)?storageKey(k):k==='path'||k==='lines'?'tempo.'+k+'.v1':scoreKey(k)
const routes=notebook(library(openings)).ids
const paths=new Set(games.flatMap(k=>Array.from({length:16},(_,i)=>k+Math.floor(i/4)+(i%4))))
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const count=x=>Number.isSafeInteger(x)&&x>=0
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(ok,msg='数据格式不兼容'){
 if(!ok)throw Error(msg)
}
function course(k,data){
 const opening=k==='lines',field=opening?'stats':'rows'
 check(object(data)&&object(data.last)&&object(data[field]))
 const out={last:{},[field]:{}}
 if(games.includes(data.game))out.game=data.game
 for(const [id,row] of Object.entries(data[field])){
  check(object(row)&&(opening?routes.has(id.slice(0,-1))&&/[01]$/.test(id):paths.has(id)))
  const safe={}
  for(const f of opening?['passed','miss','hint','focus']:['wins','errors','hints']){
   if(row[f]===undefined)continue
   check(count(row[f]))
   if(f==='focus')check(row[f]<=routes.get(id.slice(0,-1)).length)
   safe[f]=row[f]
  }
  for(const f of opening?['pending']:['review','assist','done']){
   if(row[f]===undefined)continue
   check(typeof row[f]==='boolean')
   safe[f]=row[f]
  }
  if(!opening&&row.move!==undefined){
   check(Array.isArray(row.move)&&row.move.length===2&&row.move.every(i=>Number.isInteger(i)&&i>=-1&&i<361))
   safe.move=row.move.slice()
  }
  out[field][id]=safe
 }
 for(const g of games){
  const v=data.last[g]
  if(v===undefined)continue
  if(!opening){
   check(paths.has(v)&&v.startsWith(g))
   out.last[g]=v
  }else{
   check(object(v)&&routes.has(v.id)&&routes.get(v.id).k===g&&count(v.ply)&&v.ply<=routes.get(v.id).length&&
    ['read','fixed','mix'].includes(v.mode)&&[0,1].includes(v.side))
   out.last[g]={id:v.id,ply:v.ply,mode:v.mode,side:v.side,helped:!!v.helped}
  }
 }
 return out
}
function book(data){
 check(object(data)&&validBook(data)&&(data.active==null||object(data.active)))
 const clean=(r,done)=>({id:r.id,level:r.level,side:r.side,date:r.date,moves:r.moves.map(m=>m.slice()),
  ...(done?{reason:r.reason,result:r.result}:{})})
 return {revision:0,history:data.history.map(r=>clean(r,true)),active:data.active?clean(data.active,false):null}
}
function empty(k){
 if(games.includes(k))return {revision:0,history:[],active:null}
 return {last:{},[k==='path'?'rows':'stats']:{}}
}
const clean=(k,d)=>games.includes(k)?book(d):course(k,d)
function size(k,d){
 return games.includes(k)?d.history.length+Number(!!d.active):Object.keys(d.last).length+Object.keys(d.rows||d.stats).length
}
function checkMoves(k,data,signal){
 if(!games.includes(k)||!size(k,data))return
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./profile-check.js?rev=zc17')
  const cancel=()=>stop('检查已取消')
  const stop=message=>{
   signal?.removeEventListener('abort',cancel)
   clearTimeout(timer);worker.terminate()
   if(message)reject(Error(message))
   else resolve()
  }
  const timer=setTimeout(()=>stop('验棋超时，可单独重试此项'),90000)
  if(signal?.aborted)return cancel()
  signal?.addEventListener('abort',cancel,{once:true})
  worker.onerror=e=>{e.preventDefault();stop('无法加载验棋程序，请重试')}
  worker.onmessage=e=>stop(e.data===true?'':'棋谱或结果与规则不符')
  worker.postMessage({k,...data})
 })
}
function mergeBook(local,remote,plan){
 const ids=new Map(local.history.map(r=>[r.id,r]))
 const add=[]
 for(const r of remote.history){
  if(ids.has(r.id)){
   if(!same(ids.get(r.id),r))plan.conflicts++
   else plan.skipped++
  }else if(local.active?.id===r.id)plan.conflicts++
  else add.push(r)
 }
 if(remote.active){
  if(ids.has(remote.active.id)||local.active&&!same(local.active,remote.active))plan.conflicts++
  else if(local.active)plan.skipped++
  else {local.active=remote.active;plan.added++}
 }
 const before=progress(local.history).at(-1)?.score
 plan.added+=add.length
 if(add.length)local.history=local.history.concat(add).sort((a,b)=>a.date-b.date)
 const after=progress(local.history).at(-1)?.score
 plan.note='指数 '+(before??'—')+' → '+(after??'—')+(local.active?' · 有待续局':'')
 return local
}
function mergeCourse(k,local,remote,plan){
 const field=k==='path'?'rows':'stats'
 const counters=k==='path'?['wins','errors','hints']:['passed','miss','hint']
 for(const [id,row] of Object.entries(remote[field])){
  const old=local[field][id]
  if(!old){local[field][id]=row;plan.added++;continue}
  if(same(old,row)){plan.skipped++;continue}
  // No timestamps on early learning records. Never sum duplicate practice counts.
  const ahead=counters.some(f=>(row[f]||0)>(old[f]||0))
  const behind=counters.some(f=>(row[f]||0)<(old[f]||0))
  if(ahead&&!behind&&!(old.done&&!row.done)&&!(old.assist&&!row.assist&&!(row.wins>(old.wins||0)))){
   local[field][id]=row;plan.updated++
  }else plan.conflicts++
 }
 for(const [g,last] of Object.entries(remote.last)){
  if(!local.last[g]){local.last[g]=last;plan.added++}
  else if(same(local.last[g],last))plan.skipped++
  else plan.conflicts++
 }
 if(!local.game&&remote.game)local.game=remote.game
 plan.note='包含练习记录与上次位置'
 return local
}
export function parse(text){
 let file
 try{file=JSON.parse(text)}catch{throw Error('文件不是有效的 JSON，未写入任何数据。')}
 check([format,'ZChess.Training.2','ZChess.Training.3'].includes(file?.format)&&object(file.sections)&&keys.some(k=>Object.hasOwn(file.sections,k)),'请选择成长档案导出的备份包。单独棋谱请在对应棋类的战绩中导入。')
 return file.sections
}
export function inspect(k,sections){
 check(keys.includes(k))
 if(learning.includes(k))return learnPlan(k,sections)
 if(categories.includes(k))return archivePlan(k,sections)
 const key=exactKey(k),before=localStorage.getItem(key)
 const plan={k,key,before,added:0,updated:0,skipped:0,conflicts:0}
 let local,original
 try{
  original=before===null?empty(k):JSON.parse(before)
  local=clean(k,original)
 }catch{throw Error('本机记录异常，保留原数据')}
 if(!sections){
  plan.data=local
  plan.count=size(k,local)
  plan.note=games.includes(k)?local.history.length+' 局评测'+(local.active?' · 1 局待续':''):Object.keys(local.rows||local.stats).length+' 条练习 · '+Object.keys(local.last).length+' 个位置'
  return plan
 }
 const incoming=clean(k,sections[k])
 plan.count=size(k,incoming)
 plan.verify=incoming
 const merged=games.includes(k)?mergeBook(local,incoming,plan):mergeCourse(k,local,incoming,plan)
 if(games.includes(k)){
  check(Number.isSafeInteger(original.revision+1),'本机版本号异常，已保留原记录')
  merged.revision=original.revision+1
 }
 plan.after=JSON.stringify(merged)
 return plan
}
export async function validate(plan,signal){
 if(learning.includes(plan.k))return verifyLearning(plan,signal)
 if(categories.includes(plan.k))return verifyArchive(plan,signal)
 await checkMoves(plan.k,plan.verify||plan.data,signal)
 plan.checked=true
}
export function bundle(plans,privateText=false){
 check(plans.length>0&&plans.every(x=>x.checked&&x.data))
 check(plans.every(p=>p.inputs?stable(p):localStorage.getItem(p.key)===p.before),'本机记录已变化，请重新打开备份。')
 const sections=Object.fromEntries(plans.map(x=>[x.k,x.learning?learnOutput(x,privateText):x.inputs?output(x,privateText):x.data]))
 const json=JSON.stringify({format:plans.some(x=>x.learning)?'ZChess.Training.3':plans.some(x=>x.inputs)?'ZChess.Training.2':format,created:Date.now(),sections})
 check(new Blob([json]).size<=16*1024*1024,'文件超过 16 MB，请减少所选项目后分批下载。')
 return json
}
export function apply(plans){
 check(plans.length>0&&plans.every(x=>x.checked&&keys.includes(x.k)&&(categories.includes(x.k)?x.importing:x.key===exactKey(x.k)&&typeof x.after==='string')))
 const selected=plans.filter(p=>p.added+p.updated)
 check(selected.every(p=>!p.inputs||stable(p)),'其他页面已更新记录，请重新导入预览。')
 const writes=selected.flatMap(p=>p.writes||[p]).sort((a,b)=>(a.after.length-(a.before?.length||0))-(b.after.length-(b.before?.length||0)))
 check(new Set(writes.map(p=>p.key)).size===writes.length,'备份中有相互冲突的记录编号，未写入任何数据。')
 const checkVersion=p=>check(localStorage.getItem(p.key)===p.before,'其他页面已更新记录，请重新导入预览。')
 writes.forEach(checkVersion)
 const done=[]
 try{
  for(const p of writes){
   checkVersion(p)
   localStorage.setItem(p.key,p.after);done.push(p)
  }
 }catch(err){
  let issue=false
  for(const p of done.reverse()){
   try{
    if(localStorage.getItem(p.key)!==p.after){issue=true;continue}
    if(p.before===null)localStorage.removeItem(p.key)
    else localStorage.setItem(p.key,p.before)
   }catch{issue=true}
  }
  if(issue)throw Error('写入时发生冲突，请核对本机记录再重试。')
  throw Error(err.name==='Error'?err.message:'本机存储空间不足或不可用，本次导入已撤回。')
 }
 return selected.reduce((n,p)=>n+p.added+p.updated,0)
}
