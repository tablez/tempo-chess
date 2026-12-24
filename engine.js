'use strict'
const uciMove=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
function variation(fen,pv){
 const board=new Chess(fen),path=[]
 for(const u of pv){
  const m=board.move(uciMove(u))
  if(!m)break
  path.push(m)
 }
 return path
}
const evaluation=(cp,turn)=>{
 const w=turn==='w'?cp:-cp
 if(Math.abs(w)>99000)return (w>0?'白':'黑')+'方'+(Math.abs(w)===100000?'将死获胜':'杀棋 '+(100000-Math.abs(w)))
 return '白 '+(w>0?'+':'')+(w/100).toFixed(2)
}
function snapshot(choices,source,grade){
 return {choices,source,grade,cp:choices[0].cp}
}
const Engine=(()=>{
 const memo=new Map()
 let worker,ready=false,current,boot,broken=false,watch,progress=0,controller,blob,cached=false
 const asset='stockfish-17.1-lite-single-03e3232'
 const cacheKey='tempo-engine-17.1-03e3232'
 const tell=()=>window.dispatchEvent(new Event('enginechange'))
 let fast,fastReady=false,fastTimer,primeAttempts=0
 function prime(){
  if(fast||ready)return
  primeAttempts++
  try{
   const f=fast=new Worker('stockfish.js')
   fastTimer=setTimeout(()=>{if(f===fast&&!fastReady)dropFast()},16000)
   f.onmessage=e=>{
    if(f!==fast)return
    if(e.data==='readyok'){clearTimeout(fastTimer);fastReady=true;tell()}
    else if(current?.old)message(e.data)
   }
   f.onerror=()=>{if(f===fast)dropFast()}
   f.postMessage('uci');f.postMessage('setoption name MultiPV value 3');f.postMessage('isready')
  }catch{dropFast()}
 }
 function dropFast(){
  clearTimeout(fastTimer)
  fast?.terminate();fast=null;fastReady=false
  if(current?.old){
   clearTimeout(watch)
   const job=current;current=null;job.finish(quick(job.fen))
  }
  if(!ready&&primeAttempts<2)setTimeout(prime,1200)
  tell()
 }
 async function init(){
  if(worker||controller)return
  broken=false;progress=0;cached=false
  const cancel=controller=new AbortController()
  try{
   const url=new URL(asset+'.wasm',location.href).href
   let cache,data
   try{
    cache=await caches.open(cacheKey)
    const response=await cache.match(url)
    if(response){
     data=await response.blob()
     if(data.size!==7280741){data=null;await cache.delete(url)}
     else cached=true
    }
   }catch{}
   if(controller!==cancel)return
   if(!data){
    prime()
    if(!navigator.onLine){broken=true;tell();return release()}
    await new Promise(ok=>setTimeout(ok,1100))
    data=await fetchEngine(url,cancel.signal,pct=>{
     if(controller===cancel&&progress!==pct){progress=pct;tell()}
    })
    if(cache)cache.put(url,new Response(data)).then(()=>caches.delete('tempo-chunks-03e3232')).catch(()=>{})
   }
   if(controller!==cancel)return
   blob=URL.createObjectURL(data)
   worker=new Worker(asset+'.js#'+encodeURIComponent(blob))
   worker.onerror=fail
   worker.onmessage=e=>{if(e.data==='readyok'||!current?.old)message(e.data)}
   worker.postMessage('uci')
   worker.postMessage('setoption name MultiPV value 3')
   worker.postMessage('isready')
   boot=setTimeout(()=>{if(!ready)fail()},24000)
  }catch{if(controller===cancel)fail()}
 }
 function release(){
  if(blob)URL.revokeObjectURL(blob)
  blob=null;controller?.abort();controller=null
 }
 function fail(){
  clearTimeout(boot);if(!current?.old)clearTimeout(watch);release()
  if(cached&&window.caches)caches.delete(cacheKey).catch(()=>{})
  worker?.terminate();worker=null;ready=false;broken=true
  if(current&&!current.old){const job=current;current=null;job.finish(quick(job.fen))}
  prime()
  tell()
 }
 function message(s){
  if(s==='readyok'){clearTimeout(boot);release();broken=false;ready=true;memo.clear();if(!current?.old)dropFast();else tell();return}
  if(!current)return
  const m=s.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
  if(m){
   const depth=+m[1],place=+m[2]-1
   // Stockfish 10 can append "bmc <number>" after the move sequence.
   const pv=[]
   for(const token of m[5].trim().split(/\s+/)){
    if(pv.length===12||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token))break
    pv.push(token)
   }
   if(!pv.length)return
   current.options[depth]??=[]
   current.options[depth][place]={depth,cp:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),pv}
  }
  if(!s.startsWith('bestmove'))return
  clearTimeout(watch)
  const task=current;current=null
  if(task.old&&ready){dropFast();return task.finish(quick(task.fen))}
  const depths=task.options.filter(row=>row?.[0])
  const widest=depths.reduce((n,row)=>Math.max(n,row.filter(Boolean).length),0)
  let list=(depths.filter(row=>row.filter(Boolean).length===widest).at(-1)||[]).filter(Boolean)
  if(!list.length)return task.finish(quick(task.fen))
  const r=snapshot(list,'Stockfish '+(task.old?'10':'17.1')+' · 深度 '+list[0].depth,task.grade)
  if(memo.size>900)memo.delete(memo.keys().next().value)
  memo.set(task.key,r)
  task.finish(r)
 }
 function lookup(fen){
  const book=(typeof theory==='undefined'?null:theory[fen])||(typeof extensions==='undefined'?null:extensions[fen])||
   (typeof replies==='undefined'?null:replies[fen])
  if(book)return snapshot(book,'Stockfish · 预计算 '+book[0].depth,3)
 }
 async function analyse(fen,quality=false,history='',valid=()=>true){
  let r=lookup(fen)
  if(r)return r
  const key=history||fen,grade=quality?2:1
  r=memo.get(key)
  if(r&&r.grade>=grade)return r
  if(!ready&&!fastReady)return r||quick(fen)
  while(current){
   await current.done
   if(!valid())return null
   const found=memo.get(key)
   if(found&&found.grade>=grade)return found
   if(!ready&&!fastReady)return found||quick(fen)
  }
  let finish
  const done=new Promise(res=>finish=res)
  current={key,fen,finish,grade,done,old:!ready,options:[]}
  const active=ready?worker:fast
  watch=setTimeout(ready?fail:dropFast,8000)
  active.postMessage(history?'position startpos moves '+history:'position fen '+fen)
  active.postMessage(quality?'go depth 18 movetime 1600':'go depth 13 movetime 410')
  return done
 }
 function quick(fen){
  const value={p:100,n:320,b:330,r:500,q:900,k:0}
  let g=new Chess(fen),base=0
  for(const p of g.board().flat())if(p)base+=value[p.type]*(p.color===g.turn()?1:-1)
  const center=s=>7-Math.abs(s.charCodeAt(0)-100.5)-Math.abs(+s[1]-4.5)
  const rank=()=>g.moves({verbose:true}).map(m=>({
   u:m.from+m.to+(m.promotion||''),
   score:(value[m.captured]||0)+(m.promotion?value[m.promotion]-100:0)+(m.san.includes('#')?99999:m.san.includes('+')?18:0)+(m.san.startsWith('O-O')?45:0)+(center(m.to)-center(m.from))*(m.piece==='k'?-6:7)
  })).sort((a,b)=>b.score-a.score)
  const list=rank().map(m=>{
   g.move(uciMove(m.u))
   const reply=rank()[0]
   const cp=g.in_checkmate()?99999:reply?.score>95000?-99999:!reply?0:base+m.score-reply.score
   g.undo()
   return {cp,pv:reply?[m.u,reply.u]:[m.u]}
  }).sort((a,b)=>b.cp-a.cp).slice(0,3)
  return list.length?snapshot(list,'轻量 · 两步估算',0):{choices:[],cp:g.in_checkmate()?-100000:0,grade:3,source:'终局'}
 }
 return {init,analyse,lookup,get ready(){return ready},get broken(){return broken},
  get progress(){return progress},get cached(){return cached},get fast(){return fastReady},
  retry(){if(!ready){primeAttempts=0;worker?.terminate();worker=null;clearTimeout(boot);release();init();tell()}}}
})()
function verdict(pre,after,actual){
 const top=pre.choices[0]?.pv[0],same=top===actual.from+actual.to+(actual.promotion||'')
 if(!pre.grade||!after.grade)return {text:same?'轻量首选':'轻量参考',cls:'',loss:null}
 const loss=same?0:Math.max(0,pre.cp+after.cp)
 if(same)return {text:'首选',cls:'best',loss}
 if(pre.cp>99000&&after.cp>=-99000)return {text:'错过杀棋',cls:'bad',loss}
 if(after.cp>99000&&pre.cp>=-99000)return {text:'允许对方杀棋',cls:'bad',loss}
 if(Math.abs(pre.cp)>99000&&Math.abs(after.cp)>99000)return {text:'杀棋变化',cls:'',loss:0}
 return {text:loss<40?'好棋':loss<100?'不够准确':loss<200?'失误':'严重失误',cls:loss>=100?'bad':'',loss}
}
