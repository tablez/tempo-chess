import {adj} from './mine-turn.js?rev=zc24'

const page=(title,text,clues=[],group=[],target=-1)=>({title,text,clues,group,target})
const at=(n,i)=>'第 '+(Math.floor(i/n)+1)+' 行 '+(i%n+1)+' 列'
const coord=i=>'ABCDEFGHI'[Math.floor(i/9)]+(i%9+1)
const unique=a=>[...new Set(a)]

// Unopened cells are always null. A flag is an action by the player, not a premise.
export function infer(n,visible){
 const facts=new Map()
 const numbers=visible.flatMap((v,i)=>v==null?[]:[{i,v,cells:adj(n,i).filter(a=>visible[a]===null)}]).filter(a=>a.cells.length)
 for(let depth=0;depth<40;depth++){
  const before=facts.size
  const zones=numbers.map(({i,v,cells})=>{
   const previous=unique(cells.map(a=>facts.get(a)).filter(Boolean))
   const used=cells.filter(a=>facts.get(a)?.mine).length
   return {i,v,used,left:v-used,previous,cells:cells.filter(a=>!facts.has(a))}
  }).filter(z=>z.cells.length)
  const add=(a,b)=>{
   if(b&&!a.cells.every(i=>b.cells.includes(i)))return
   const cells=b?b.cells.filter(i=>!a.cells.includes(i)):a.cells
   const left=b?b.left-a.left:a.left
   if(!cells.length||left!==0&&left!==cells.length)return
   const prev=unique(b?[...a.previous,...b.previous]:a.previous)
   const fact={a,b,prev,cells,mine:left!==0}
   for(const i of cells)if(!facts.has(i))facts.set(i,fact)
  }
  for(const a of zones)add(a)
  for(const a of zones)for(const b of zones)if(b.cells.length>a.cells.length)add(a,b)
  if(before===facts.size)break
 }
 return facts
}

export function mines(n,visible,flags,review=null){
 if(visible.every(x=>x===null)){
  const center=Math.floor(n/2)*(n+1)
  const i=flags[center]?flags.findIndex(v=>!v):center
  if(i<0)return {pages:[page('先取消旗子','盘面上全是旗子，先取消一面才能开始。')]}
  return {i,action:'safe',pages:[
   page('第一步','第一格还没翻开。想一想，从哪个位置开始能看到更多邻格？'),
   page('首击保护','第一格和它周围的格子不会埋雷。中心附近通常能看到完整的八个邻格。',[],adj(n,i)),
   page('试着开局','点亮框里的格子，观察它周围出现的数字。',[],[],i)]}
 }
 const facts=infer(n,visible)
 const keys=[...facts.keys()]
 // A failed expansion can leave a misplaced flag. Use the click, never the hidden mine map.
 const around=review?.chord?adj(n,review.cell):[]
 const focus=review?.chord?
  around.find(x=>flags[x]&&facts.get(x)?.mine===false)??around.find(x=>!flags[x]&&facts.get(x)?.mine):
  facts.get(review?.cell)?.mine?review.cell:undefined
 const i=focus??keys.find(i=>!facts.get(i).mine&&flags[i])??keys.find(i=>!facts.get(i).mine)??keys.find(i=>!flags[i])
 if(i===undefined)return {stuck:true,pages:[
  page('还不能确定','已比较相邻数字和重叠范围。这几种方法暂时找不到确定的一步。'),
  page('保留不确定性','旗子只是你的判断。本次没有读取暗格。如果需要，可以单独请求一次安全格救援。')]}
 const fact=facts.get(i),action=fact.mine?'flag':flags[i]?'unflag':'safe'
 const trail=[]
 const seen=new Set()
 function explain(x){
  if(seen.has(x))return
  seen.add(x)
  for(const prev of x.prev)explain(prev)
  trail.push(x)
 }
 explain(fact)
 const first=trail[0]
 const labels=x=>x.b?[x.a.i,x.b.i]:[x.a.i]
 const pages=[page(first.b?'比较两个数字':'先数暗格',first.b?'观察蓝框的两个数字。哪一组相邻暗格完全包含另一组？':'看蓝框里的 '+first.a.v+'，数一数周围尚未翻开的格子。旗子也要算进去。',labels(first))]
 if(review){
  const text=focus===undefined?'附近证据还不够，先看其他能确定的格子。':
   flags[i]?'旗子数量够了，位置也对吗？从蓝框数字检查这面旗。':
   review.chord?'展开前，先看漏标的格子。试着从蓝框数字推出雷位。':'这一步本可以先标旗。试着从蓝框数字推出雷位。'
  pages.unshift(page(focus===undefined?'换个方向':'回到触雷前',text,labels(fact),[],focus??-1))
 }
 for(const f of trail){
  const {a,b,cells,mine}=f
  const name=b?'范围相减':'邻格计数'
  const desc=b?'虚线 '+a.cells.length+' 格有 '+a.left+' 雷，加上金色格共 '+b.cells.length+' 格，有 '+b.left+' 雷。多出的 '+cells.length+' 格，'+(mine?'全是雷。':'全安全。'):
   '数字 '+a.v+'，已推得 '+a.used+' 雷，剩 '+a.cells.length+' 个未定格，'+(mine?'全部是雷。':'都可以安全翻开。')
  pages.push({...page(name,desc,labels(f),cells),shared:b?a.cells:[]})
 }
 const command=action==='flag'?'确定有雷。请用标旗模式、右键或长按标旗。':action==='unflag'?'确定安全。请先撤下这面旗，再翻开。':'确定安全。用翻开模式点这里。'
 pages.push(page(action==='flag'?'标出雷位':action==='unflag'?'纠正错旗':'翻开安全格',at(n,i)+command,labels(fact),fact.cells,i))
 return {i,action,pages}
}

