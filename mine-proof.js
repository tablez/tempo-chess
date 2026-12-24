import {adj,uncover} from './mine-turn.js?rev=zc24'
import {infer} from './logic-hints.js?rev=zc36'

// Rebuild a fresh board without player flags. Only opened digits enter each deduction.
export function prove(n,count,b,first){
 if(!Number.isInteger(first)||first<0||first>=n*n||b?.[first]!==0)return false
 const s={n,count,b,open:Array(n*n).fill(false),flag:Array(n*n).fill(false)}
 uncover(s,first)
 if(s.result)return false
 while(!s.result){
  const facts=infer(n,s.open.map((v,i)=>v?b[i]:null))
  let moved=false
  for(const [cell,f] of facts){
   if(f.mine||s.open[cell])continue
   uncover(s,cell)
   moved=true
   if(s.result)break
  }
  if(!moved)return false
 }
 return s.result===1
}

export function candidate(n,count,first){
 const reserved=new Set([first,...adj(n,first)])
 const cells=Array.from({length:n*n},(_,i)=>i).filter(i=>!reserved.has(i))
 for(let i=0;i<count;i++){
  const j=i+Math.floor(Math.random()*(cells.length-i))
  ;[cells[i],cells[j]]=[cells[j],cells[i]]
 }
 const mines=new Set(cells.slice(0,count))
 const b=Array.from({length:n*n},(_,i)=>mines.has(i)?-1:adj(n,i).filter(a=>mines.has(a)).length)
 return prove(n,count,b,first)?b:null
}

// Yield between attempts on browsers where a module worker is unavailable.
export async function generate({n,count,first},active,notify){
 for(let i=1;i<=48&&active();i++){
  if(i>1)await new Promise(resolve=>setTimeout(resolve,0))
  if(!active())return null
  notify(i)
  const b=candidate(n,count,first)
  if(b)return b
 }
 return null
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async e=>{
  const b=await generate(e.data,()=>true,attempt=>postMessage({attempt}))
  postMessage({b})
 }
}
