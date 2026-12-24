// One worker per board, one request at a time. Cancel by terminating its worker.
import {rawStep} from './duel-model.js?rev=zc23'
export function analyst(k){
 const intl=k==='chess'
 let w,ready=false,abort
 const stop=()=>{
  abort?.()
  w?.terminate();w=null;ready=false
 }
 function ask(run,i,actual=null){
  const frame=run[i]
  return new Promise((resolve,reject)=>{
   const fail=e=>{
    e?.preventDefault?.();finish()
    w?.terminate();w=null;ready=false
    reject(Error('本机计算中断，请重试或更换起点。'))
   }
   function finish(){
    clearTimeout(timer);abort=null
    if(w)w.onmessage=w.onerror=null
   }
   function done(rows,source,real){
    if(!rows.length)return fail()
    finish();resolve({rows,source,real})
   }
   const timer=setTimeout(fail,18000)
   abort=fail
   try{
    w??=new Worker(intl?'stockfish.js':'think.js?rev=zc11')
    w.onerror=fail
    if(!intl){
     const row=x=>({path:x.pv,value:x.v,why:x.why})
     w.onmessage=({data})=>data?.rows?.length?done(data.rows.map(row),'本机启发式分析',data.real&&row(data.real)):fail()
     w.postMessage({s:frame.state,k,l:1,actual})
     return
    }
    const depths=new Map()
    const start=()=>{
     const moves=run.slice(1,i+1).map(rawStep)
     w.postMessage('position startpos'+(moves.length?' moves '+moves.join(' '):''))
     w.postMessage('go depth 8 movetime 1100')
    }
    w.onmessage=({data})=>{
     if(typeof data!=='string')return
     if(data==='readyok'){ready=true;start();return}
     const m=data.match(/depth (\d+).*multipv ([1-3]) score (cp|mate) (-?\d+).* pv (.+)/)
     if(m){
      const depth=+m[1],rank=+m[2]-1
      const path=[]
      for(const token of m[5].trim().split(/\s+/)){
       if(path.length===8||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token))break
       path.push(token)
      }
      if(!path.length)return
      if(!depths.has(depth))depths.set(depth,[])
      depths.get(depth)[rank]={path,value:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),depth}
     }
     if(data.startsWith('bestmove')){
      const rows=[...depths.values()].filter(x=>x[0]).map(x=>x.filter(Boolean)).sort((a,b)=>b.length-a.length||b[0].depth-a[0].depth)[0]
      if(!rows)return fail()
      done(rows,'Stockfish 10 · 深度 '+rows[0].depth)
     }
    }
    if(ready)start()
    else{w.postMessage('uci');w.postMessage('setoption name MultiPV value 3');w.postMessage('isready')}
   }catch{fail()}
  })
 }
 return {stop,ask}
}
