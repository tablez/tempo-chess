// Receive one game type only. Validation and replay never access localStorage.
self.onmessage=async({data})=>{
 try{
  if(data.k==='chess')importScripts('chess.js?rev=history1')
  const {collect}=await import('./branch-source.js?rev=zc26')
  const result=collect(data,data.k==='chess'?Chess:null,(at,total)=>postMessage({at,total}))
  postMessage({result})
 }catch{postMessage({error:true})}
}
