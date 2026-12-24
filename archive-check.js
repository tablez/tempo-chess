// This worker only sees the selected chess records. It never opens storage.
const check=ok=>{if(!ok)throw Error()}
const id=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/i.test(x)
const text=(s,n)=>typeof s==='string'?s.trim().slice(0,n):''
const count=n=>Number.isSafeInteger(n)&&n>=0
const date=t=>count(t)&&t<8e15
const pair=m=>Array.isArray(m)&&m.length===2&&m.every(Number.isInteger)
function match(k,x,g){
 const chess=k==='chess'
 check(x&&id(x.id)&&['free','play'].includes(x.mode)&&[0,1,2].includes(x.level))
 const r={id:x.id,mode:x.mode,level:x.level,title:text(x.title,64),notes:{},moves:[],reviewed:x.reviewed===true,replayed:x.replayed===true}
 if(chess){
  check(['w','b'].includes(x.color)&&typeof x.date==='string'&&date(Date.parse(x.date)))
  const c=new Chess()
  for(const m of x.moves){
   check(typeof m==='string'&&m.length<=12&&!c.game_over())
   const played=c.move(m)
   check(played)
   r.moves.push(played.san)
  }
  const result=c.in_checkmate()?(c.turn()==='w'?'0-1':'1-0'):c.in_draw()?'1/2-1/2':'*'
  check(x.result===undefined||x.result===result)
  Object.assign(r,{format:'Tempo',version:1,date:new Date(x.date).toISOString(),color:x.color,opening:0,route:-1,result})
 }else{
  check(x.game===k&&(g.sizes||[9]).includes(x.n)&&date(x.date)&&[1,-1].includes(x.side))
  Object.assign(r,{game:k,n:x.n,date:x.date,side:x.side})
  let s=g.make(x.n)
  for(const m of x.moves){
   check(pair(m)&&s.win===undefined)
   if(m[0]===-2){
    check(m[1]===-2&&r.moves.length)
    s={...s,win:-s.t}
   }else{
    check(g.valid?g.valid(s,m):g.legal(s).some(a=>a[0]===m[0]&&a[1]===m[1]))
    s=g.play(s,m)
   }
   r.moves.push(m)
  }
  if(k==='go'&&s.pass===2){
   check(x.provisional===undefined||typeof x.provisional==='boolean')
   s=g.adjudicate(s,x.dead)
   check(!x.provisional||!s.dead.length)
   r.dead=s.dead
   if(x.provisional)r.provisional=true
  }else check(!x.provisional&&!x.dead)
  check(x.win===undefined||x.win===s.win)
  if(s.win!==undefined)r.win=s.win
 }
 for(let j=1;j<=x.moves.length;j++){
  const str=text(x.notes?.[j],800)
  if(str)r.notes[j]=str
 }
 return r
}
function card(k,x,prepare,guides){
 check(id(x.id)&&x.k===k&&date(x.created)&&typeof x.theme==='string'&&Object.hasOwn(guides,x.theme))
 const valid=m=>k==='chess'?typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m):pair(m)
 check(x.moves.every(valid)&&Array.isArray(x.lines)&&x.lines.length>0&&x.lines.length<=3)
 const line=(v,scored)=>{
  check(Array.isArray(v?.path)&&v.path.length>0&&v.path.length<=10)
  let path=v.path
  // Older Stockfish 10 items can contain a trailing statistic. Saved PVs
  // were cut at 8 or 10 tokens, sometimes between the label and its value.
  if(k==='chess'){
   const end=path.indexOf('bmc')
   if(end>0){
    check((end===path.length-1&&[8,10].includes(path.length))||
     (end===path.length-2&&typeof path[end+1]==='string'&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(path[end+1])))
    path=path.slice(0,end)
   }
  }
  check(path.every(valid))
  const clean={path,why:text(v.why,800)}
  if(scored){
   check(Number.isFinite(v.value)&&Math.abs(v.value)<1e9)
   clean.value=v.value
  }
  return clean
 }
 const c={k,id:x.id,n:x.n,created:x.created,moves:x.moves,title:text(x.title,64),source:text(x.source,96),
  theme:x.theme,real:line(x.real,false),lines:x.lines.map(v=>line(v,true))}
 if(x.played!=null){
  check(Array.isArray(x.played)&&x.played.length<=8&&x.played.every(valid)&&
   JSON.stringify(x.played[0])===JSON.stringify(x.moves.at(-1)))
  c.played=x.played
 }
 if(x.loss!=null){check(Number.isFinite(x.loss)&&x.loss>=0&&x.loss<1e9);c.loss=x.loss}
 for(const key of ['rounds','hits','streak','due']){
  check(count(x[key]));c[key]=x[key]
 }
 check(c.hits<=c.rounds&&c.streak<=c.hits&&c.due<1e7)
 if(c.rounds){
  check(typeof x.first==='boolean'&&date(x.last)&&['hit','miss','hint','show'].includes(x.lastCode))
  check((x.lastCode==='hit')===(x.streak>0)&&(!x.first||x.hits>0))
  check(x.first||x.hits<x.rounds)
  Object.assign(c,{first:x.first,last:x.last,lastCode:x.lastCode,cleared:c.hits>0})
 }else check(c.due===0)
 if(k==='chess'){
  const board=new Chess()
  for(const v of c.moves){
   check(!board.game_over()&&board.move({from:v.slice(0,2),to:v.slice(2,4),promotion:v[4]}))
  }
 }
 const t=prepare(c,k==='chess'?Chess:null)
 for(const l of t.lines)check(l.frames.length===l.path.length+1)
 if(c.played?.length>1)check(t.played?.frames.length===c.played.length+1)
 return c
}
onmessage=async({data})=>{
 let number=0
 try{
  const {k,lab,items}=data
  if(k==='chess')importScripts('chess.js?rev=history1')
  const g=k==='chess'?null:(await import('./'+k+'.js?rev=zc11')).default
  const {prepare}=lab?await import('./lab-position.js?rev=zc19'):{}
  const {guides}=lab?await import('./lab-store.js?rev=zc11'):{}
  let total=0
  const ids=new Set(),out=[]
  for(const x of items){
   number++
   check(x&&Array.isArray(x.moves)&&x.moves.length>0&&x.moves.length<=(k==='chess'?600:1200))
   total+=x.moves.length
   check(total<=60000&&!ids.has(x.id));ids.add(x.id)
   out.push(lab?card(k,x,prepare,guides):match(k,x,g))
  }
  postMessage({out})
 }catch{postMessage({number})}
}
