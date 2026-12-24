const idx=s=>s.charCodeAt(0)-97+(8-Number(s[1]))*8
const chessMove=u=>[idx(u),idx(u.slice(2)),...(u[4]?[u[4]]:[])]
export function opponent(k){
 let worker,deadline,ready=false
 function stop(){
  clearTimeout(deadline)
  worker?.terminate();worker=null;ready=false
 }
 function choose(frame,level,done){
  const fail=()=>{stop();done(null)}
  try{
   worker??=new Worker(k==='chess'?'stockfish.js':'think.js?rev=zc11')
   const current=worker
   const accept=m=>{
    if(worker!==current)return
    clearTimeout(deadline);worker.onmessage=null;worker.onerror=null
    done(m)
   }
   worker.onerror=e=>{e.preventDefault();if(worker===current)fail()}
   deadline=setTimeout(fail,24000)
   if(k==='chess'){
    const think=()=>{
     worker.postMessage('setoption name Skill Level value '+[0,5,12][level])
     worker.postMessage('position fen '+frame.fen)
     worker.postMessage('go depth '+[3,7,11][level]+' movetime 1300')
    }
    worker.onmessage=e=>{
     if(worker!==current)return
     if(e.data==='readyok'){ready=true;think()}
     else if(typeof e.data==='string'&&e.data.startsWith('bestmove ')){
      const u=e.data.split(' ')[1]
      if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))return fail()
      accept(chessMove(u))
     }
    }
    if(ready)think()
    else{worker.postMessage('uci');worker.postMessage('isready')}
   }else{
    worker.onmessage=e=>{
     if(worker!==current)return
     const rows=e.data.rows
     if(!rows?.length)return fail()
     const pick=level===0&&rows.length>1&&Math.random()<.33&&rows[0].v-rows[1].v<350?1:0
     accept(rows[pick].m)
    }
    worker.postMessage({k,s:frame.s,l:level,actual:null,token:1})
   }
  }catch{fail()}
 }
 return {choose,stop}
}
