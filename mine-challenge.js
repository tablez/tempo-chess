import {filmFor,readFilm} from './puzzle-tape.js?rev=zc24'

export async function pickBoard(s,first,{q,btn,modal},active){
 const args={n:s.n,count:s.count,first}
 modal('纯推理挑战','<div id="mineBuild"><p>正在从你选的位置出发，只用翻开的数字验证整盘。</p><p role="status" id="mineAttempt">准备棋盘…</p>'+btn('cancelMine','取消')+'</div>')
 const dialog=q('modal'),el=q('mineAttempt')
 const alive=()=>dialog.open&&el.isConnected&&active()
 const update=n=>{if(alive())el.textContent='正在验证第 '+n+' 个候选棋盘'}
 let worker,timer,stop
 const abort=new Promise(resolve=>stop=()=>resolve(null))
 dialog.addEventListener('close',stop,{once:true})
 q('cancelMine').onclick=()=>dialog.close()
 try{
  let b
  try{
   worker=new Worker(new URL('./mine-proof.js?rev=zc36',import.meta.url),{type:'module'})
   const job=new Promise((resolve,reject)=>{
    worker.onerror=e=>{e.preventDefault();reject(Error('worker'))}
    worker.onmessage=e=>e.data.attempt?update(e.data.attempt):resolve(e.data.b)
    timer=setTimeout(()=>reject(Error('timeout')),6000)
    worker.postMessage(args)
   })
   b=await Promise.race([job,abort])
  }catch{
   worker?.terminate()
   if(!alive())return
   const {generate}=await import('./mine-proof.js?rev=zc36')
   b=await generate(args,alive,update)
  }
  if(alive()&&b){
   dialog.close()
   return b
  }
  if(alive())el.textContent='这次没找到能完整推理的棋盘。请关闭后再试，或换个起点。'
 }catch{
  if(alive())el.textContent='验证模块暂时不可用。请更新离线包后重试。'
 }finally{
  clearTimeout(timer);worker?.terminate()
  dialog.removeEventListener('close',stop)
  if(el.isConnected&&dialog.open){
   if(!active())dialog.close()
   else q('cancelMine').textContent='关闭'
  }
 }
}

export async function practice(row){
 const f=filmFor('mines',row)
 const frames=readFilm('mines',row,f)
 const first=row.first
 const {n,b,count}=frames[0]
 const {prove}=await import('./mine-proof.js?rev=zc36')
 if(!row.logic||!prove(n,count,b,first))throw Error('无法验证这道题')
 return {first,b}
}
