export const types=['chess','xiang','go','five','star','flight','jungle','sudoku','mines','slide']
export const boards=types.slice(0,7)
const {get,catalog}=window.Tempo

export const name=k=>catalog[k][0]
export const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const isId=id=>typeof id==='string'&&/^[\da-f-]{36}$/i.test(id)
const date=t=>{const v=typeof t==='string'?Date.parse(t):t;return Number.isFinite(v)&&Math.abs(v)<8e15?v:0}
export const fmt=t=>t?new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'原有记录'
export function boardRow(k,s,active){
 if(!s||!Array.isArray(s.moves)||(!s.moves.length&&!(k==='flight'&&s.pendingDie)))return null
 const chess=k==='chess'
 if(!chess&&s.game!==k||s.mode==='lesson'||s.moves.length>(chess?600:1200))return null
 const pending=k==='go'&&s.provisional===true
 const done=pending?false:chess?!!s.result&&s.result!=='*':s.win!==undefined
 const moves=s.moves.length
 const mode=s.mode==='study'?'开局训练':s.mode==='free'?'自由对局':'人机对局'
 const result=pending?'待确认数子':!done?'未结束':chess?s.result==='1/2-1/2'?'和棋':s.result==='1-0'?'白胜':s.result==='0-1'?'黑胜':'已完成':s.win===0?'和棋':s.mode==='play'?s.win===s.side?'胜利':'负局':'已完成'
 return {k,active,done,id:isId(s.id)?s.id:null,t:date(s.date),title:typeof s.title==='string'?s.title:'',moves,mode,result,detail:mode+' · '+moves+' 步'+(k==='flight'&&s.pendingDie?' · 骰子 '+Number(s.pendingDie):''),replayed:s.replayed===true,reviewed:s.reviewed===true}
}
export function puzzleRow(k,s,active=true){
 if(!s||s.result||!(s.started||s.moves||s.hints||s.title||s.paused||Object.values(s.marks||{}).some(Boolean)))return null
 if(!Number.isInteger(s.n)||s.n<3||s.n>16||!Number.isInteger(s.moves)||s.moves<0)return null
 const size=s.n+'×'+s.n
 const b=s.b
 let detail
 if(k==='mines'){
  if(!Array.isArray(s.open)||s.open.length!==s.n*s.n)return null
  detail=size+' · 翻开 '+s.open.filter(Boolean).length+' 格'
 }else{
  if(!Array.isArray(b)||b.length!==s.n*s.n)return null
  if(k==='sudoku')detail='剩 '+b.filter(v=>v===0).length+' 格 · '+s.moves+' 步'
  else detail=size+' · '+(Number(s.pushes??s.moves))+' 推'
 }
 return {k,active,t:date(s.updated),detail,title:typeof s.title==='string'?s.title:'',puzzle:true}
}
export function dashboard(now=new Date()){
 const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000
 const key=new Date(today*86400000).toISOString().slice(0,10)
 const todayData=get('training.days',{})?.[key]
 const wins=boards.slice(0,4).map(k=>!!todayData?.[k]?.won)
 let lab=0,due=0,stored=0
 const recent=[]
 for(const k of types){
  const s=get(k==='chess'?'current':k+'.active',null)
  const item=boards.includes(k)?boardRow(k,s,true):puzzleRow(k,s)
  if(item&&!item.done)recent.push(item)
 }
 try{
  for(const id of Object.keys(localStorage)){
   if(/^tempo\.(sudoku|slide|mines)\.slot\./.test(id))stored++
   if(!id.startsWith('tempo.lab.v1.'))continue
   const c=get(id.slice(6),null)
   if(!c||!isId(c.id)||!boards.slice(0,4).includes(c.k)||!c.moves?.length||!c.lines?.length)continue
   lab++
   if(!c.due||c.due<=today)due++
  }
 }catch{}
 recent.sort((a,b)=>b.t-a.t)
 return {recent,lab,due,stored,wins,key,finished:wins.filter(Boolean).length,puzzles:stored+recent.filter(r=>r.puzzle).length}
}
