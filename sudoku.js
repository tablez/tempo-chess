import {puzzle,shuffle} from './puzzles.js?rev=zc2'
const digits=[1,2,3,4,5,6,7,8,9],cells=Array.from({length:81},(_,i)=>i)
const peers=cells.map(i=>cells.filter(j=>i!==j&&(i%9===j%9||(i/9|0)===(j/9|0)||Math.floor(i/27)===Math.floor(j/27)&&Math.floor(i%9/3)===Math.floor(j%9/3))))
function choices(b,i){return digits.filter(n=>!peers[i].some(j=>b[j]===n))}
function solutions(b){
 let count=0
 function visit(){
  let min=10,x=-1,c
  for(let i of cells)if(!b[i]){
   let avail=choices(b,i)
   if(!avail.length)return
   if(avail.length<min){min=avail.length;c=avail;x=i;if(min===1)break}
  }
  if(x===-1){count++;return}
  for(let n of c){b[x]=n;visit();b[x]=0;if(count>1)break}
 }
 visit();return count
}
function make(level){
 let order=()=>shuffle([0,1,2]).flatMap(i=>shuffle([0,1,2]).map(j=>i*3+j)),rows=order(),cols=order(),d=shuffle([...digits])
 let answer=rows.flatMap(y=>cols.map(x=>d[(x+3*y+Math.floor(y/3))%9])),b=answer.slice()
 let need=[36,47,53][level]
 for(let i of shuffle(cells.slice())){
  b[i]=0
  if(solutions(b)!==1)b[i]=answer[i]
  else if(!--need)break
 }
 return {n:9,b,answer,fixed:b.map(Boolean),notes:cells.map(()=>[])}
}
function enter(s,e,change,n){
 let i=e.i
 if(i===undefined||s.fixed[i]||s.b[i]===n&&(n||!s.notes[i].length))return
 change(()=>{
  if(e.pencil&&n&&!s.b[i]){
   if(s.notes[i].includes(n))s.notes[i]=s.notes[i].filter(d=>d!==n)
   else s.notes[i].push(n)
  }else{
   s.b[i]=n;s.notes[i]=[]
   for(let j of peers[i])s.notes[j]=s.notes[j].filter(v=>v!==n)
   if(s.answer.every((x,i)=>x===s.b[i]))s.result=1
  }
 })
}
const spec={make,solutions,levels:['入门','进阶','挑战'],undo:true,
 rules:'每行、每列、每个粗线九宫格都要填入 1 到 9，数字不能重复。选定空格后点数字或用键盘输入。可用笔记标记候选数。',
 status:s=>'剩余 '+s.b.filter(x=>!x).length+' 格',
 tap(s,i,e,change){change(()=>{e.i=i},false)},
 hint(s,e){
  let i=cells.find(i=>s.b[i]&&s.b[i]!==s.answer[i])
  if(i!==undefined){e.i=i;return '已选中的数字有误，请先检查这一格。'}
  i=cells.filter(i=>!s.b[i]).sort((i,j)=>choices(s.b,i).length-choices(s.b,j).length)[0]
  e.i=i
  let possible=choices(s.b,i)
  return possible.length===1?'排除同行、同列和同宫数字，只能填 '+possible[0]+'。':'候选数有 '+possible.join('、')+'，此格正确答案是 '+s.answer[i]+'。'
 },
 view(s,e){
  let html=s.b.map((v,i)=>{
   let cls=[s.fixed[i]?'fixed':'',i===e.i?'selected':v&&v===s.b[e.i]?'same':peers[i].includes(e.i)?'shaded':'',v&&peers[i].some(j=>s.b[j]===v)?'error':'',i%9===2||i%9===5?'right':'',[2,5].includes(i/9|0)?'bottom':''].join(' ')
   return '<button data-i="'+i+'" class="'+cls+'">'+(v||'<span>'+digits.map(n=>'<i>'+(s.notes[i].includes(n)?n:'')+'</i>').join('')+'</span>')+'</button>'
  }).join('')
  let tools='<button id="pencil">'+(e.pencil?'✓ ':'')+'笔记</button><button id="num0">清除</button><div class="digits">'+digits.map(n=>'<button id="num'+n+'">'+n+'</button>').join('')+'</div>'
  return {html,tools}
 },
 bind(s,e,change,{action}){
  for(let n=0;n<=9;n++)action('num'+n,()=>enter(s,e,change,n))
  action('pencil',()=>change(()=>{e.pencil=!e.pencil},false))
 },
 key(s,event,e,change){
  const dir={ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[event.key]
  if(dir){
   event.preventDefault()
   const i=e.i??40,j=i+dir
   if(j>=0&&j<81&&(Math.abs(dir)>1||Math.floor(i/9)===Math.floor(j/9)))change(()=>{e.i=j},false)
   return
  }
  if(/^[0-9]$/.test(event.key))enter(s,e,change,+event.key)
  if(['Backspace','Delete'].includes(event.key))enter(s,e,change,0)
 }
}
export default {puzzle:puzzle(spec),...spec}
