// Check the complete game record off the UI thread. Never accept a claimed
// win, best score, piece list or label as proof of a valid position.
importScripts('chess.js?rev=history1')
onmessage=async({data:{k,books}})=>{
 try{
  const results=[]
  if(k==='sprint'){
   const {challenge,rawStep}=await import('./sprint-model.js?rev=zc30')
   const {cards}=await import('./sprint-deck.js?rev=zc30')
   for(const book of books){
    for(const [id,r] of Object.entries(book.rows)){
     const m=challenge(cards[id],Chess)
     for(const field of ['latest','miss','solve','guided']){
      const tape=r[field]
      if(!tape)continue
      const line=m.restore(tape.raw),result=m.verdict(line.at(-1))
      if(!result)throw Error()
      const role=!result.win?'miss':tape.used?'guided':'solve'
      if(field!=='latest'&&field!==role||!r[role])throw Error()
      const steps=Math.ceil((line.length-1)/2)
      if(role==='solve'&&(field==='solve'?r.best!==steps:r.best>steps))throw Error()
      tape.raw=line.slice(1).map(rawStep)
     }
    }
    results.push(book)
   }
  }else{
   const {boardData,parseFen}=await import('./compose-model.js?rev=zc28')
   for(const book of books){
    for(const entry of [book.draft,...book.items]){
     // The position editor intentionally allows incomplete compositions.
     const p=boardData(entry.p)
     if(p.fen&&JSON.stringify(p)!==JSON.stringify(boardData(parseFen(p.fen,Chess))))throw Error()
     entry.p=p
    }
    results.push(book)
   }
  }
  postMessage(results)
 }catch{postMessage(null)}
}
