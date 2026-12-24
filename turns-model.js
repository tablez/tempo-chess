import {boardCard,topic} from './lab-store.js?rev=zc11'
import {prepare,same} from './lab-position.js?rev=zc19'

// A bounded, local search. Never submit a game or mutate its stored moves.
export function trainer(d){
 const {k,g,moves}=d,international=k==='chess'
 const EngineClass=international?Chess:null
 let worker,rejectPending,closed=false
 const stop=()=>{
  closed=true
  worker?.terminate()
  rejectPending?.()
 }
 function check(){
  if(closed)throw Error('已停止')
 }
 function ask(s,actual){
  check()
  return new Promise((resolve,reject)=>{
   worker??=new Worker('think.js?rev=zc11')
   const timer=setTimeout(fail,9000)
   function finish(){
    clearTimeout(timer);rejectPending=null
    worker.onmessage=worker.onerror=null
   }
   function fail(e){
    e?.preventDefault?.()
    finish();worker.terminate();worker=null
    reject(Error('暂时无法完成本机分析，请重试。'))
   }
   rejectPending=fail
   worker.onerror=fail
   worker.onmessage=({data})=>{
    if(!data.rows?.length)return fail()
    finish();resolve(data)
   }
   worker.postMessage({s,actual,k,l:1})
  })
 }
 const history=international?moves.map(m=>m.from+m.to+(m.promotion||'')):moves
 const fens=[],memo=new Map()
 async function score(i){
  if(!memo.has(i)){
   const r=await Engine.analyse(fens[i],false,history.slice(0,i).join(' '),()=>!closed)
   check()
   memo.set(i,r)
  }
  return memo.get(i)
 }
 async function chessCard(i){
  const pre=await score(i),post=await score(i+1)
  const lines=pre.choices.slice(0,3).map(c=>{
   const seq=variation(fens[i],c.pv.slice(0,8))
   return {value:c.cp,path:c.pv.slice(0,seq.length),why:idea(fens[i],seq[0],seq,i)}
  })
  const real={path:[history[i],...(post.choices[0]?.pv||[]).slice(0,7)],why:idea(fens[i],moves[i],[moves[i]],i)}
  const match=lines.find(row=>row.path[0]===history[i])
  const diff=match?pre.cp-match.value:pre.cp+post.cp
  const mate=post.cp>99000&&pre.cp>=-99000||pre.cp>99000&&post.cp>=-99000
  const loss=match===lines[0]?0:mate?100000:Math.max(0,diff)
  const source=pre.grade&&post.grade?pre.source:'轻量 · 两步估算'
  return {k,n:8,moves:history.slice(0,i+1),played:history.slice(i,i+8),lines,real,
   loss,source,theme:topic(k,(mate?'杀棋':'')+lines[0].why,i+1)}
 }
 async function scan(progress){
  const ids=[],cards=[]
  if(international){
   const c=new Chess()
   fens.push(c.fen())
   for(const m of moves){
    if(!c.move(m))throw Error('棋谱无法还原。')
    fens.push(c.fen())
   }
  }
  for(let i=moves.length-1;i>=0&&ids.length<10;i--){
   if(international){
    if(i===moves.length-1||d.vs&&(moves[i].color==='w'?0:1)!==d.side)continue
   }else{
    if(moves[i][0]===-2||moves[i][1]<0||d.states[i+1].win!==undefined)continue
    if(d.vs&&(d.states[i].t===1?0:1)!==d.side)continue
   }
   ids.push(i)
  }
  if(international&&ids.length){
   progress(0,ids.length,'准备国际象棋引擎')
   for(let j=0;j<20&&!Engine.ready&&!Engine.fast;j++){
    check();await new Promise(ok=>setTimeout(ok,90))
   }
  }
  for(const [j,i] of ids.entries()){
   check()
   progress(j,ids.length,'分析第 '+(i+1)+' 手')
   let card
   if(international)card=await chessCard(i)
   else{
    const result=await ask(d.states[i],moves[i])
    if(!result.real||result.rows.length<2)continue
    card=boardCard(k,{moves,n:d.states[i].n},i+1,result)
   }
   const priority=card.loss/(international?100:g.scale)
   if(!Number.isFinite(priority)||card.lines.length<2)continue
   cards.push({card,priority})
  }
  check()
  cards.sort((a,b)=>b.priority-a.priority)
  const marked=cards.filter(x=>x.priority>=1).slice(0,3)
  return {count:ids.length,contrast:!marked.length,tasks:(marked.length?marked:cards.slice(0,1)).map(({card})=>{
   const task=prepare(card,EngineClass)
   return {card,task}
  })}
 }
 async function tryLine({card,task},raw){
  const found=task.match(raw)
  if(found>0)return task.lines[found]
  if(same(raw,card.real.path[0]))return task.lines[0]
  const start=task.next(task.origin,raw)
  let path=[raw]
  if(task.legal(start).length){
   if(international){
    const r=await Engine.analyse(start.fen,false,[...card.moves.slice(0,-1),raw].join(' '),()=>!closed)
    check()
    path.push(...(r.choices[0]?.pv||[]).slice(0,5))
   }else{
    const {rows}=await ask(start.state,null)
    path.push(...rows[0].pv.slice(0,5))
   }
  }
  return task.variation({path})
 }
 return {scan,tryLine,stop}
}
