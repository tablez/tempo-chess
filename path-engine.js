import {syllabus,red,white,shapes} from './path-data.js?rev=zc12'
import {chess,games,position} from './daily-tasks.js?rev=zc12'
import {square} from './grid.js?rev=zc12'

const index=(x,y,n)=>x+n*y
const idx=s=>index(s.charCodeAt(0)-97,8-Number(s[1]),8)
const xy=i=>'abcdefgh'[i%8]+(8-(i>>3))
const same=(m,a)=>m[0]===a[0]&&m[1]===a[1]
function chessTask(i,j,Engine){
 const game=new Engine()
 game.clear()
 for(const [p,x,y] of white[i][j].split(' '))game.put({type:p.toLowerCase(),color:p===p.toUpperCase()?'w':'b'},x+y)
 const fen=game.fen(),s=position(game)
 const moves=game.moves({verbose:true}).map(m=>[idx(m.from),idx(m.to)])
 function evaluate(m){
  const c=new Engine(fen)
  const a=c.move({from:xy(m[0]),to:xy(m[1])})
  const state=position(c),label=a.san
  const check=c.in_check(),mate=c.in_checkmate()
  const fork=state.b.flatMap((p,d)=>p<0&&[4,6].includes(-p)&&Math.abs((d%8-m[1]%8)*((d>>3)-(m[1]>>3)))===2?[d]:[])
  let ok,reason,marks=[]
  if(i===0){
   ok=a.captured==='q'&&a.piece==='r'
   reason=ok?'白车沿着畅通的直线到达 '+a.to+'，吃掉了黑后。':'黑后还在棋盘上。顺着它所在的横线和竖线寻找白车。'
  }else if(i===1){
   ok=a.piece==='b'&&!a.captured
   reason=ok?'白象在 '+a.to+' 截断车的攻击线，白王已安全。':'这也能解除将军。本题练习用象挡将，试试让白王留在原地。'
  }else if(i===2){
   ok=a.piece==='n'&&check&&fork.length===2
   marks=a.piece==='n'?fork:[]
   reason=ok?'马在 '+a.to+' 同时攻击 '+fork.map(xy).join(' 和 ')+'。黑方必须先应将。':check?'已经将军，但还没有同时攻击车。':marks.length?'马盯住了黑车，但黑王没有被将军。':'看白马落点到两个目标是否都是日字。'
  }else{
   ok=mate
   reason=mate?'黑王没有退路，也无法吃掉受保护的白后。将死！':c.in_stalemate()?'黑王无路可走，但没有受到攻击。这是逼和。':check?'将军了，但黑方还能走 '+c.moves()[0]+'。':'黑王没有受到攻击，先检查后能否直接将军。'
  }
  return {ok,state,reason,label,marks}
 }
 return {s,fen,g:chess,moves,evaluate}
}
function xiangTask(i,j){
 const g=games.xiang,s=g.make()
 s.b.fill(0)
 for(const [p,x,y] of ('kd0 Ke9 '+red[i][j]).split(' ')){
  s.b[index(x.charCodeAt(0)-97,Number(y),9)]=' KABNRCP'.indexOf(p.toUpperCase())*(p===p.toUpperCase()?1:-1)
 }
 s.keys=[s.b.join(',')+'r']
 const moves=g.legal(s)
 function evaluate(m){
  const [a,d]=m,p=s.b[a],victim=-s.b[d],state=g.play(s,m)
  const label=g.label(s,m)
  let ok,reason,marks=[]
  if(i===0){
   ok=p===4&&victim===6
   reason=ok?'马腿通畅，红马走一个日字吃掉了黑砲。':'目标是黑砲。沿日字较长的一边检查第一步有没有被挡住。'
  }else if(i===1){
   ok=p===6&&victim===5
   if(ok){
    const step=Math.sign(d-a)*(d%9===a%9?9:1)
    for(let u=a+step;u!==d;u+=step)if(s.b[u])marks.push(u)
   }
   reason=ok?'圈出的棋子就是炮架。红炮越过它，吃掉同一直线上的黑車。':'炮移动到空点不能越子。吃車时要隔一枚棋子，数一下炮和車之间有几枚。'
  }else if(i===2){
   ok=p===5&&!victim
   reason=ok?'红车切断黑車和帅之间的线路，成功解围。':'已经避开将军。本题练习用车挡将，请让帅留在原处。'
  }else{
   ok=state.end==='将死'
   const reply=g.legal(state)[0]
   reason=ok?(d<9?'一车控制第二横线，另一车在底线将军，黑将进退无路。':'另一种杀法！两车分别封住横线和将所在的直线，黑将退无可退。'):g.check(state.b,state.t)&&reply?'黑方仍能走 '+g.label(state,reply)+'。再检查退路。':'这手没有将死。找一条通往底线的空线。'
  }
  return {state,ok,reason,label,marks}
 }
 return {s,g,moves,evaluate}
}
function diagram(k,i,j,g){
 const go=k==='go',n=go?9:13,s=g.make(n)
 const transform=([a,b])=>{
  const x=+a-4,y=+b-4
  let [u,v]=go?[[x,y],[-y,x],[-x,-y],[y,-x]][j]:
   [[x,y],[y,x],[x,y+x],[-x,y+x]][j]
  if(!go&&i===3&&j>=2){u=j===2?x-y:y-x;v=x+y}
  return index(u+(n>>1)+(j===1?1:0),v+(n>>1)-(j===2?1:0),n)
 }
 shapes[k][i][j].split('|').forEach((list,t)=>{
  for(const p of list.split(' '))s.b[transform(p)]=t?-1:1
 })
 if(go)s.keys=[s.b.join('')]
 else s.steps=s.b.filter(Boolean).length
 return s
}
function groups(s,t){
 const seen=new Set(),result=[]
 s.b.forEach((p,a)=>{
  if(p!==t||seen.has(a))return
  const chain=games.go.chain(s,a)
  chain.cells.forEach(v=>seen.add(v))
  result.push(chain)
 })
 return result
}
function goJudge(s,i){
 const g=games.go,own=groups(s,1),weak=own.find(c=>c.libs.size===1)
 return m=>{
  const d=m[1],state=g.play(s,m),cluster=g.chain(state,d)
  const libs=cluster.libs.size,count=state.taken[0]
  let ok,reason,marks=[]
  if(i===0){
   ok=count>0
   marks=s.b.flatMap((p,a)=>p===-1&&!state.b[a]?[a]:[])
   reason=ok?'填掉最后一口气，提走 '+count+' 颗白子。空圈是刚才白棋的位置。':'白棋仍有气。请沿着白棋相连的边缘找空点，斜角不算。'
  }else if(i===1){
   const air=g.chain(state,weak.cells[0]).libs
   ok=air.size>=3
   marks=[...air]
   reason='被围的黑棋现在有 '+air.size+' 口气。'+(ok?'圈出了所有的气，重复的空点只算一次。':'白棋下一手仍可提走它，先从被围处长出。')
  }else if(i===2){
   const n=own.filter(c=>cluster.cells.includes(c.cells[0])).length
   ok=n>=2
   marks=cluster.cells
   reason='新落的子连到原来的 '+n+' 块黑棋，共有 '+libs+' 口气。'+(ok?'现在它们可以共享这些气。':'还要同时贴住另一块。')
  }else{
   const threats=groups(state,-1).filter(c=>c.libs.size===1)
   ok=threats.length>=2
   marks=[...new Set(threats.flatMap(c=>[...c.libs]))]
   reason='现在有 '+threats.length+' 块白棋只剩一口气。'+(ok?'圈出了它们最后的气。':'找两块白棋共同的气，试试同时威胁两边。')
  }
  return {state,ok,reason,marks,label:square(d,s.n,g.columns)}
 }
}
function threats(s,t,center){
 const n=s.n,result=new Map()
 for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
  const step=dx+n*dy
  for(let a=0;a<s.b.length;a++){
   if(a%n+dx*4>=n||a+4*step<0||a+4*step>=s.b.length)continue
   if(center!==undefined&&(!Number.isInteger((center-a)/step)||(center-a)/step<0||(center-a)/step>4))continue
   let empty=-1,l=0
   for(let j=a;l<5;l++,j+=step){
    if(s.b[j]===t)continue
    if(s.b[j]||empty!==-1)break
    empty=j
   }
   if(l===5&&empty!==-1){
    if(!result.has(step))result.set(step,new Set())
    result.get(step).add(empty)
   }
  }
 }
 return result
}
function fiveJudge(s,i){
 const g=games.five
 return m=>{
  const d=m[1],state=g.play(s,m),label=square(d,s.n)
  const lines=threats(state,i===1?-1:1,i===1?undefined:d)
  const marks=[...new Set([...lines.values()].flatMap(l=>[...l]))]
  let ok,reason
  if(i===0){
   ok=state.win===1
   reason=ok?'连成五子！圈中的棋子已经连成一条直线。':'还没有连成五子。试着把两个方向的黑子一起数进去。'
  }else if(i===1){
   ok=!marks.length
   reason=ok?'白棋已没有一步成五的机会。接下来可以寻找自己的进攻点。':'白棋仍可在 '+marks.map(v=>square(v,s.n)).join('、')+' 一手成五。'
  }else{
   ok=i===2?[...lines.values()].some(v=>v.size>=2):lines.size>=2&&marks.length>=2
   reason='这手在 '+lines.size+' 个方向留下 '+marks.length+' 个成五点。'+(ok?'白只能挡一处，黑下一手在另一处获胜。':i===2?'要让连续四子的两端都留空。':'再看看两条线的交点。')
  }
  return {state,label,ok,reason,marks:i?marks:[]}
 }
}
function stonesTask(k,i,j){
 const g=games[k],s=diagram(k,i,j,g)
 const evaluate=k==='go'?goJudge(s,i):fiveJudge(s,i)
 return {s,g,evaluate,moves:g.legal(s).filter(m=>m[1]>=0)}
}
export function exercise(k,i,j,Engine){
 const task=k==='chess'?chessTask(i,j,Engine):k==='xiang'?xiangTask(i,j):stonesTask(k,i,j)
 const answer=(k==='xiang'&&i===3?task.moves.filter(m=>m[1]<9):task.moves).find(m=>task.evaluate(m).ok)
 if(!answer)throw Error('请检查训练题 '+[k,i,j])
 return {...task,answer,meta:syllabus[k][i],resolve:m=>task.moves.find(v=>same(m,v))}
}
