// Small, on-demand worker. No online service or full engine download.
const value={p:100,n:315,b:330,r:500,q:900,k:0}
const idx=x=>x.charCodeAt(0)-97+8*(8-Number(x[1]))
const pair=m=>[idx(m.from),idx(m.to),...(m.promotion?[m.promotion]:[])]
const capture=m=>(value[m.captured]||0)+(m.promotion?value[m.promotion]-100:0)
function chessReply(fen){
 importScripts('chess.js?rev=history1')
 try{importScripts('theory.js?rev=history1')}catch{}
 const c=new Chess(fen),book=typeof theory!=='undefined'&&theory[fen]?.[0]
 if(book){
  const pv=[]
  for(const u of book.pv.slice(0,4)){
   const move=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
   if(!move)break
   pv.push(pair(move))
  }
  if(pv.length)return {pv,source:'本地开局库 · 深度 '+book.depth}
 }
 let best=-Infinity,pv=[]
 for(const m of c.moves({verbose:true})){
  const child=new Chess(fen);child.move(m)
  const replies=child.moves({verbose:true})
  const grade=a=>a.san.endsWith('#')?100000:capture(a)+(a.san.endsWith('+')?30:0)+(/^[bcdefg][3456]$/.test(a.to)?4:0)+('nb'.includes(a.piece)?6:0)+(a.flags.includes('k')?20:0)
  replies.sort((a,b)=>grade(b)-grade(a))
  const score=grade(m)-(replies.length?grade(replies[0]):0)
  if(score>best){pv=[pair(m),...replies.slice(0,1).map(pair)];best=score}
 }
 return {pv,source:'本地两手试算 · 侧重吃子与将军'}
}
onmessage=async({data})=>{
 try{
  const {k,s,fen}=data
  if(k==='chess')return postMessage(chessReply(fen))
  const g=(await import('./'+k+'.js?rev=zc11')).default
  const choice=g.analyze(s,1).find(r=>r.m[1]>=0)
  postMessage({pv:choice?.pv||[],source:'本机启发式试算'})
 }catch{postMessage({pv:[]})}
}
