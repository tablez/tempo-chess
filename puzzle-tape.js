import {isPlayable} from './progress-store.js?rev=zc11'
import {uncover,adj} from './mine-turn.js?rev=zc24'
const integer=(x,n=1e9)=>Number.isInteger(x)&&x>=0&&x<=n
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const check=ok=>{if(!ok)throw Error('操作记录与棋盘不一致')}
const prefix=k=>'tempo.film.'+k+'.'
export const filmKey=(k,row)=>prefix(k)+row.date
const flags=a=>a.flatMap((v,i)=>v?[i]:[])
const actions=k=>k==='slide'?4096:1200
export const capacity=30
// Capture only the changed cells or clicked position. The independent undo stack stays bounded.
export function beginTurn(k,s){
 const t=s.tape
 if(t&&Array.isArray(t.steps)&&t.steps.length<actions(k)&&t.size<32000)return t
 if(t&&Array.isArray(t.steps)&&t.steps.length>=2){
  try{
   const cut=Math.floor(t.steps.length/2)
   let checkpoint=initial(k,t,s)
   for(let i=0;i<cut;i++)checkpoint=next(k,checkpoint,t.steps[i])
   const steps=t.steps.slice(cut)
   return {base:beginTurn(k,checkpoint).base,steps,size:JSON.stringify(steps).length,partial:true}
  }catch{}
 }
 const base={moves:s.moves}
 if(k==='mines'){base.open=flags(s.open);base.flag=flags(s.flag)}
 else{
  base.b=s.b.slice()
  if(k==='slide')base.pushes=s.pushes??s.moves
  else base.notes=s.notes.map(a=>a.slice())
 }
 return {base,steps:[],size:0,partial:!!t||!!s.moves}
}
export function addTurn(k,s,t,cell,undo=false){
 if(!t)return
 let move=cell
 if(k==='slide')move=undo?-1-s.b.indexOf(0):s.b.indexOf(0)
 if(k==='sudoku'){
  const rows=(undo?s.future:s.past)?.at(-1)?.[1]
  if(!rows?.length){delete s.tape;return}
  move=[undo?-1:1,...rows.map(([i])=>[i,s.b[i],s.notes[i].slice()])]
 }
 t.size+=JSON.stringify(move).length+1
 t.steps.push(move)
 s.tape=t
}
function initial(k,t,source){
 const a=t.base,{n,level}=source
 check(a&&integer(a.moves)&&Array.isArray(t.steps)&&t.steps.length>0&&t.steps.length<=actions(k)&&JSON.stringify(t).length<44000)
 const s={n,level,moves:a.moves,elapsed:0,hints:0}
 if(k==='mines'){
  const from=ids=>{
   check(Array.isArray(ids)&&ids.length<=n*n&&ids.every(i=>integer(i,n*n-1)))
   const cells=Array(n*n).fill(false)
   for(const i of ids)cells[i]=true
   return cells
  }
  Object.assign(s,{b:source.b,count:source.count,flag:from(a.flag),open:from(a.open)})
 }else{
  s.b=a.b
  if(k==='sudoku')Object.assign(s,{answer:source.answer,fixed:source.fixed,notes:a.notes})
  else s.pushes=a.pushes
 }
 check(isPlayable(k,s))
 if(k==='mines'){
  check(s.open.every((v,i)=>!v||!s.flag[i]&&s.b?.[i]>=0))
  if(s.b)check(s.b.every((v,i)=>v===-1||v===adj(n,i).filter(j=>s.b[j]===-1).length))
 }else if(k==='sudoku'){
  const units=Array.from({length:27},()=>new Set())
  s.answer.forEach((d,i)=>{const r=i/9|0,c=i%9;for(const u of [r,9+c,18+3*Math.floor(r/3)+Math.floor(c/3)])units[u].add(d)})
  check(units.every(u=>u.size===9))
 }else check(integer(s.pushes,s.moves))
 return s
}
export function pushMove(b,n,i){
 const a=b.indexOf(0),vertical=i%n===a%n
 if(a===i||!integer(i,b.length-1)||!vertical&&Math.floor(a/n)!==Math.floor(i/n))return 0
 const step=Math.sign(i-a)*(vertical?n:1)
 for(let j=a;j!==i;j+=step)b[j]=b[j+step]
 b[i]=0
 return (i-a)/step
}
function next(k,s,v){
 check(!s.result)
 const {n}=s
 const f={...s}
 let sign=1
 if(k==='mines'){
  const i=v<0?-1-v:v
  check(Number.isInteger(v)&&integer(i,n*n-1))
  if(v<0){check(!f.open[i]);f.flag=s.flag.slice();f.flag[i]=!f.flag[i]}
  else{f.open=s.open.slice();check(s.b&&uncover(f,i)!==false)}
 }else if(k==='slide'){
  check(Number.isInteger(v))
  f.b=s.b.slice()
  if(v<0)sign=-1
  const steps=pushMove(f.b,n,v<0?-1-v:v)
  check(steps)
  f.pushes+=sign
  check(integer(f.pushes))
  sign*=steps
  if(f.b.every((x,i)=>x===(i+1)%f.b.length))f.result=1
 }else{
  check(Array.isArray(v)&&v.length>=2&&v.length<=22&&[1,-1].includes(v[0]))
  sign=v[0];f.b=s.b.slice();f.notes=s.notes.slice()
  const touched=new Set()
  let digits=0
  for(const row of v.slice(1)){
   check(Array.isArray(row)&&row.length===3)
   const [i,x,notes]=row
   check(integer(i,80)&&!s.fixed[i]&&!touched.has(i)&&integer(x,9)&&Array.isArray(notes)&&notes.length<=9&&notes.every(d=>integer(d,9)&&d>0))
   touched.add(i)
   if(s.b[i]!==x)digits++
   f.b[i]=x;f.notes[i]=notes
  }
  check(digits<=1)
  if(f.b.every((x,i)=>x===s.answer[i]))f.result=1
 }
 f.moves+=sign
 check(integer(f.moves))
 return f
}
function rebuild(k,t,source,keep){
 let frame=initial(k,t,source)
 const frames=keep?[frame]:null
 for(const v of t.steps){
  frame=next(k,frame,v)
  if(keep)frames.push(frame)
 }
 check(frame.moves===source.moves&&(frame.result||0)===(source.result||0))
 if(k==='slide')check(frame.pushes===(source.pushes??source.moves))
 return {frame,frames}
}
export function validateTape(k,s){
 const {frame}=rebuild(k,s.tape,s,false)
 check(eq(frame.b,s.b)&&eq(frame.open,s.open)&&eq(frame.flag,s.flag)&&eq(frame.notes,s.notes))
 return {...s.tape,size:JSON.stringify(s.tape.steps).length}
}
export function readFilm(k,row,f,keep=true){
 check(f&&f.v===1&&f.date===row.date&&f.level===row.level&&integer(f.seen,3)&&f.result===row.result&&f.moves===row.moves)
 const n=k==='slide'?f.level+3:k==='sudoku'?9:[9,12,16][f.level]
 const source={n,level:row.level,moves:row.moves,pushes:row.pushes,result:row.result}
 if(k==='mines')Object.assign(source,{count:[10,23,45][row.level],b:f.b})
 if(k==='sudoku')Object.assign(source,{fixed:f.fixed,answer:f.answer})
 return rebuild(k,f.tape,source,keep).frames
}
export function storeFilm(k,s,row){
 if(!s.tape)return false
 try{
  validateTape(k,s)
  const f={v:1,date:row.date,level:s.level,moves:s.moves,result:s.result,seen:0,tape:s.tape}
  if(k==='mines')f.b=s.b
  if(k==='sudoku'){f.answer=s.answer;f.fixed=s.fixed}
  const key=filmKey(k,row)
  if(localStorage.getItem(key)!==null)return false
  localStorage.setItem(key,JSON.stringify(f))
  const keys=Object.keys(localStorage).filter(x=>x.startsWith(prefix(k))&&/^\d+$/.test(x.slice(prefix(k).length))).sort((a,b)=>Number(b.slice(prefix(k).length))-Number(a.slice(prefix(k).length)))
  for(const old of keys.slice(capacity))localStorage.removeItem(old)
  return true
 }catch{return false}
}
export function filmFor(k,row){
 try{return JSON.parse(localStorage.getItem(filmKey(k,row)))}catch{return null}
}
export function movieLinks(k,row,from='history'){
 const f=filmFor(k,row)
 if(!f||f.level!==row.level||f.moves!==row.moves||f.result!==row.result||f.date!==row.date||f.v!==1)return '<small class="noFilm">仅成绩</small>'
 const href='replay.html?rev=zc24&game='+k+'&date='+row.date+'&from='+from
 return '<div class="filmLinks">'+['回放','复盘'].map((v,i)=>'<a class="'+(f.seen&(1<<i)?'visited':'')+'" href="'+href+'&view='+i+'">'+v+'</a>').join('')+'</div>'
}