const digits=Array.from({length:9},(_,i)=>i+1)
const rows=digits.map(r=>digits.map(c=>(r-1)*9+c-1))
const cols=digits.map(c=>rows.map(r=>r[c-1]))
const boxes=digits.map((_,i)=>digits.map((_,j)=>Math.floor(i/3)*27+i%3*3+Math.floor(j/3)*9+j%3))
const units=[...rows,...cols,...boxes]
const peers=rows.flat().map(i=>unique(units.filter(a=>a.includes(i)).flat()).filter(j=>i!==j))
const zoneName=j=>j<9?'第 '+('ABCDEFGHI'[j])+' 行':j<18?'第 '+(j-8)+' 列':'第 '+(j-17)+' 宫'
const choices=(b,i)=>b[i]?[]:digits.filter(v=>!peers[i].some(j=>b[j]===v))
function single(options){
 const i=options.findIndex(a=>a.length===1)
 if(i!==-1)return {i,digit:options[i][0],unit:-1}
 for(const [unit,cells] of units.entries())for(const digit of digits){
  const list=cells.filter(i=>options[i].includes(digit))
  if(list.length===1)return {i:list[0],digit,unit}
 }
}
// Work on a private candidate grid. Each deduction names its premise and excluded cells.
function reduce(options){
 function remove(cells,values,title,why,source,unit,other=unit){
  const hits=cells.filter(i=>values.some(v=>options[i].includes(v)))
  if(!hits.length)return
  for(const i of hits)options[i]=options[i].filter(v=>!values.includes(v))
  return {...page(title,why+' 金色格可排除 '+values.join('、')+'。',source,hits),unit,other,values}
 }
 for(const [j,cells] of units.entries()){
  for(const i of cells)if(options[i].length===2){
   const values=options[i]
   const pair=cells.filter(a=>options[a].length===2&&values.every(v=>options[a].includes(v)))
   if(pair.length!==2)continue
   const step=remove(cells.filter(a=>!pair.includes(a)),values,'裸数对',zoneName(j)+' 的 '+pair.map(coord).join('、')+' 只能填 '+values.join(' 或 ')+'，占满这两个数。',pair,j)
   if(step)return step
  }
  for(const v of digits){
   const source=cells.filter(i=>options[i].includes(v))
   if(source.length<2||source.length>3)continue
   const other=units.findIndex((u,x)=>x!==j&&source.every(i=>u.includes(i)))
   if(other<0)continue
   const step=remove(units[other].filter(i=>!cells.includes(i)),[v],'区块排除',zoneName(j)+' 的 '+v+' 只可能在蓝框内，它们都落在'+zoneName(other)+'。',source,j,other)
   if(step)return step
  }
 }
}
export {choices,units,zoneName,peers,coord}
export function deduction(b){
 const options=b.map((_,i)=>choices(b,i)),steps=[]
 for(let round=0;round<=12;round++){
  const hit=single(options)
  if(hit)return {...hit,steps}
  const next=reduce(options)
  if(!next)break
  steps.push(next)
 }
 return {steps}
}
export function sudoku(s){
 const {b,answer}=s
 const wrong=b.findIndex((v,i)=>v&&v!==answer[i])
 if(wrong!==-1){
  const repeats=peers[wrong].filter(i=>b[i]===b[wrong])
  return {i:wrong,action:'clear',pages:[
   page('先查错','先检查第 '+coord(wrong)[0]+' 行。有一个已填数字和题目解不一致。',[],rows[wrong/9|0]),
   page(repeats.length?'出现重复':'答案核对',repeats.length?'蓝框中的格子不能同时填 '+b[wrong]+'。':'目前没有直接重复。核对题目解后发现 '+coord(wrong)+' 需要改正。',repeats.length?[wrong,...repeats]:[],[],wrong),
   page('先擦除','选中 '+coord(wrong)+' 再点擦除。其他正确数字和笔记会保留。',[],[],wrong)]}
 }
 const {i,digit,unit,steps}=deduction(b)
 if(i===undefined){
  const empty=b.findIndex(v=>!v)
  return {i:empty,stuck:true,pages:[page('暂时没有确定数字','已检查唯一候选、唯一位置、区块和数对。可以先记候选数。'),...steps,page('需要更多线索','可选择核对一格答案。这一步会直接查看题目解。')]}
 }
 const only=unit===-1
 const source=only?digits.filter(d=>d!==digit).map(d=>peers[i].find(j=>b[j]===d)).filter(Number.isInteger):units[unit].filter(j=>!b[j]&&j!==i)
 const first=steps.length?page('先做排除','看蓝框里的候选数。先排除不可能的数字，再寻找确定的一格。',steps[0].clues):
  only?page('唯一候选','看 '+coord(i)+' 的同行、同列、同宫。哪一个数字还没出现？',[],peers[i],i):
   page('唯一位置','在'+zoneName(unit)+' 找数字 '+digit+' 的位置。哪些空格已经被其他行、列或宫排除了？',[],units[unit])
 const logic=only?page('逐个排除',steps.length?'结合前面的排除和蓝框里的已知数，'+coord(i)+' 只剩一个候选。':'蓝框中的 '+source.map(j=>b[j]).join('、')+' 都不能再填进 '+coord(i)+'。',source,[],i):
  page('缩小范围',zoneName(unit)+' 的其他空格都不能填 '+digit+'。只剩 '+coord(i)+' 可以放它。',source,units[unit],i)
 return {i,digit,action:'digit',pages:[first,...steps,logic,page('试着填入',coord(i)+' 填 '+digit+'。'+(only?'这一格只剩这个数字。':'这一组只有这里能填它。'),[],[],i)]}
}

export function rescue(k,s){
 if(k==='mines'){
  const safe=s.b.findIndex((v,i)=>!s.open[i]&&!s.flag[i]&&v!==-1)
  const i=safe<0?s.b.findIndex((v,i)=>!s.open[i]&&v!==-1):safe
  if(i<0)return null
  return {i,action:s.flag[i]?'unflag':'safe',pages:[page('安全格救援','已查看雷位。'+at(s.n,i)+(s.flag[i]?' 的旗子可以撤下。':' 可以安全翻开。'),[],[],i)]}
 }
 const i=s.b.findIndex(v=>!v)
 if(i<0)return null
 return {i,digit:s.answer[i],action:'digit',pages:[page('答案核对','已查看题目解。'+coord(i)+' 填 '+s.answer[i]+'。',[],[],i)]}
}
