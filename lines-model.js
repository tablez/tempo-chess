import {chess,games,position} from './daily-tasks.js?rev=zc12'
import {square} from './grid.js?rev=zc12'
const idx=x=>x.charCodeAt(0)-97+8*(8-Number(x[1]))
const coords=m=>[idx(m.from),idx(m.to),...(m.promotion?[m.promotion]:[])]
export const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
const names={k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'}
const end=s=>s.win===undefined?'':s.end||(s.win?(s.win>0?'黑':'白')+'胜':'和棋')
function chessState(c){
 return {fen:c.fen(),s:position(c),end:c.in_checkmate()?'将死':c.in_draw()?'和棋':''}
}
export function model(k,group,Engine){
 const intl=k==='chess',g=intl?chess:games[k],n=group.n
 const at=v=>square(v,n,g.columns)
 const start=intl?chessState(new Engine()):{s:g.make(n),end:''}
 function allowed(frame){
  if(frame.end)return []
  return frame.legal??=intl?new Engine(frame.fen).moves({verbose:true}).map(coords):g.legal(frame.s).filter(m=>m[1]>=0)
 }
 function play(f,input){
  if(f.end)return null
  if(intl){
   const c=new Engine(f.fen)
   let m
   if(typeof input==='string')m=c.move(input)
   else{
    const raw=c.moves({verbose:true}).find(v=>same(coords(v),input))
    if(raw)m=c.move(raw)
   }
   if(!m)return null
   const move=coords(m),description=m.flags.includes('k')||m.flags.includes('q')?'王车易位':names[m.piece]+'从 '+m.from+(m.captured?' 吃掉 '+m.to+' 的'+names[m.captured]:' 走到 '+m.to)
   return {...chessState(c),move,label:m.san,description:description+(c.in_checkmate()?'，将死':c.in_check()?'，将军':'')+'。'}
  }
  const move=typeof input!=='string'?input:k==='xiang'?input.split('-').map(Number):[-1,(g.columns||'ABCDEFGHIJKLMNOPQRSTUVWXYZ').indexOf(input[0])+n*(n-Number(input.slice(1)))]
  if(!Array.isArray(move)||move[1]<0||!allowed(f).some(v=>same(v,move)))return null
  const s=g.play(f.s,move),[a,d]=move,label=g.label?g.label(f.s,move):at(d)
  let description
  if(k==='xiang'){
   description=label+(f.s.b[d]?'，吃'+g.sym(f.s.b[d]):'')+(g.check(s.b,s.t)?'，将军':'')+'。'
  }else if(k==='go'){
   const block=g.chain(s,d),count=s.taken[0]+s.taken[1]-f.s.taken[0]-f.s.taken[1]
   description=label+(count?' 提走 '+count+' 子，':' 落子后，')+'本块 '+block.cells.length+' 子、'+block.libs.size+' 口气。'
  }else{
   const who=s.t===1?'白':'黑'
   const wins=side=>g.legal(s).filter(m=>g.play({...s,t:side},m).win===side).map(m=>at(m[1]))
   const attack=wins(-s.t),counter=wins(s.t)
   description=s.win?label+' 连五获胜。':counter.length?'对方可在 '+counter.join('、')+' 成五。':attack.length?who+'方威胁点为 '+attack.join('、')+'，再下一手可成五。':label+' 落子后，双方都没有一步成五的点。'
  }
  return {s,move,label,end:end(s),description}
 }
 const root={...start,rows:[],edges:[],ply:0}
 const routes=group.rows.map(r=>{
  const nodes=[root]
  let node=root
  root.rows.push(r.id)
  for(const token of r.seq.split(' ')){
   let child=node.edges.find(x=>x.token===token)
   if(!child){
    const frame=play(node,token)
    if(!frame)throw Error('无法还原 '+r.id+' '+token)
    child={...frame,token,ply:node.ply+1,rows:[],edges:[]}
    node.edges.push(child)
   }
   child.rows.push(r.id);nodes.push(child);node=child
  }
  return {...r,nodes,length:nodes.length-1}
 })
 for(const r of routes)r.forks=r.nodes.flatMap((v,i)=>v.edges.length>1?[i]:[])
 const find=id=>routes.find(r=>r.id===id)
 return {k,g,n,group,routes,find,root,play,allowed}
}
