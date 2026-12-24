import {adj} from './mine-turn.js?rev=zc24'

const count=xs=>xs.filter(Boolean).length
const at=(s,i)=>'第 '+(Math.floor(i/s.n)+1)+' 行 '+(i%s.n+1)+' 列'
const digits=[1,2,3,4,5,6,7,8,9]
const coord=i=>'ABCDEFGHI'[i/9|0]+(i%9+1)
const box=i=>3*Math.floor(i/27)+Math.floor(i%9/3)
const peer=(i,j)=>i!==j&&(i%9===j%9||(i/9|0)===(j/9|0)||box(i)===box(j))
const peers=Array.from({length:81},(_,i)=>Array.from({length:81},(_,j)=>j).filter(j=>peer(i,j)))
const options=(b,i)=>digits.filter(x=>!peers[i].some(j=>b[j]===x))
function sudoku(before,after,v){
 const pos=after.b.findIndex((x,i)=>before.b[i]!==x)
 const i=pos<0?v[1][0]:pos,x=after.b[i],old=before.b[i]
 const name=coord(i),undo=v[0]<0?'撤销 · ':''
 const possible=options(before.b,i)
 const clue=possible.length?'当时可填 '+possible.join('、')+'。':'当时没有候选，请先检查同行、同列和同宫。'
 if(pos<0)return {i,title:undo+name+' · 笔记变化',text:'当前笔记 '+(after.notes[i].join('、')||'已清空')+'。'+clue,kind:'笔记'}
 if(!x)return {i,title:undo+name+' 擦除 '+old,text:clue+(old===after.answer[i]?'原数字与终盘一致。':'原数字和终盘不同。'),kind:'擦除'}
 const title=undo+name+(old?' 将 '+old+' 改为 ':' 填入 ')+x
 if(x!==after.answer[i]){
  const j=peers[i].find(j=>before.b[j]===x)
  const why=j!==undefined?'与 '+coord(j)+' 的 '+x+' 重复。': '当时没有直接重复，但和终盘不符。'
  return {i,title,text:why+clue+'终盘这里是 '+after.answer[i]+'。',kind:'填错',focus:4,other:j}
 }
 if(old)return {i,title,text:'这次改正了之前的数字。'+clue,kind:'改正',focus:3}
 if(possible.length===1)return {i,title,text:'同行、同列和同宫已经排除了另外八个数字，这里只能填 '+x+'。',kind:'唯一候选',focus:1}
 for(const [unit,fn] of [['行',j=>(i/9|0)===(j/9|0)],['列',j=>i%9===j%9],['宫',j=>box(i)===box(j)]]){
  if(!peers[i].some(j=>fn(j)&&!before.b[j]&&options(before.b,j).includes(x)))
   return {i,title,text:clue+'观察这一'+unit+'的其他空格，只有 '+name+' 能放 '+x+'。',kind:'唯一位置',focus:2}
 }
 return {i,title,text:clue+'这一步与终盘吻合，单格排除还不能确定答案。',kind:'填数'}
}
// Use only numbers already open at that time. A flag is a hypothesis.
function inference(s,target){
 let safe,blocked
 for(let i=0;i<s.b.length;i++){
  if(!s.open[i])continue
  const around=adj(s.n,i),flags=around.filter(j=>s.flag[j]),closed=around.filter(j=>!s.flag[j]&&!s.open[j])
  if(!closed.length)continue
  const mines=s.b[i]-flags.length
  const lead=(flags.length?'若标旗正确，':'')+at(s,i)+' 的 '+s.b[i]
  if(mines===0){
   const j=closed.includes(target)?target:closed[0]
   const info={other:i,tip:j,text:lead+' 周围还剩 0 颗未标雷，'+at(s,j)+' 可翻开。'}
   if(j===target)return info
   safe??=info
  }else if(mines===closed.length){
   const j=closed.includes(target)?target:closed[0]
   const info={other:i,tip:j,text:lead+' 周围剩下的 '+mines+' 格都应是雷。'}
   if(j===target)return info
   blocked??=info
  }
 }
 return safe||blocked
}
function mines(a,b,v){
 const i=v<0?-1-v:v,name=at(a,i)
 const clue=inference(a,i)
 const detail=clue?.text||'单一数字没有给出明确结论，可再比较相邻两组数字。'
 if(v<0){
  const put=b.flag[i],mistake=put&&b.b[i]!==-1
  return {i,title:(put?'标旗':'取消标旗')+' · '+name,kind:mistake?'错旗':put?'标旗':'撤旗',focus:mistake?4:0,
   text:(mistake?'终盘核对发现这里是安全格。快开前需要纠正。':put?'与终盘雷位一致。':'已撤销这面旗。')+detail}
 }
 const n=count(b.open)-count(a.open),chord=a.open[i]
 const title=name+(chord?' · 快速展开':' · 翻开')
 if(b.result===-1){
  const hit=b.open.findIndex((x,j)=>x&&b.b[j]===-1)
  const bad=adj(a.n,i).find(j=>a.flag[j]&&a.b[j]!==-1)
  return {i,title,kind:'触雷',focus:6,other:bad??clue?.other,tip:chord?hit:clue?.tip,text:chord?
   '快开时标旗数量吻合，但'+(bad===undefined?'有错旗':at(a,bad)+' 是错旗')+'，导致'+at(b,hit)+' 触雷。':'这里是雷。'+detail}
 }
 const text='展开 '+n+' 个安全格。'+(!a.open.some(Boolean)?'首次翻格及周围一圈有安全保护。':detail)
 return {i,title,text,other:clue?.other,tip:clue?.tip,kind:chord?'快开':n>1?'连开':'翻格',focus:chord?2:n>5?1:0}
}
function distance(s){
 return s.b.reduce((sum,v,i)=>sum+(v?Math.abs((v-1)%s.n-i%s.n)+Math.abs(Math.floor((v-1)/s.n)-Math.floor(i/s.n)):0),0)
}
function slide(a,b,v,loop){
 const i=b.b.indexOf(0),to=a.b.indexOf(0),horizontal=(to/a.n|0)===(i/a.n|0)
 const num=Math.abs(to-i)/(horizontal?1:a.n)
 const dir=horizontal?(to>i?'右':'左'):(to>i?'下':'上')
 const start=distance(a),end=distance(b)
 const title=(v<0?'撤销 · ':'')+a.b[i]+' 向'+dir+'推 '+num+' 块'
 const lead='各块距目标的总格数 '+start+' → '+end+'。'
 if(loop)return {i,target:i+Math.sign(to-i)*(horizontal?1:a.n),title,kind:'折返',focus:4,text:'与 '+loop+' 次操作前的盘面完全相同。这段来回可以省去。'+lead}
 const text=lead+(end<start?'更靠近目标。':'距离未缩短。腾出空格有时需要绕路。')
 return {i,target:i+Math.sign(to-i)*(horizontal?1:a.n),title,text,kind:num>1?'整排推动':'单块',focus:num>1?2:0}
}
export function measure(k,s){
 if(k==='slide')return distance(s)
 if(k==='mines')return count(s.open.map((v,i)=>v&&s.b[i]!==-1))
 return count(s.b.map((v,i)=>!s.fixed[i]&&v===s.answer[i]))
}
export function analyze(k,frames,steps){
 const seen=new Map(),events=[{title:'起点',text:'从这里开始播放。'}]
 const groups={}
 if(k==='slide')seen.set(frames[0].b.join(','),0)
 for(let j=1;j<frames.length;j++){
  const a=frames[j-1],b=frames[j],v=steps[j-1]
  let e
  if(k==='slide'){
   const key=b.b.join(',')
   e=slide(a,b,v,seen.has(key)?j-seen.get(key):0);seen.set(key,j)
  }else e=k==='mines'?mines(a,b,v):sudoku(a,b,v)
  groups[e.kind]=(groups[e.kind]||0)+1
  if(k==='mines'&&e.kind==='触雷'&&a.open[e.i])groups['快开']=(groups['快开']||0)+1
  events.push({...e,j})
 }
 const n=events.length-1
 const focus=events.slice(1).filter(e=>e.focus).sort((a,b)=>b.focus-a.focus||a.j-b.j).slice(0,7)
 const selected=focus[0]?.j??n
 const moments=[...new Set([1,...focus.map(e=>e.j),n])].sort((a,b)=>a-b)
 if(k==='sudoku')groups['错填格']=new Set(events.filter(e=>e.kind==='填错').map(e=>e.i)).size
 const tags=k==='slide'?['整排推动','单块','折返']:k==='mines'?['连开','快开','错旗']:['唯一候选','唯一位置','错填格']
 return {events,moments,selected,tags:tags.map(t=>[t,groups[t]||0])}
}
