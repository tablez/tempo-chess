import {same} from './lab-position.js?rev=zc12'
import {square} from './grid.js?rev=zc12'

export const limit=800
const xy=i=>'abcdefgh'[i%8]+(8-(i>>3))
export const rawStep=f=>f.fen?xy(f.move[0])+xy(f.move[1])+(f.move[2]||''):f.move
export function simulation(task,card,Engine){
 const {k,g,origin}=task
 const side=t=>g.names[t===1?0:1]
 const key=c=>c.fen().split(' ').slice(0,4).join(' ')
 // FENs alone don't remember the repetitions that preceded a saved position.
 const prior=new Map()
 if(k==='chess'){
  const c=new Engine()
  for(const u of card.moves.slice(0,-1)){
   const id=key(c)
   prior.set(id,(prior.get(id)||0)+1)
   if(!c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}))throw Error('无法还原前序着法')
  }
 }
 function entry(frame,parent){
  const {state:s}=frame
  let win=s.win,reason=s.end||'',check=false,id=''
  if(k==='chess'){
   const c=new Engine(frame.fen)
   id=key(c)
   let count=1+(prior.get(id)||0)
   for(let prev=parent;prev;prev=prev.parent)if(id===prev.id)count++
   if(c.in_checkmate()){win=-s.t;reason='将死'}
   else if(c.in_draw()||count>=3){
    win=0
    reason=count>=3?'三次重复':c.in_stalemate()?'逼和':c.insufficient_material()?'子力不足':'五十回合规则'
   }
   check=c.in_check()
  }else if(k==='xiang')check=g.check(s.b,s.t)
  else if(k==='five'&&win!==undefined)reason=win?'连成五子':'棋盘已满'
  const depth=parent?parent.depth+1:0
  const end=win!==undefined
  const limited=!end&&depth===limit
  return {...frame,parent,id,depth,win,reason,check,end:end||limited,limited}
 }
 const root=entry(origin,null)
 function play(f,raw){
  if(f.end)return null
  const next=task.next(f,raw)
  return next&&entry(next,f)
 }
 function restore(raw){
  if(!Array.isArray(raw)||raw.length>limit)throw Error('手数无效')
  const line=[root]
  for(const v of raw){
   const frame=play(line.at(-1),v)
   if(!frame)throw Error('无法续走')
   line.push(frame)
  }
  return line
 }
 function material(s){
  const value=k==='chess'?[0,1,3,3,5,9,0]:[0,0,2,2,4,9,4.5,1]
  return s.b.reduce((sum,v)=>sum+Math.sign(v)*value[Math.abs(v)],0)
 }
 function note(f,player){
  const {state:s,move,win,reason}=f
  if(f.limited)return '已达 800 手练习上限。可以回到任意一步改走。'
  if(win!==undefined)return k==='go'?reason+'。按盘面估算，未判死子。':reason+' · '+(!win?'和棋':side(win)+'胜')
  if(k==='five'){
   const wins=t=>{
    const v={...s,t}
    return g.legal(v).filter(m=>g.play(v,m).win===t).map(m=>square(m[1],s.n,g.columns))
   }
   const own=wins(s.t)
   if(own.length)return side(s.t)+'可在 '+own.slice(0,3).join('、')+' 直接成五。'
   const threats=wins(-s.t)
   if(threats.length>1)return side(-s.t)+'已有 '+threats.slice(0,3).join('、')+' 等多个成五点，单手无法全挡。'
   if(threats.length)return '必须封住 '+threats[0]+'，否则'+side(-s.t)+'下一手可成五。'
   return '双方暂无一步成五点。找能同时延伸两个方向的交叉点。'
  }
  if(k==='go'){
   const summary='提子　黑 '+s.taken[0]+' · 白 '+s.taken[1]
   if(s.pass)return '对方已停着，再停一手将按盘面数子。'+summary
   if(!move||move[1]<0)return summary
   const h=g.chain(s,move[1])
   return '新落子所在棋块共 '+h.cells.length+' 子、'+h.libs.size+' 口气。'+(h.libs.size===1?'仅剩 '+square([...h.libs][0],s.n,g.columns)+' 一气。':summary)
  }
  const net=player*(material(s)-material(origin.state))
  const tag=net?'自原题起子力约净'+(net>0?'赚':'亏')+' '+Math.abs(net)+(k==='chess'?' 兵。':' 分。'):'与原题相比，子力差基本不变。'
  if(f.check)return side(s.t)+'正被将军，有 '+task.legal(f).length+' 种应将。'+tag
  if(!f.parent)return '先检查将军、吃子和直接威胁，再决定走法。'
  const taken=f.parent.state.b[f.move[1]]
  const text=k==='chess'?f.label.includes('x')?'发生了吃子，注意能否回吃。':'':taken?'刚吃掉'+g.sym(taken)+'，留意回吃。':''
  return text+tag
 }
 function difference(a,b){
  const stop=Math.min(a.length,b.length)
  for(let i=1;i<stop;i++)if(!same(a[i].move,b[i].move))
   return '第 '+(card.moves.length+i-1)+' 手分岔　'+a[i].label+' / '+b[i].label
  return '前 '+(stop-1)+' 手相同'
 }
 return {root,side,play,restore,note,difference}
}
