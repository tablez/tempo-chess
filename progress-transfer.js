import {capacity,filmFor,filmKey,readFilm,validateTape} from './puzzle-tape.js?rev=zc24'
import {isPlayable,park,rewind,puzzles,entries} from './progress-store.js?rev=zc11'
import {prove} from './mine-proof.js?rev=zc36'
function check(ok){
 if(!ok)throw Error('进度文件格式或局面有误。未改动任何存档。')
}
function sudoku(s){
 const groups=Array.from({length:27},()=>new Set())
 s.answer.forEach((x,i)=>{
  const r=Math.floor(i/9),c=i%9
  for(const j of [r,9+c,18+Math.floor(r/3)*3+Math.floor(c/3)])groups[j].add(x)
 })
 check(groups.every(a=>a.size===9))
 check(s.b.some((v,i)=>v!==s.answer[i]))
}
function mines(s){
 check(s.open.every((v,i)=>!v||!s.flag[i]))
 if(!s.b)return
 check(s.open.filter(Boolean).length<s.n*s.n-s.count)
 s.b.forEach((v,i)=>{
  if(v===-1){check(!s.open[i]);return}
  const adjacent=s.b.filter((x,j)=>x===-1&&Math.abs(i%s.n-j%s.n)<=1&&Math.abs(Math.floor(i/s.n)-Math.floor(j/s.n))<=1)
  check(v===adjacent.length)
 })
}
function slide(s){
 const {b,n}=s
 let inv=0
 b.forEach((x,i)=>{if(x)for(let j=i+1;j<b.length;j++)if(b[j]&&x>b[j])inv++})
 check((inv+(n%2?0:Math.floor(b.indexOf(0)/n)+1))%2===0)
 check(b.some((v,i)=>v!==(i+1)%b.length))
}
export function unpack(file){
 check(file?.format==='ZChess.Puzzle.1')
 const {game:k,state:x}=file
 check(isPlayable(k,x)&&!x.result)
 check((x.past?.length??0)+(x.future?.length??0)<=80)
 const s={n:x.n,b:x.b,moves:x.moves,level:x.level,hints:x.hints,elapsed:x.elapsed,paused:!!x.paused,
  title:typeof x.title==='string'?x.title.slice(0,32):'',started:!!x.started,updated:Date.now()}
 if(k==='sudoku'){
  Object.assign(s,{answer:x.answer,fixed:x.fixed,notes:x.notes,marks:{}})
  for(let i=0;i<81;i++)if([1,2,3,4].includes(x.marks?.[i]))s.marks[i]=x.marks[i]
  sudoku(s)
  if(Number.isInteger(x.lesson)&&x.lesson>0&&x.lesson<=60){s.lesson=x.lesson;s.hints=Math.max(1,s.hints)}
 }else if(k==='slide'){
  s.pushes=x.pushes??x.moves;slide(s)
  if(x.firstBoard){
   check(isPlayable(k,{...s,b:x.firstBoard}));slide({...s,b:x.firstBoard})
   s.firstBoard=x.firstBoard
  }
  if(x.retry===true){
   s.retry=true
   if(Number.isSafeInteger(x.priorPushes)&&x.priorPushes>=0&&x.priorPushes<=1e9)s.priorPushes=x.priorPushes
  }
  if(x.walk){
   const {b,at,blind,part}=x.walk
   check(x.hints>0&&Number.isSafeInteger(at)&&at>=0&&at<=1e9&&isPlayable(k,{...s,b}))
   slide({...s,b})
   s.walk={b,at,blind:blind===true,part:Number.isInteger(part)&&part>=0&&part<225?part:0}
  }
 }
 else{
  Object.assign(s,{count:x.count,flag:x.flag,open:x.open})
  mines(s)
  if(x.retry===true)s.retry=true
  if(x.first!=null){
   check(Number.isInteger(x.first)&&s.open[x.first]&&s.b[x.first]===0)
   s.first=x.first
  }
  if(x.logic===true){
   check(!s.b||prove(s.n,s.count,s.b,s.first))
   s.logic=true
  }
 }
 if(k!=='mines')for(const prop of ['past','future']){
  if(x[prop]==null)continue
  check(Array.isArray(x[prop])&&x[prop].length<=80)
  const probe=structuredClone({...s,[prop]:x[prop]})
  for(const entry of x[prop]){
   check(rewind(probe,prop==='future')&&isPlayable(k,probe))
   if(k==='slide')slide(probe)
   else sudoku(probe)
  }
  s[prop]=x[prop]
 }
 if(x.tape)s.tape=validateTape(k,{...s,tape:x.tape})
 return {k,s}
}
export function importSlot(file){
 const {k,s}=unpack(file)
 if(!s.title)s.title='导入的进度'
 park(k,s)
 return k
}
const scoreKey=k=>'tempo.'+k+'.scores'
export function validScore(k,x){
 return puzzles.includes(k)&&x&&[1,-1].includes(x.result)&&Number.isInteger(x.level)&&x.level>=0&&x.level<=(k==='slide'?12:2)&&
  Number.isSafeInteger(x.date)&&x.date>=0&&x.date<8e15&&[x.elapsed,x.moves,x.hints,x.pushes??0].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)
}
function cleanScore(k,x){
 check(validScore(k,x))
 const {level,date,result,moves,hints,elapsed}=x
 const row={level,date,result,moves,hints,elapsed}
 if(k==='sudoku'&&x.lesson===true)row.lesson=true
 if(typeof x.title==='string'&&x.title)row.title=x.title.slice(0,32)
 if(k==='mines'){
  if(x.logic===true)row.logic=true
  if(x.retry===true)row.retry=true
  if(Number.isInteger(x.first)&&x.first>=0&&x.first<[81,144,256][x.level])row.first=x.first
 }
 if(k==='slide'){row.pushes=x.pushes??moves;if(x.guided===true)row.guided=true;if(x.retry===true)row.retry=true}
 return row
}
function readScores(k){
 try{
  const data=JSON.parse(localStorage.getItem(scoreKey(k))??'[]')
  if(Array.isArray(data)&&data.every(x=>validScore(k,x)))return data
 }catch{}
 throw Error('有一组历史成绩无法读取。已保留原数据，可以单独导出或导入对局。')
}
export function bundle(){
 const slots=entries().map(({k,s})=>{
  if(!s)throw Error('存在无法读取的存档，请先单独备份并处理异常记录。')
  return {game:k,state:s}
 })
 const scores=puzzles.flatMap(k=>readScores(k).map(x=>({...cleanScore(k,x),k})))
 const films=[]
 for(const row of scores){
  const f=filmFor(row.k,row)
  if(f){
   readFilm(row.k,row,f,false)
   films.push({game:row.k,data:f})
  }
 }
 return {format:'ZChess.PuzzlePack.1',slots,scores,films}
}
function signature(k,s){
 const marks=s.notes?.map((_,i)=>s.marks?.[i]||0)
 return JSON.stringify([k,s.level,s.b,s.elapsed,s.moves,s.hints,s.title||'',s.pushes??s.moves,s.fixed,s.answer,s.notes,marks,s.open,s.flag,s.first,!!s.logic,!!s.retry,s.past??[],s.future??[],s.walk??null,s.firstBoard,s.priorPushes,s.lesson])
}
// Validate the entire file before writing. A pack only adds games and scores.
export function merge(file){
 check(file?.format==='ZChess.PuzzlePack.1'&&Array.isArray(file.slots)&&Array.isArray(file.scores)&&file.scores.length<=1500)
 const seen=new Set(entries().filter(x=>x.s).map(({k,s})=>signature(k,s)))
 const pending=[]
 for(const row of file.slots){
  const {k,s}=unpack({format:'ZChess.Puzzle.1',game:row?.game,state:row?.state})
  check(s.started||s.moves||s.hints||s.title||s.paused||Object.keys(s.marks||{}).length)
  const id=signature(k,s)
  if(seen.has(id))continue
  seen.add(id)
  if(Number.isSafeInteger(row.state.updated))s.updated=row.state.updated
  pending.push({k,s})
 }
 const incoming=file.scores.map(x=>({k:x?.k,row:cleanScore(x?.k,x)}))
 const changes=[]
 let added=0
 for(const k of puzzles){
  const rows=readScores(k),ids=new Set(rows.map(x=>JSON.stringify(cleanScore(k,x))))
  const before=rows.length
  for(const item of incoming){
   if(item.k!==k)continue
   const id=JSON.stringify(item.row)
   if(ids.has(id))continue
   ids.add(id);rows.push(item.row)
  }
  if(rows.length===before)continue
  if(rows.length>500)throw Error('合并后单款游戏会超过 500 条成绩，为保留本机记录，已取消整包导入。')
  added+=rows.length-before
  changes.push([scoreKey(k),JSON.stringify(rows.sort((a,b)=>b.date-a.date))])
 }
 const films=file.films??[]
 check(Array.isArray(films)&&films.length<=capacity*3)
 const unique=new Set()
 for(const {game:k,data:f} of films){
  const row=incoming.find(r=>r.k===k&&r.row.date===f?.date)?.row
  check(row&&puzzles.includes(k))
  readFilm(k,row,f,false)
  const key=filmKey(k,row)
  check(!unique.has(key))
  unique.add(key)
  if(localStorage.getItem(key)===null)changes.push([key,JSON.stringify(f)])
 }
 const newFilms=changes.filter(([key])=>key.startsWith('tempo.film.'))
 for(const k of puzzles){
  const prefix='tempo.film.'+k+'.'
  if(Object.keys(localStorage).filter(x=>x.startsWith(prefix)).length+newFilms.filter(([key])=>key.startsWith(prefix)).length>capacity)
   throw Error('合并后单款游戏超过 30 份回放。为保留旧记录，已取消导入。')
 }
 const rollback=[]
 try{
  for(const {k,s} of pending)rollback.push([park(k,s),null])
  for(const [key,data] of changes){
   const old=localStorage.getItem(key)
   localStorage.setItem(key,data)
   rollback.push([key,old])
  }
 }catch{
  for(const [key,old] of rollback.reverse()){
   if(old===null)localStorage.removeItem(key)
   else localStorage.setItem(key,old)
  }
  throw Error('本机存储空间不足或不可用，已撤回本次导入。')
 }
 return {slots:pending.length,scores:added,films:newFilms.length,skipped:file.slots.length+file.scores.length-pending.length-added}
}
