import {deck} from './sudoku-deck.js?rev=zc38'
import {deduction,choices,units,zoneName,peers,coord} from './logic-hints.js?rev=zc38'
import {activeKey,entries,isPlayable,resume,swap,checkpoint,remember} from './progress-store.js?rev=zc11'
import {beginTurn,addTurn} from './puzzle-tape.js?rev=zc24'

export const topics=Object.keys(deck)
export const grids=Object.values(deck).flat()
const join=values=>values.join('、')
const coords=cells=>join(cells.map(coord))
const unique=a=>[...new Set(a)]
const reason=(b,i,digit)=>{
 const hits=peers[i].filter(j=>b[j]===digit)
 return hits.length?coords(hits)+' 已有 '+digit+'，与 '+coord(i)+' 同行、同列或同宫。':''
}
const evidence=(b,i,options)=>unique(peers[i].filter(j=>b[j]&&!options.includes(b[j])))
const type=r=>r.steps.length?r.steps[0].title:r.unit===-1?'唯一候选':topics[1+Math.floor(r.unit/9)]

export function lesson(id){
 const grid=grids[id]
 if(!grid||!/^\d{81}$/.test(grid))throw Error('无法读取题目')
 const b=Array.from(grid,Number),r=deduction(b)
 if(r.i===undefined||type(r)!==topics[Math.floor(id/10)])throw Error('题型与推理不符')
 let notes=b.map((_,i)=>choices(b,i))
 const tasks=[]
 for(const step of r.steps){
  const {unit,other,values,clues,group,title}=step
  const pair=title==='裸数对',area=zoneName(unit),out=zoneName(other)
  const set=join(values)
  tasks.push({title,notes,zone:units[unit],values,kind:pair?'pair':'block',answer:clues,source:[],
   ask:pair?'在'+area+'，选出候选数恰好是 '+set+' 的两个空格。':'在'+area+'，找出所有仍能放 '+set+' 的位置。',
   hint:pair?'找只有两个候选，且两个数字完全相同的格子。':'观察 '+set+' 的候选位置是否落在同一行、列或宫里。',
   detail:pair?coords(clues)+' 只能填 '+set+'，这两个数字被它们占用。':
    area+' 里的 '+set+' 只可能在 '+coords(clues)+'，都在'+out+'。'})
  tasks.push({title,notes,zone:units[other],values,kind:'exclude',answer:group,source:clues,
   ask:'在'+out+'中，除蓝框外，选出所有还含候选 '+values.join(' 或 ')+' 的格子。',
   hint:'蓝框内必须出现 '+set+'。只选同一范围内仍含这些候选的其他空格。',
   detail:coords(group)+' 可以排除 '+set+(pair?' 中现有的候选数。':'。')})
  notes=notes.map((a,i)=>group.includes(i)?a.filter(v=>!values.includes(v)):a)
 }
 const {i,digit,unit}=r
 if(unit===-1){
  tasks.push({kind:'digit',title:'唯一候选',notes,zone:peers[i],values:[],source:[i],answer:[digit],
   ask:'看 '+coord(i)+' 的行、列和宫。这个空格只能填几？',
   hint:'先找行和列中缺少的数，再检查所在宫。点数字可对照同数。',
   detail:coord(i)+' 只剩 '+digit+' 可以填。'+(r.steps.length?'前面的排除缩小了候选范围。':'它周围的同行、同列或同宫已出现另外八个数字。'),
   proof:evidence(b,i,notes[i])})
 }else{
  const area=zoneName(unit)
  tasks.push({kind:'place',title:'行列宫'[Math.floor(unit/9)]+'内唯一位置',notes,zone:units[unit],values:[digit],source:[],answer:[i],
   ask:'在'+area+'中，数字 '+digit+' 唯一可以放在哪里？',
   hint:'观察其他行、列、宫里的 '+digit+'，把受到限制的格子排除。',
   detail:area+' 中只有 '+coord(i)+' 还保留候选 '+digit+'。',proof:b.flatMap((v,j)=>v===digit?[j]:[])})
 }
 return {id,b,tasks,i,digit}
}
export function grade(game,index,picks){
 const t=game.tasks[index]
 if(!picks.length)return {message:'先选择'+(t.kind==='digit'?'一个数字。':'答案格。')}
 const wrong=picks.filter(i=>!t.answer.includes(i))
 if(!wrong.length&&picks.length===t.answer.length)return {correct:true,message:t.detail}
 if(!wrong.length)return {miss:true,message:'选中的位置都成立，还差 '+(t.answer.length-picks.length)+' 格。'}
 const i=wrong[0],a=t.notes[i]
 let message
 if(t.kind==='digit')message=reason(game.b,game.i,i)||i+' 已被前面的推理排除。'
 else if(t.source.includes(i))message=coord(i)+' 是推理依据，不能在这里删除候选。'
 else if(t.kind==='pair')message=coord(i)+' 有候选 '+join(a)+'，与要求的一对数字不符。'
 else if(t.kind==='exclude')message=coord(i)+' 中没有待删除的候选 '+join(t.values)+'。'
 else message=reason(game.b,i,t.values[0])||coord(i)+' 的这个候选已经被前面的推理排除。'
 return {miss:true,message,wrong}
}

// A regular game starts with one recorded move, so undo and replay include the lesson.
export function makeRound(id){
 const g=lesson(id),b=g.b.slice(),answer=b.slice()
 while(answer.includes(0)){
  const {i,digit}=deduction(answer)
  if(i===undefined||answer[i])throw Error('无法验证整盘，请重新选择题目。')
  answer[i]=digit
 }
 if(units.some(u=>new Set(u.map(i=>answer[i])).size!==9))throw Error('题目验证失败。')
 const s={n:9,b,answer,fixed:b.map(Boolean),notes:b.map(()=>[]),lesson:id+1,title:'技巧课 · '+topics[Math.floor(id/10)]+' '+(id%10+1),
  hints:1,level:2,moves:0,elapsed:0,started:true,updated:Date.now()}
 const tape=beginTurn('sudoku',s),prev=checkpoint(s)
 s.b[g.i]=g.digit;s.moves=1
 remember(s,prev);addTurn('sudoku',s,tape,g.i)
 return s
}
export function openRound(id){
 const k='sudoku',key=activeKey(k),raw=localStorage.getItem(key)
 let active
 if(raw!==null){
  try{active=JSON.parse(raw)}catch{}
  if(!isPlayable(k,active))throw Error('原局进度异常，请先到进度中心备份。')
 }
 const next=makeRound(id)
 const existing=entries().find(({s,k:game})=>game===k&&s?.lesson===id+1&&
  s.fixed.every((v,i)=>v===next.fixed[i]&&s.answer[i]===next.answer[i]))
 if(existing)resume(existing)
 else swap(k,next,active,raw)
}
