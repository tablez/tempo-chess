import {topic,boardCard,due} from './lab-store.js?rev=zc11'

const uci=m=>m.from+m.to+(m.promotion||'')
const parts=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
const usable=r=>r?.grade>0&&r.source.startsWith('Stockfish')
function reason(m){
 if(!m)return '对方没有可走的应手。'
 if(m.san.endsWith('#'))return '将死对方。'
 if(m.san.endsWith('+'))return '将军，观察对方能否一边应将一边反击。'
 if(m.san.startsWith('O-O'))return '易位，保护王并让车参与进攻。'
 if(m.captured)return '吃子，先核对对方所有的回吃手段。'
 return '比较落子前后控制的格子和对手的直接威胁。'
}
// Keep scores in the mover's perspective, just like the single-game review.
function chessTurn(c,fen,before,after,move,i,Engine){
 if(!usable(before)||!usable(after))return null
 const first=before.choices[0]
 if(first.pv[0]===uci(move)||Math.abs(before.cp)>99000&&Math.abs(after.cp)>99000)return false
 const loss=Math.max(0,before.cp+after.cp)
 if(loss<40)return false
 // An already accepted near-equal alternative must not become a "mistake" drill.
 if(before.choices.slice(0,3).some(x=>x.pv[0]===uci(move)&&(x.cp===first.cp||Math.abs(first.cp)<99000&&first.cp-x.cp<=30)))return false
 const lines=before.choices.slice(0,3).map(x=>{
  const test=new Engine(fen),m=test.move(parts(x.pv[0]))
  const reply=x.pv[1]&&test.move(parts(x.pv[1]))
  return {path:x.pv.slice(0,8),value:x.cp,why:reason(m)+(reply?' 关注对方的 '+reply.san+'。':'')}
 })
 const path=after.choices[0]?.pv||[],reply=path.length?new Engine(c.fen()).move(parts(path[0])):null
 const real={path:[uci(move),...path.slice(0,7)],why:reply?'对方可走 '+reply.san+'。'+reason(reply):'对局结束。'}
 const theme=topic('chess',(after.cp>99000||before.cp>99000?'杀棋':'')+lines[0].why,i)
 return {theme,lines,real,loss,source:before.source}
}
// Run inside the rules worker. Transfer one move list per game, not one full prefix per item.
export function extract(k,n,raw,rows,g){
 const chess=k==='chess',moves=[],items=[],checked=[0,0],skipped=[0,0]
 if(!chess&&!(g.sizes||[9]).includes(n))throw Error('尺寸异常')
 let state=chess?new g():g.make(n)
 for(let j=0;j<raw.length;j++){
  const m=raw[j],i=j+1,side=j%2
  let position,card
  if(chess){
   if(state.game_over()||typeof m!=='string'||m.length>12)throw Error('无效棋谱')
   const fen=state.fen(),actual=state.move(m)
   if(!actual)throw Error('无效棋谱')
   moves.push(uci(actual))
   position=fen.split(' ').slice(0,4).join(' ')
   const post=state.game_over()?{cp:state.in_checkmate()?-100000:0,grade:3,source:'Stockfish'}:rows[i]
   card=chessTurn(state,fen,rows[j],post,actual,i,g)
  }else{
   if(!Array.isArray(m)||m.length!==2||!m.every(Number.isInteger)||state.win!==undefined)throw Error('无效棋谱')
   if(m[0]===-2&&m[1]===-2&&i===raw.length)break
   if(g.valid?!g.valid(state,m):!g.legal(state).some(x=>String(x)===String(m)))throw Error('无效着法')
   const r=rows[i]
   const good=r&&!r.light&&r.rows.length&&Number.isFinite(r.loss)&&r.loss<1e9&&r.rows.every(v=>Math.abs(v.v)<1e9)
   card=good?false:null
   if(good&&r.loss>=g.scale&&String(r.rows[0].m)!==String(m)){
    // boardCard only needs the candidate and played lines here.
    const {lines,real,loss,source}=boardCard(k,{moves:[m],n},1,r)
    card={theme:topic(k,lines[0].why,i),lines,real,loss,source}
    position=[n,state.t,state.pass||0,state.b.join(',')].join('|')
   }
   moves.push(m)
   state=g.play(state,m)
  }
  if(card===null)skipped[side]++
  else checked[side]++
  if(card)items.push({position,side,i,...card})
 }
 return {moves,items,checked,skipped}
}
export function materialize(row){
 const {report,i,theme,lines,real,loss,source}=row
 const {k,n,title,moves}=report
 return {k,n,title,moves:moves.slice(0,i),played:moves.slice(i-1,i+7),theme,lines,real,loss,source}
}
const rank=c=>!c||!c.rounds?1:!c.streak?0:due(c)?2:3
export function groupReports(reports,cards,scope){
 const history=new Map(cards.map(c=>[JSON.stringify([c.n,c.moves]),c]))
 const byPosition=new Map()
 let checked=0,skipped=0,raw=0
 for(const report of reports){
  const sides=scope==='mine'?[report.side]:scope==='both'?[0,1]:[Number(scope)]
  for(const s of sides){checked+=report.checked[s];skipped+=report.skipped[s]}
  for(const item of report.items){
   if(!sides.includes(item.side))continue
   raw++
   const {position,i}=item
   const stored=history.size?history.get(JSON.stringify([report.n,report.moves.slice(0,i)])):null
   const old=byPosition.get(position)
   const sources=old?.sources||new Set()
   sources.add(report.sequence??report.id)
   if(!old||stored&&!old.stored)byPosition.set(position,{...item,report,stored,sources})
  }
 }
 const list=[...byPosition.values()]
 const themes=[...new Set(list.map(x=>x.theme))].map(name=>{
  const rows=list.filter(x=>x.theme===name)
  return {name,count:rows.length,todo:rows.filter(x=>rank(x.stored)!==3).length,games:new Set(rows.flatMap(x=>[...x.sources])).size}
 }).sort((a,b)=>b.games-a.games||b.todo-a.todo||b.count-a.count)
 return {list,themes,checked,skipped,raw}
}
// Prioritise unsuccessful attempts, then unseen positions. Rotate source games.
export function plan(list){
 const pool=list.slice().sort((a,b)=>rank(a.stored)-rank(b.stored)||b.loss-a.loss)
 const buckets=new Map()
 for(const x of pool){
  const group=x.report.id
  if(!buckets.has(group))buckets.set(group,[])
  buckets.get(group).push(x)
 }
 const order=[]
 for(const level of [0,1,2,3]){
  const sets=[...buckets.values()].map(group=>group.filter(x=>rank(x.stored)===level))
  for(let i=0;sets.some(s=>s[i]);i++)for(const s of sets)if(s[i])order.push(s[i])
 }
 return order
}
