export const puzzles=['sudoku','mines','slide']
export const label={sudoku:'数独',mines:'扫雷',slide:'数字拼图'}
export const stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
export const mode=(k,l)=>k==='sudoku'?['入门','进阶','挑战'][l]:(k==='slide'?l+3:[9,12,16][l])+' × '+(k==='slide'?l+3:[9,12,16][l])
export const activeKey=k=>'tempo.'+k+'.active'
const prefix=k=>'tempo.'+k+'.slot.'
const num=(n,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max
const boardSize=(k,level)=>k==='sudoku'?9:k==='mines'?[9,12,16][level]:level+3
export function isPlayable(k,s){
 if(!puzzles.includes(k)||!s||!num(s.level,k==='slide'?12:2)||s.n!==boardSize(k,s.level)||!num(s.moves)||!num(s.elapsed)||!num(s.hints))return false
 const n=s.n*s.n,arr=(a,test)=>Array.isArray(a)&&a.length===n&&a.every(test)
 const flags=a=>arr(a,v=>typeof v==='boolean')
 if(k==='mines')return flags(s.open)&&flags(s.flag)&&s.count===[10,23,45][s.level]&&
  (s.b===null?!s.open.some(Boolean):arr(s.b,x=>x===-1||num(x,8))&&s.b.filter(x=>x===-1).length===s.count)
 if(k==='slide')return arr(s.b,x=>num(x,n-1))&&new Set(s.b).size===n&&(s.pushes==null||num(s.pushes,s.moves))
 return arr(s.b,x=>num(x,9))&&arr(s.answer,x=>num(x,9)&&x>0)&&flags(s.fixed)&&
  s.fixed.every((v,i)=>!v||s.b[i]===s.answer[i])&&arr(s.notes,validNotes)
}
function validNotes(a){return Array.isArray(a)&&a.length<=9&&a.every(x=>num(x,9)&&x>0)}
export const hasWork=s=>!!s&&!s.result&&!!(s.started||s.moves||s.hints||s.title||s.paused||Object.values(s.marks||{}).some(Boolean))
export function info(k,s){
 if(k==='slide'){
  const done=s.b.filter((v,i)=>v===i+1).length
  return [done,s.b.length-1,'归位']
 }
 if(k==='sudoku')return [s.b.filter((x,i)=>x&&!s.fixed[i]).length,s.fixed.filter(x=>!x).length,'填写']
 return [s.open.filter(Boolean).length,s.n*s.n-s.count,'已翻开']
}
// Store reversible changes, not a full board per move.
export function checkpoint(s){
 return {b:s.b.slice(),notes:s.notes?.map(a=>a.slice()),moves:s.moves}
}
export function remember(s,prev){
 const touched=[]
 for(let i=0;i<s.b.length;i++){
  if(s.b[i]===prev.b[i]&&String(s.notes?.[i])===String(prev.notes?.[i]))continue
  const delta=[i,prev.b[i],s.b[i]]
  if(s.notes)delta.push(prev.notes[i],s.notes[i].slice())
  touched.push(delta)
 }
 if(!touched.length)return
 s.past=[...(s.past||[]).slice(-79),[s.moves-prev.moves,touched]]
 s.future=[]
}
export function rewind(s,redo=false){
 const from=redo?'future':'past',to=redo?'past':'future',entry=s[from]?.at(-1)
 if(!Array.isArray(entry)||entry.length!==2)return false
 const [steps,rows]=entry,prev=redo?1:2,next=redo?2:1
 if(!num(steps,s.n)||!steps||(!redo&&s.moves<steps)||!Array.isArray(rows)||!rows.length||rows.length>s.b.length)return false
 const touched=new Set()
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==(s.notes?5:3)||!num(row[0],s.b.length-1)||touched.has(row[0])||s.b[row[0]]!==row[prev])return false
  touched.add(row[0])
  if(s.notes&&(!num(row[next],9)||!validNotes(row[next+2])||!validNotes(row[prev+2])||String(s.notes[row[0]])!==String(row[prev+2])))return false
 }
 if(!s.notes){
  const gap=s.b.indexOf(0),dest=rows.find(r=>r[next]===0)?.[0]
  const stride=gap% s.n===dest% s.n?s.n:1
  if(rows.length!==steps+1||Math.abs(dest-gap)!==steps*stride||stride===1&&Math.floor(dest/s.n)!==Math.floor(gap/s.n))return false
  const delta=stride*Math.sign(dest-gap)
  for(let i=gap;i!==dest;i+=delta)if(rows.find(r=>r[0]===i)?.[next]!==s.b[i+delta])return false
 }
 for(const row of rows){
  s.b[row[0]]=row[next]
  if(s.notes)s.notes[row[0]]=row[next+2].slice()
 }
 if(!s.notes)s.pushes=(s.pushes??s.moves)+(redo?1:-1)
 s.moves+=redo?steps:-steps
 s[from].pop()
 ;(s[to]??=[]).push(entry)
 return true
}
export function entries(){
 const result=[]
 for(const key of Object.keys(localStorage)){
  const k=puzzles.find(t=>key===activeKey(t)||key.startsWith(prefix(t)))
  if(!k)continue
  const raw=localStorage.getItem(key)
  let s
  try{s=JSON.parse(raw)}catch{}
  const active=key===activeKey(k)
  const valid=isPlayable(k,s)
  if(valid&&(s.result||active&&!hasWork(s)))continue
  result.push({key,k,active,s:valid?s:null,raw})
 }
 return result.sort((a,b)=>(b.s?.updated||0)-(a.s?.updated||0))
}
function put(key,s){
 try{localStorage.setItem(key,JSON.stringify(s))}
 catch{throw Error('本机空间不足或存储已关闭。请先导出备份，再清理不需要的存档。')}
}
function checkVersion(item){
 if(localStorage.getItem(item.key)!==item.raw)throw Error('其他页面刚刚更新了这局，请刷新后重试。')
}
export function rename(item,title){
 checkVersion(item)
 put(item.key,{...item.s,title:title.trim().slice(0,32),updated:Date.now()})
}
export function remove(item){
 checkVersion(item)
 if(item.active&&item.s)throw Error('当前对局无法在此删除。')
 localStorage.removeItem(item.key)
}
export function park(k,s){
 if(!hasWork(s))return null
 const key=prefix(k)+crypto.randomUUID()
 put(key,{...s,updated:s.updated||Date.now()})
 return key
}
// Write the previous game before replacing it. On failure the original remains active.
export function swap(k,next,current,expected,source=null){
 if(source)checkVersion(source)
 const key=activeKey(k)
 if(localStorage.getItem(key)!==expected)throw Error('其他页面已更新这局。请刷新后再切换。')
 const tmp=park(k,current)
 try{put(key,next)}
 catch(err){if(tmp)localStorage.removeItem(tmp);throw err}
 if(source&&!source.active)localStorage.removeItem(source.key)
}
export function resume(item){
 checkVersion(item)
 const {k,s,active}=item,key=activeKey(k),raw=localStorage.getItem(key)
 let current=null
 if(raw!==null){
  try{current=JSON.parse(raw)}catch{}
  if(!isPlayable(k,current))throw Error('当前局格式异常，请先导出备份，避免覆盖。')
 }
 const next={...s,paused:false,updated:Date.now()}
 swap(k,next,active?null:current,raw,item)
}
