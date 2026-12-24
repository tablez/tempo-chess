import {taskFor} from './compose-model.js?rev=zc28'
import {simulation,rawStep} from './duel-model.js?rev=zc23'
import {same} from './lab-position.js?rev=zc28'
import {square} from './grid.js?rev=zc12'
export {rawStep}
export function challenge(card,Engine){
 const {k,setup,black,white,limit,plan}=card,n=k==='chess'?8:k==='five'?13:9
 const b=Array(k==='xiang'?90:n*n).fill(0)
 if(setup)for(const token of setup.split(' ')){
  const [p,i]=token.split(':').map(Number)
  b[i]=p
 }else{
  for(const i of black)b[i]=1
  for(const i of white)b[i]=-1
 }
 const task=taskFor({k,n,b,t:1},Engine),{g,legal}=task
 const {root,play}=simulation(task,{moves:[]},Engine)
 const point=i=>square(i,n,g.columns)
 const group=f=>k==='go'&&f.state.b[white[0]]===-1?g.chain(f.state,white[0]):null
 const who=g.names[0].replace('方','')
 const goal='执'+who+'，'+limit+' 步内'+({chess:'将死黑王',xiang:'将死或困毙黑将',five:'连成五子',go:'提掉标记的白棋'})[k]+'。'
 function verdict(f){
  if(k==='go'?!group(f):f.win===1)return {win:true,reason:k==='go'?'成功提子':f.reason}
  if(f.end)return {win:false,reason:(f.win===0?'和棋 · ':'对手获胜 · ')+f.reason}
  if(f.depth>=2*limit-1)return {win:false,reason:'步数已用完'}
 }
 function restore(raw){
  if(!Array.isArray(raw)||raw.length>2*limit-1)throw Error('棋谱长度异常')
  const line=[root]
  for(const m of raw){
   const f=line.at(-1)
   if(verdict(f)||k==='go'&&f.state.t===1&&m?.[1]===-1)throw Error('已结束或无效的落子')
   const next=play(f,m)
   if(!next||!same(rawStep(next),m))throw Error('无效走法')
   line.push(next)
  }
  return line
 }
 // A continuation is a teaching example only if the player has followed the plan.
 function demo(f){
  if(f.state.t!==1||verdict(f))return null
  const s=f.state
  if(k==='five')for(let i=0;i<s.b.length;i++){
   if(!s.b[i]&&g.play(s,[-1,i]).win===1)return [-1,i]
  }
  if(k==='go'){
   const {libs}=group(f)
   if(libs.size===1)return [-1,[...libs][0]]
  }
  const entry=plan[f.depth/2]
  if(g.stones)return [-1,entry]
  if(Array.isArray(entry)||typeof entry==='string')return entry
  return entry[String(rawStep(f))]??entry['*']
 }
 function standard(line){
  for(let j=1;j<line.length;j+=2)if(!same(demo(line[j-1]),rawStep(line[j])))return false
  return true
 }
 // The normal Go opponent optimises the whole board. In a capture problem
 // prefer a defence that saves this particular chain, even at a local cost.
 function defendGroup(f,proposal){
  if(k!=='go')return proposal
  const front=group(f)
  let best=proposal,score=-Infinity
  for(const opt of legal(f)){
   const i=opt.move[1],after=g.play(f.state,opt.move),target=g.chain(after,white[0])
   const distance=Math.min(...front.cells.map(a=>Math.abs(a%n-i%n)+Math.abs((a/n|0)-(i/n|0))))
   const value=target.libs.size*1000+(target.cells.length>front.cells.length?100:0)+
    (i===proposal.move[1]?10:0)+(i<0?0:1/(1+distance))
   if(value>score){score=value;best=opt}
  }
  return best
 }
 function note(f){
  const s=f.state,v=verdict(f)
  if(v?.win)return k==='go'?'目标白棋已被提走。本局共提 '+s.taken[0]+' 子。':k==='five'?'最后一子连通了整条线。看一看对手上一步挡住了哪边。':v.reason+'。对手已经没有合法应手。'
  if(v&&f.end)return v.reason+'。回看对手最后的威胁，尝试提前防守。'
  if(k==='go'){
   const {cells,libs}=group(f)
   return '目标 '+cells.length+' 子 · '+libs.size+' 口气。'+(libs.size<=4?'气在 '+[...libs].map(point).join('、')+'。':'先封住连向外面的出口。')
  }
  if(k==='five'){
   const wins=t=>g.legal(s).filter(m=>g.play({...s,t},m).win===t).map(m=>point(m[1]))
   const a=wins(1),d=wins(-1)
   return [a.length?'黑棋成五点 '+a.join('、'):'',d.length?'白棋成五点 '+d.join('、'):''].filter(Boolean).join('。')||'目前双方都不能一步成五。观察能同时威胁两条线的交点。'
  }
  const side=g.names[s.t===1?0:1]
  return (f.check?side+'正被将军。':side+'没有被将军。')+side+'有 '+legal(f).length+' 种合法应手。'
 }
 return {k,g,goal,root,legal,play,group,restore,verdict,standard,demo,note,defendGroup}
}
