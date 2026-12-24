// Rules run off the UI thread. Never accept an imported index or score.
importScripts('chess.js?rev=history1')
onmessage=async e=>{
 try{
  const {arena}=await import('./skill-model.js?rev=zc17')
  const {k,history,active}=e.data
  const game=arena(k,Chess),max=k==='chess'?600:900
  for(const r of [...history,active]){
   if(!r)continue
   if(r.moves.length>max)throw Error()
   let f=game.root
   for(const move of r.moves){
    f=game.next(f,move)
    if(!f)throw Error()
   }
   const actual=game.result(f,r.side)
   if(r===active){
    if(f.end||r.moves.length>=max)throw Error()
   }else if(f.end){
    if(r.reason!=='end'||actual!==r.result)throw Error()
   }else if(r.moves.length===max){
    if(r.reason!=='limit'||r.result!==.5)throw Error()
   }else if(r.reason!=='resign'||r.result!==0)throw Error()
  }
  postMessage(true)
 }catch{postMessage(false)}
}
