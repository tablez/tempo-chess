import {chess,position,games} from './daily-tasks.js?rev=zc12'
import {square} from './grid.js?rev=zc12'
import {sets} from './tactic-set.js?rev=zc25'

const index=t=>t.charCodeAt(0)-97+8*(8-Number(t[1]))
const str=i=>'abcdefgh'[i%8]+(8-(i>>3))
const same=(a,b)=>a[0]===b?.[0]&&a[1]===b?.[1]
const first=(items,branch)=>items[branch?items.length-1:0]

function start(k,setup,Engine){
 if(k==='chess'){
  const c=new Engine()
  c.clear()
  for(const [p,x,y] of setup.split(' '))c.put({type:p.toLowerCase(),color:p===p.toUpperCase()?'w':'b'},x+y)
  return {...position(c),fen:c.fen()}
 }
 const s=games[k].make(k==='five'?13:9)
 s.b.fill(0)
 if(k==='xiang'){
  for(const [p,x,y] of setup.split(' '))s.b[x.charCodeAt(0)-97+9*y]=' KABNRCP'.indexOf(p.toUpperCase())*(p===p.toUpperCase()?1:-1)
  s.keys=[s.b.join(',')+'r']
 }else{
  setup.split('|').forEach((list,i)=>list.split(' ').forEach(([x,y])=>s.b[+x+y*s.n]=i?-1:1))
  if(k==='go')s.keys=[s.b.join('')]
  else s.steps=s.b.filter(Boolean).length
 }
 return s
}

export function lesson(k,id,branch,Engine){
 const card=sets[k][id],g=k==='chess'?chess:games[k],limit=card.tips.length
 const at=i=>square(i,k==='five'?13:9,g.columns)
 function options(s){
  if(k==='chess')return new Engine(s.fen).moves({verbose:true}).map(m=>({m:[index(m.from),index(m.to)],label:m.san}))
  return g.legal(s).filter(m=>m[1]>=0).map(m=>({m,label:g.stones?at(m[1]):g.label(s,m)}))
 }
 function play(s,{m}){
  if(k!=='chess')return g.play(s,m)
  const c=new Engine(s.fen)
  if(!c.move({from:str(m[0]),to:str(m[1])}))throw Error('走法无效')
  return {...position(c),fen:c.fen(),end:c.in_checkmate()?'将死':c.in_stalemate()?'逼和':''}
 }
 function royal(s,a,after,step){
  const check=k==='chess'?/[+#]$/.test(a.label):g.check(after.b,-1)
  if(id===0){
   const knight=k==='chess'?2:4,rook=k==='chess'?4:5
   if(step)return s.b[a.m[0]]===knight&&s.b[a.m[1]]===-rook?{won:true}:{why:'还没用马吃掉车。留意车的位置，别急着继续将军。'}
   if(!check||s.b[a.m[0]]!==knight)return {why:'先用马将军。给对手一手自由走棋的机会，车就能逃。'}
   if(a.label!==card.steps[0])return {why:'确实将军了，但马没有同时攻击车。再看另一侧的日字。'}
  }
  if(after.end==='将死')return {won:true}
  if(after.end)return {why:'这步会造成'+after.end+'，没有将死对方。'}
  if(!check)return {why:'这步没有将军。想一想，哪条攻击线可以直接威胁对方？'}
  const replies=options(after)
  if(a.label!==card.steps[step])return {why:'将军后对手还能走 '+replies[0].label+'。这条线无法在规定步数内连续将死。',example:step===limit-1?replies[0]:null}
  const reply=replies.length===1?replies[0]:replies.find(x=>x.label===card.defend[branch])
  if(!reply)throw Error('缺少应将')
  return {reply}
 }
 const liberty=(s,i)=>[...g.chain(s,i).libs]
 function surround(s,a,after,step){
  const count=after.taken[0],last=limit-1
  if(count&&step===last)return {won:true}
  const air=card.targets.map(i=>liberty(after,i))
  if(step===last){
   const alive=air.find(l=>l.length===1)
   return {why:alive?'没有提子。白还可以从 '+at(alive[0])+' 逃出去。':'白棋还留有气，检查另一块。'}
  }
  if(step===last-2){
   if(air[0].length!==1)return {why:'C6 白棋还有 '+air[0].length+' 口气，无法迫使它长出。'}
   const reply=options(after).find(x=>x.m[1]===air[0][0])
   if(reply){
    const next=play(after,reply),[u,v]=card.targets.map(i=>liberty(next,i))
    if(u.length===2&&v.length===2&&u.some(x=>v.includes(x)))return {reply}
   }
   return {why:'打吃的方向反了。白棋长出后，没法同时威胁两边。',example:reply}
  }
  if(air.some(v=>v.length!==1))return {why:'两块白棋分别还有 '+air[0].length+' 和 '+air[1].length+' 口气。试着同时压到一气。'}
  const escape=air[branch][0],reply=options(after).find(x=>x.m[1]===escape)
  if(!reply||air[0][0]===air[1][0])return {why:'找两块棋各自需要逃跑的出口。'}
  return {reply}
 }
 const wins=(s,t)=>g.legal(s).filter(m=>g.play({...s,t},m).win===t)
 function attack(s,a,after,step){
  if(after.win===1)return {won:true}
  if(step===limit-1)return {why:'还没有连成五子。沿被堵住的四子检查另一端。'}
  const threat=wins(after,1),counter=wins(after,-1)
  if(counter.length)return {why:'白棋可以先在 '+at(counter[0][1])+' 成五。'}
  if(!threat.length)return {why:'白棋没有必须防守的点。找下一手就能连成五子的走法。'}
  const m=first(threat,branch),reply={m,label:at(m[1])}
  if(threat.length>=2)return {reply}
  if(step===limit-3){
   const next=play(after,reply)
   if(g.legal(next).some(v=>{
    const future=g.play(next,v)
    return wins(future,1).length>=2&&!wins(future,-1).length
   }))return {reply}
  }
  return {why:'只留下一个成五点。白挡在 '+reply.label+' 后，不能按要求完成五连。',example:reply}
 }
 // Reconstruct even a resumed puzzle from the original legal position.
 function stage(s,step){
  const moves=options(s),cache=new Map()
  function judge(m){
   const a=moves.find(v=>same(m,v.m))
   if(!a)return null
   if(cache.has(a))return cache.get(a)
   const after=play(s,a)
   const outcome=(!g.stones?royal:k==='go'?surround:attack)(s,a,after,step)
   const row={...a,after,...outcome}
   if(row.reply)row.next=play(after,row.reply)
   if(row.example)row.escape=play(after,row.example)
   cache.set(a,row)
   return row
  }
  function guide(){
   if(!g.stones&&step<limit-1)return judge(moves.find(a=>a.label===card.steps[step]).m)
   for(const a of moves){
    const row=judge(a.m)
    if(row.won||row.reply)return row
   }
   throw Error('没有后续走法')
  }
  return {s,moves,step,judge,guide}
 }
 const initial=stage(start(k,card.setup,Engine),0)
 return {k,g,id,branch,card,limit,initial,stage}
}
