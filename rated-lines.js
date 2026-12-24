// The rated player has already finished. Only the review owns these workers.
import {boardCard,topic} from './lab-store.js?rev=zc11'
import {same,prepare} from './lab-position.js?rev=zc19'
import {square} from './grid.js?rev=zc12'

// Use actual captures in the line, not the engine score, to explain material.
const unit={p:1,b:3,n:3,r:5,q:9,k:0}
function exchange(fen,path){
 const c=new Chess(fen),side=c.turn()
 let delta=0,count=0
 for(const raw of path.slice(0,4)){
  const m=c.move(parse(raw))
  if(!m)break
  if(m.san.endsWith('#'))return m.color===side?'走到 '+m.san+' 可将死。':'对手可走 '+m.san+' 将死。'
  count++
  const change=(unit[m.captured]||0)+(m.promotion?unit[m.promotion]-1:0)
  delta+=m.color===side?change:-change
 }
 return delta?'这条变化前 '+count+' 手净'+(delta>0?'得':'失')+'约 '+Math.abs(delta)+' 兵的子力。':''
}
const uci=m=>m.from+m.to+(m.promotion||'')
const parse=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
const pieces={k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'}
const describe=m=>m.san.endsWith('#')?'这手直接将死。':m.san.startsWith('O-O')?'王车易位，让车进入中路。':
 m.promotion?'兵升变为'+pieces[m.promotion]+'。':pieces[m.piece]+'从 '+m.from+(m.captured?' 吃掉 '+m.to+' 的'+pieces[m.captured]:' 到 '+m.to)+(m.san.endsWith('+')?'，将军。':'。')
function chessLine(fen,path,value){
 const g=new Chess(fen),line={path:[],value,why:''}
 for(const raw of path.slice(0,8)){
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(raw)||g.game_over())break
  const m=g.move(parse(raw))
  if(!m)break
  if(!line.path.length)line.why=describe(m)
  line.path.push(uci(m))
 }
 return line
}
export function reader(k){
 const intl=k==='chess'
 let worker,pending,ready=false,stopped=false
 function stop(){
  stopped=true
  pending?.()
  worker?.terminate()
 }
 function request(state,actual){
  return new Promise((resolve,reject)=>{
   if(stopped)return reject(Error('cancelled'))
   worker??=new Worker(intl?'stockfish.js':'think.js?rev=zc11')
   const timer=setTimeout(fail,12000)
   function finish(){
    clearTimeout(timer);pending=null
    worker.onmessage=worker.onerror=null
   }
   function fail(e){
    e?.preventDefault?.();finish();worker.terminate();worker=null;ready=false
    reject(Error('本机分析中断'))
   }
   function done(data){finish();resolve(data)}
   worker.onerror=pending=fail
   if(!intl){
    worker.onmessage=({data})=>data.rows?.length?done(data):fail()
    worker.postMessage({k,s:state,l:1,actual})
    return
   }
   const results=new Map()
   function run(){
    worker.postMessage('position fen '+state)
    worker.postMessage('go depth 9 movetime 240')
   }
   worker.onmessage=({data})=>{
    if(typeof data!=='string')return
    if(data==='readyok'){ready=true;run();return}
    const m=data.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
    if(m){
     const value=m[3]==='cp'?Number(m[4]):Math.sign(+m[4])*(100000-Math.abs(+m[4]))
     const lines=results.get(+m[1])||[]
     lines[+m[2]-1]={path:m[5].trim().split(/\s+/),value}
     results.set(+m[1],lines)
    }
    if(data.startsWith('bestmove')){
     const best=[...results].map(([depth,x])=>({depth,lines:x.filter(v=>v.path.length)}))
      .sort((a,b)=>b.lines.length-a.lines.length||b.depth-a.depth)[0]
     if(!best?.lines.length)return fail()
     best.lines=best.lines.map(x=>chessLine(state,x.path,x.value)).filter(x=>x.path.length)
     if(!best.lines.length)return fail()
     done(best)
    }
   }
   if(ready)run()
   else for(const cmd of ['uci','setoption name MultiPV value 3','isready'])worker.postMessage(cmd)
  })
 }
 async function tryLine({task,card},raw){
  const match=task.match(raw)
  if(match>0)return task.lines[match]
  if(same(raw,card.moves.at(-1)))return task.lines[0]
  const f=task.next(task.origin,raw),path=[raw]
  if(task.legal(f).length){
   const data=await request(intl?f.fen:f.state,null)
   path.push(...(intl?data.lines[0].path:data.rows[0].pv).slice(0,5))
  }
  return task.variation({path})
 }
 return {request,stop,tryLine}
}
function winning(g,s,t){
 const pos={...s,t}
 return g.legal(pos).filter(m=>g.play(pos,m).win===t).map(m=>m[1])
}
// Replay the actual reply after the recommended move. Claim a defence only
// when it survives that exact continuation on a legal board.
function counterplay(k,task,card){
 const actual=task.played?.frames[2],first=task.lines[1].frames[1]
 if(!actual||!first||same(card.real.path[0],card.lines[0].path[0]))return ''
 const test=task.next(first,card.played[1])
 const label=actual.label
 if(k==='chess'&&label.endsWith('#')){
  if(!test)return '改走 '+first.label+' 后，实战中的 '+label+' 已不合法。'
  const c=new Chess(test.fen)
  if(!c.in_check())return '改走 '+first.label+' 后，同样的 '+test.label+' 无法将军。'
  const escapes=c.moves()
  if(escapes.length)return '若仍走 '+test.label+'，可以用 '+escapes.slice(0,3).join('、')+' 应将。'
 }
 if(k==='five'&&actual.state.win===actual.state.b[actual.move[1]]){
  if(!test&&first.move[1]===actual.move[1])return '占住 '+label+'，对手就不能在这里成五。'
 }
 if(k==='xiang'&&actual.state.win===-task.origin.state.t){
  if(first.state.win!==undefined)return ''
  if(!test)return '如果改走 '+first.label+'，对方就不能再走实战中的 '+label+'。'
  if(test.state.win===undefined)return '对方若仍走 '+test.label+'，还有 '+task.g.legal(test.state).length+' 种合法回应。'
 }
 if(k==='go'){
  const side=task.origin.state.t===1?1:0
  const loss=actual.state.taken[side]-task.played.frames[1].state.taken[side]
  if(loss>0&&first.state.win===undefined){
   if(!test)return '对手原先在 '+label+' 提走 '+loss+' 子，改走后已不能在该点落子。'
   const now=test.state.taken[side]-first.state.taken[side]
   if(now<loss)return '若对方仍在 '+label+' 落子，这一手会比实战少提 '+(loss-now)+' 子。'
  }
 }
 return ''
}
export function reviewModel(k,r,frames,g){
 const intl=k==='chess',history=intl?frames.slice(1).map((f,i)=>uci(new Chess(frames[i].fen).move(f.label))):r.moves
 const turns=[]
 for(let j=r.side+1;j<frames.length;j+=2){
  if(!frames[j].end&&frames[j].move[1]>=0)turns.push(j)
 }
 const notes=new Map(),results=new Map()
 async function chessCard(j,read){
  const fen=frames[j-1].fen,actual=history[j-1]
  const {lines,depth}=await read(fen)
  if(lines.length<2)return null
  const match=lines.find(x=>x.path[0]===actual)
  const response=match?null:(await read(frames[j].fen)).lines[0]
  const real=match||chessLine(fen,[actual,...response.path],-response.value)
  const loss=Math.max(0,lines[0].value-real.value)
  const material=exchange(fen,real.path)
  const theme=topic(k,(Math.abs(real.value)>99000||Math.abs(lines[0].value)>99000?'杀棋':material?'交换':'')+lines[0].why,j)
  return {k,n:8,moves:history.slice(0,j),played:history.slice(j-1,j+7),real,lines,loss,theme,source:'Stockfish 10 · 深度 '+depth}
 }
 async function inspect(j,read){
  const before=frames[j-1].s,actual=r.moves[j-1],label=frames[j].label
  const note={j,label,priority:0}
  let card,emergency=''
  if(k==='five'){
   const own=winning(g,before,before.t),opp=winning(g,before,-before.t)
   const points=ids=>ids.map(i=>square(i,before.n,g.columns)).join('、')
   if(!own.length&&opp.length>1)return {...note,skip:'对手在 '+points(opp)+' 均可成五，你没有一步胜点。单手已挡不住，向前检查。'}
   if(own.length)emergency='你可在 '+points(own)+' 直接成五。'
   else if(opp.length&&actual[1]!==opp[0])emergency='必须封住 '+points(opp)+'，否则对方下一手就能成五。'
  }
  if(intl)card=await chessCard(j,read)
  else{
   const best=await read(before,actual)
   if(best.real&&best.rows.length>=2)card=boardCard(k,{moves:r.moves,n:before.n},j,best)
  }
  if(!card)return {...note,skip:'没有两种可比较的候选，保留原局供回看。'}
  const task=prepare(card,intl?Chess:null)
  const real=task.lines[0],best=task.lines[1],reply=real.frames[2],first=best.frames[1]
  const delta=card.loss/(intl?100:g.scale)
  const equal=task.accepted(card.moves.at(-1))
  const priority=equal?0:emergency?1e7:delta
  const risk=real.effect||card.real.why
  const reason=emergency||(
   intl&&reply?.label.endsWith('#')?'原手后对手可以 '+reply.label+' 将死。':
   intl&&reply?.label.includes('x')?'原手后要注意对手的 '+reply.label+'，再核对能否回吃。':
   k==='xiang'&&reply?.state.win===-before.t?'原手后对方可用 '+reply.label+' 结束对局。':
   k==='go'&&reply&&reply.state.b[actual[1]]===0?'原手后对手可在 '+reply.label+' 提掉刚走的棋子。':risk)
  const lost=intl&&best.value< -99000||k==='xiang'&&best.value< -80000
  const advice=lost?'本机候选仍处于败势，宜回看更早的选择。':equal?'实战与本机首选相同或接近。':reason
  const trial=best.frames.slice(1,3).map(f=>f.move.filter(v=>v!==''))
  const preview=line=>line.frames.slice(1,5).map(f=>f.label).join(' → ')
  note.original=preview(real);note.suggested=preview(best)
  if(intl){
   if(!reply?.label.endsWith('#'))note.impact=exchange(frames[j-1].fen,real.path)
   note.improvement=exchange(frames[j-1].fen,best.path)
  }else if(k==='go'){
   note.improvement=best.effect
  }else if(k==='xiang'&&reply){
   const taken=real.frames[1].state.b[reply.move[1]]
   if(taken)note.impact='对方走 '+reply.label+' 可吃掉你的'+g.sym(taken)+'。'
  }
  note.counter=counterplay(k,task,card)
  if(note.counter)note.improvement=note.counter
  if(k==='five'&&emergency)card.theme=emergency.includes('封住')?'防守要点':'连续进攻'
  return {...note,card,priority:lost?0:priority,advice,best:first.label,trial,equal,lost}
 }
 return {k,r,turns,notes,results,inspect}
}
