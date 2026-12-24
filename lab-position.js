import {games,chess,position} from './daily-tasks.js?rev=zc12'
import {square} from './grid.js?rev=zc12'
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const idx=s=>s.charCodeAt(0)-97+(8-Number(s[1]))*8
const pair=u=>[idx(u),idx(u.slice(2)),u[4]||'']
const uci=m=>m.from+m.to+(m.promotion||'')
const chessMove=(g,u)=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)&&g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
function chessFrame(g,m){
 return {fen:g.fen(),state:position(g),label:m?.san||'',move:m?pair(uci(m)):null}
}
export function positionRules(k,n,Engine){
 const isChess=k==='chess',g=isChess?chess:games[k]
 if(!g||!(g.sizes||[isChess?8:9]).includes(n))throw Error('棋盘尺寸有误')
 const next=(f,v)=>{
  if(isChess){
   const c=new Engine(f.fen),m=chessMove(c,v)
   return m?chessFrame(c,m):null
  }
  const s=f.state
  if(s.win!==undefined||!Array.isArray(v)||v.length!==2||!v.every(Number.isInteger))return null
  if(g.valid?!g.valid(s,v):!g.legal(s).some(m=>same(m,v)))return null
  return {state:g.play(s,v),move:v,label:g.label?g.label(s,v):square(v[1],s.n,g.columns)}
 }
 const legal=f=>{
  if(isChess){
   const c=new Engine(f.fen)
   return c.game_over()?[]:c.moves({verbose:true}).map(m=>({move:pair(uci(m)),raw:uci(m)}))
  }
  return f.state.win===undefined?g.legal(f.state).map(m=>({move:m,raw:m})):[]
 }
 return {g,next,legal}
}
export function prepare(card,Engine){
 const {k,n}=card,isChess=k==='chess'
 const {g,next,legal}=positionRules(k,n,Engine)
 const before=card.moves.slice(0,-1),history=[]
 if(isChess){
  const c=new Engine()
  history.push(chessFrame(c))
  for(const v of before){
   const m=chessMove(c,v)
   if(!m)throw Error('棋谱无法还原')
   history.push(chessFrame(c,m))
   if(history.length>7)history.shift()
  }
 }else{
  history.push({state:g.make(n)})
  for(const v of before){
   const f=next(history.at(-1),v)
   if(!f)throw Error('棋谱无法还原')
   history.push(f)
   if(history.length>7)history.shift()
  }
 }
 const origin=history.at(-1)
 function effect(frames){
  const {move,state:s}=frames[1],reply=frames[2]
  const who=g.names[s.t===1?0:1]
  if(k==='go'){
   if(move[1]<0)return s.win!==undefined?'双方停着，进入数子。':'停一手，交给对方决定是否继续。'
   const group=g.chain(s,move[1]),side=s.t===-1?0:1
   const taken=s.taken[side]-origin.state.taken[side]
   let text=(taken?'提掉 '+taken+' 子。':'')+'落子后这块棋有 '+group.cells.length+' 子、'+group.libs.size+' 口气。'
   if(reply&&reply.state.b[move[1]]===0)text+=who+'应在 '+reply.label+' 就能提走这块棋。'
   return text
  }
  if(k==='five'){
   if(s.win!==undefined)return s.win?'直接连成五子。':'棋盘已满，和棋。'
   const wins=g.legal(s).filter(m=>g.play(s,m).win===s.t)
   if(wins.length)return who+'可在 '+wins.slice(0,3).map(m=>square(m[1],n)).join('、')+(wins.length>3?' 等处':'')+' 直接成五。'
   const test={...s,t:-s.t}
   const threats=g.legal(test).filter(m=>g.play(test,m).win===test.t)
   return threats.length?'留下 '+threats.length+' 个成五点，重点看 '+threats.slice(0,2).map(m=>square(m[1],n)).join('、')+'。':'双方都没有一步成五的点。'
  }
  if(k==='xiang'){
   if(s.win!==undefined)return s.end||'变化结束。'
   const legal=g.legal(s)
   const check=g.check(s.b,s.t)
   return (check?who+'被将军，有 '+legal.length+' 种应将。':'')+(reply?who+'可应 '+reply.label+'。':'')
  }
  return reply?who+'可应 '+reply.label+'。':''
 }
 function variation(row){
  const frames=[origin]
  for(const v of row.path){
   const f=next(frames.at(-1),v)
   if(!f)break
   frames.push(f)
  }
  if(frames.length<2)throw Error('首着无效')
  return {...row,frames,effect:effect(frames)}
 }
 const lines=[card.real,...card.lines].map(variation)
 const played=Array.isArray(card.played)&&card.played.length>1&&card.played.length<=8&&same(card.played[0],card.real.path[0])?variation({path:card.played,why:'按原棋谱还原，最多显示自本手起的 8 步。'}):null
 if(!same(card.real.path[0],card.moves.at(-1)))throw Error('实战手与棋谱不一致')
 const best=lines[1]
 const match=v=>lines.findIndex((l,i)=>i>0&&same(l.path[0],v))
 function accepted(v){
  const i=match(v)
  if(i<1)return false
  if(i===1)return true
  const diff=best.value-lines[i].value
  return isChess?(diff===0||diff<=30&&Math.abs(best.value)<99000):diff===0
 }
 return {k,g,origin,history,lines,played,legal,next,accepted,match,variation}
}
