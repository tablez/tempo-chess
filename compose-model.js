import {subjects,chess,games,position} from './daily-tasks.js?rev=zc12'
import {positionRules} from './lab-position.js?rev=zc28'
import {lesson} from './tactic-model.js?rev=zc25'
import {sets} from './tactic-set.js?rev=zc25'
export {subjects,sets}
export const game=k=>k==='chess'?chess:games[k]
export const sizes=k=>game(k).sizes||[k==='chess'?8:9]
const pieces=' pnbrqk'
const reject=(msg,cells=[])=>{throw Object.assign(Error(msg),{cells})}
const cells=(b,test)=>b.flatMap((v,i)=>test(v,i)?[i]:[])
export function boardData(input){
 const {k,n,t,b,fen=''}=input||{}
 if(!subjects.includes(k)||!sizes(k).includes(n)||![1,-1].includes(t)||!Array.isArray(b)||
   b.length!==(k==='xiang'?90:n*n)||b.some(v=>!Number.isInteger(v)||Math.abs(v)>(k==='chess'?6:k==='xiang'?7:1))||
   typeof fen!=='string'||fen.length>128||fen&&k!=='chess')reject('局面数据或棋盘尺寸不正确。')
 return {k,n,t,b:b.slice(),fen}
}
export function fromFrame(k,f){
 return boardData({...f.state,k,fen:f.fen||''})
}
export function fresh(k,n,Engine){
 if(k==='chess'){
  const c=new Engine()
  return fromFrame(k,{state:position(c),fen:c.fen()})
 }
 return fromFrame(k,{state:game(k).make(n)})
}
export function example(k,i,Engine){
 const s=lesson(k,i,0,Engine).initial.s
 return fromFrame(k,{state:s,fen:s.fen})
}
export function toFen(p){
 if(p.fen)return p.fen
 const ranks=[]
 for(let j=0;j<8;j++){
  const row=p.b.slice(j*8,j*8+8).map(v=>v>0?pieces[v].toUpperCase():pieces[-v]).join('')
  ranks.push(row.replace(/ +/g,s=>String(s.length)))
 }
 return ranks.join('/')+(p.t===1?' w':' b')+' - - 0 1'
}
export function parseFen(text,Engine){
 const fen=text.trim().split(/\s+/).join(' ')
 const [grid,turn,rights,ep,half,full]=fen.split(' ')
 const c=new Engine()
 if(fen.length>128||!/^\d{1,6}$/.test(half)||!/^\d{1,6}$/.test(full)||!c.load(fen)||c.fen()!==fen)
  reject('请使用标准六段 FEN，并检查行宽、轮次、王和计数。')
 const s=position(c),{b,t}=s
 for(const [sym,a,d,side] of [['K',60,63,1],['Q',60,56,1],['k',4,7,-1],['q',4,0,-1]]){
  if(rights.includes(sym)&&(b[a]!==6*side||b[d]!==4*side))reject('易位权与王、车位置矛盾。',[a,d])
 }
 if(ep!=='-'){
  const d=ep.charCodeAt(0)-97+(8-Number(ep[1]))*8
  if(ep[1]!==String(t>0?6:3)||b[d]||b[d+8*t]!==-t||b[d-8*t]||half!=='0')
   reject('吃过路兵目标与兵的位置或计数不符。',[d])
 }
 return {k:'chess',...s,fen}
}
export function importFen(text,Engine){
 const p=parseFen(text,Engine)
 inspect(p,Engine)
 return p
}
function royal(p,Engine){
 const {b,t}=p,fen=toFen(p)
 for(const team of [1,-1]){
  const name=team>0?'白':'黑'
  const kings=cells(b,v=>v===team*6)
  if(kings.length!==1)reject(name+'方需要且只能有一个王。',kings)
  const pawns=cells(b,v=>v===team)
  const bad=pawns.filter(i=>i<8||i>=56)
  if(bad.length)reject('兵不能放在第一或第八横线。',bad)
  if(pawns.length>8||b.filter(v=>v*team>0).length>16)reject(name+'方棋子过多。')
  const extra=[2,3,4,5].reduce((n,v)=>n+Math.max(0,b.filter(x=>x===v*team).length-(v===5?1:2)),0)
  if(extra+pawns.length>8)reject(name+'方没有足够的兵升变出这些棋子。')
 }
 const parsed=parseFen(fen,Engine)
 if(parsed.t!==t||parsed.b.join()!==b.join())reject('FEN 与棋盘内容不同。')
 const reverse=new Engine(fen.split(' ')[0]+(t===1?' b':' w')+' - - 0 1')
 if(reverse.in_check())reject('未轮到走的一方正在被将军。检查王的位置或切换先手。',[b.indexOf(-6*t)])
 const c=new Engine(fen)
 if(c.game_over())reject(c.in_checkmate()?'已经将死。请调整局面。':c.in_stalemate()?'已经逼和。请调整局面。':c.insufficient_material()?'子力不足，已是和棋。':'已满足和棋条件。')
 return {state:position(c),fen,info:c.in_check()?'被将军，必须先应将。':'可开始对练。'}
}
function xiang(s,g){
 const {b,t}=s
 for(const team of [1,-1]){
  const name=team===1?'红':'黑'
  for(let p=1;p<=7;p++){
   const a=cells(b,v=>v===team*p)
   if(p===1&&a.length!==1)reject(name+'方需要且只能有一位'+g.sym(team)+'。',a)
   if(a.length>(p===7?5:2))reject(name+'方的'+g.sym(team*p)+'太多。',a)
   const files=new Set()
   for(const i of a){
    const x=i%9,y=team===1?9-Math.floor(i/9):Math.floor(i/9)
    if(p===1&&(x<3||x>5||y>2))reject('将帅不能离开己方九宫。',[i])
    if(p===2&&![3,5,13,21,23].includes(y*9+x))reject('士只能放在九宫四角或中心。',[i])
    if(p===3&&![2,6,18,22,26,38,42].includes(y*9+x))reject('相象须在本方可达的象位上。',[i])
    if(p===7&&y<5){
     if(y<3||x%2||files.has(x))reject('未过河的兵卒只能在原始兵线或前一格，每路一枚。',[i])
     files.add(x)
    }
   }
  }
 }
 const a=b.indexOf(-1),d=b.indexOf(1)
 if(a%9===d%9&&!b.some((v,i)=>v&&i>a&&i<d&&i%9===a%9))reject('将帅照面，请移开一方或在中间挡一子。',[a,d])
 if(g.check(b,-t))reject('未轮到走的一方正被将军，请检查先手。',[b.indexOf(-t)])
 if(!g.legal(s).length)reject('当前方已经无棋可走。')
 s.keys=[b.join(',')+(t===1?'r':'b')]
 return g.check(b,t)?'被将军，必须先应将。':'可开始对练。'
}
export function inspect(input,Engine){
 const p=boardData(input),{k,b,n,t}=p,g=game(k)
 if(k==='chess')return royal(p,Engine)
 const s={...g.make(n),b,t}
 let info='可开始对练。'
 if(k==='xiang')info=xiang(s,g)
 if(k==='go'){
  s.keys=[b.join('')]
  const seen=new Set()
  for(let i=0;i<b.length;i++)if(b[i]&&!seen.has(i)){
   const {cells,libs}=g.chain(s,i)
   if(!libs.size)reject('有一块棋没有气，请提走或留气。',cells)
   cells.forEach(a=>seen.add(a))
  }
 }
 if(k==='five'){
  const dark=b.filter(v=>v===1).length,light=b.filter(v=>v===-1).length
  s.steps=dark+light
  for(let i=0;i<b.length;i++)if(b[i]){
   const end=g.play({...s,t:b[i]},[-1,i])
   if(end.glow)reject('盘面已有五连，请先移开一子。',end.glow)
  }
  if(s.steps===b.length)reject('棋盘已满。')
  if(dark-light!==(t>0?0:1))info='子数与常规轮次不同，按指定先手练习。'
 }
 return {state:s,info}
}
export function taskFor(p,Engine){
 const origin=inspect(p,Engine)
 return {k:p.k,origin,...positionRules(p.k,p.n,Engine)}
}
