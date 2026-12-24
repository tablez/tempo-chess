import {puzzle,shuffle} from './puzzles.js?rev=zc24'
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
const palette=['#ffdf80','#94dcbd','#a7c9fa','#ecafdc']
const box=i=>Math.floor(i/27)+Math.floor(i%9/3)
function input(s,e,n){
 const i=e.i
 if(i===undefined||s.fixed[i]||s.b[i]===n&&(n||!s.notes[i].length))return false
 if(e.pencil&&n&&!s.b[i]){
  if(s.notes[i].includes(n))s.notes[i]=s.notes[i].filter(d=>d!==n)
  else s.notes[i].push(n)
 }else{
  s.b[i]=n;s.notes[i]=[]
  for(let j of peers[i])s.notes[j]=s.notes[j].filter(v=>v!==n)
  if(s.answer.every((x,j)=>x===s.b[j]))s.result=1
 }
 return true
}
function choose(s,e,change,n){
 const fill=e.i!==undefined&&!s.fixed[e.i]&&(e.cellFirst||e.pending||!n)
 e.mark=0;e.digit=n;e.pending=false;e.erase=!n&&!fill
 if(fill){
  if(n&&!e.pencil&&e.cellFirst&&s.b[e.i]===n)return change(()=>input(s,e,0))
  if(s.b[e.i]===n&&(n||!s.notes[e.i].length))return change(()=>{},false)
  change(()=>input(s,e,n))
 }else change(()=>{if(!e.cellFirst)e.i=undefined},false)
}
function tap(s,i,e,change){
 const repeat=e.i===i&&!!s.b[i]&&e.digit===s.b[i]&&!e.pencil&&!e.mark&&!e.erase&&!s.fixed[i]
 e.i=i
 if(repeat){e.pending=!!e.cellFirst;return change(()=>input(s,e,0))}
 if(e.mark)return change(()=>{e.pending=false;s.marks??={};s.marks[i]=s.marks[i]===e.mark?0:e.mark},false)
 if(e.erase&&!s.fixed[i]){if(s.b[i]||s.notes[i].length)change(()=>input(s,e,0));else change(()=>{},false);return}
 if(s.fixed[i]||s.b[i]||e.cellFirst||!e.digit){
  change(()=>{e.pending=!s.fixed[i]&&!s.b[i];e.digit=s.b[i]||0;e.erase=false},false);return
 }
 e.pending=false;change(()=>input(s,e,e.digit))
}
const spec={make,solutions,levels:['入门','进阶','挑战'],undo:true,tap,
 rules:'点数字即可高亮同数，再点空格连续填入。再点同一格擦除自己填写的数字，题目给定数字不会被擦掉。也能先点空格再选数字，或切换到先选格模式。方向键移动，数字键填写，退格清除，方括号键可循环高亮 1 至 9，Esc 取消选择。笔记可记录候选数，圆点可给格子标色。每行、每列、每宫都应含 1 到 9 且不重复。',
 status:s=>s.result?'九宫格全部完成':'剩余 '+s.b.filter(x=>!x).length+' 格',
 hint(s,e){
  e.mark=e.digit=0;e.erase=false;e.pending=true
  let i=cells.find(i=>s.b[i]&&s.b[i]!==s.answer[i])
  if(i!==undefined){e.i=i;return '已选中的数字有误，请先检查这一格。'}
  i=cells.filter(i=>!s.b[i]).sort((i,j)=>choices(s.b,i).length-choices(s.b,j).length)[0]
  e.i=i
  let possible=choices(s.b,i)
  return possible.length===1?'排除同行、同列和同宫数字，只能填 '+possible[0]+'。':'候选数有 '+possible.join('、')+'，此格正确答案是 '+s.answer[i]+'。'
 },
 view(s,e){
  const digit=e.digit||0
  const html=s.b.map((v,i)=>{
   const chosen=i===e.i,lit=digit&&v===digit,related=peers[i].includes(e.i)
   const row=i/9|0,col=i%9
   const cls=[box(i)%2?'shade':'',s.fixed[i]?'fixed':'',chosen?'selected':'',lit?'same':'',related?'related':'',v&&peers[i].some(j=>s.b[j]===v)?'error':'',col===2||col===5?'right':'',row===2||row===5?'bottom':'',s.marks?.[i]?'painted':''].join(' ')
   const available=v?[]:e.candidates?choices(s.b,i):s.notes[i]
   const coord='ABCDEFGHI'[row]+(col+1)
   const notes=digits.map(n=>'<i class="'+(digit===n&&available.includes(n)?'hit':'')+'">'+(available.includes(n)&&(e.candidates!==2||n===digit)?n:'')+'</i>').join('')
   return '<button data-i="'+i+'" aria-label="'+coord+' '+(v||'空格')+'" class="'+cls+'" style="--tag:'+(palette[(s.marks?.[i]||1)-1])+'">'+(v||'<span>'+notes+'</span>')+'</button>'
  }).join('')
  const keypad='<div class="digits">'+digits.map(n=>{
   const left=9-s.b.filter(v=>v===n).length
   return '<button id="num'+n+'" class="'+(left<=0?'filled':'')+'" aria-pressed="'+(digit===n)+'" aria-label="数字 '+n+'，还差 '+Math.max(0,left)+' 个">'+n+'<small>'+(left>0?left:'✓')+'</small></button>'
  }).join('')+'</div>'
  const tools='<div class="numberModes"><button id="fillMode">'+(e.cellFirst?'先选格':'先选数')+' ⇄</button><button id="pencil" aria-pressed="'+!!e.pencil+'">笔记</button><button id="num0" aria-pressed="'+!!e.erase+'">擦除</button></div>'
  const detail='<div class="sudokuDetail"><label>候选数 <select id="candidates"><option value="0">手动笔记</option><option value="1">全部候选</option><option value="2">只看选中数</option></select></label><div class="markTools">'+palette.map((v,i)=>'<button id="tag'+i+'" aria-label="标色 '+(i+1)+'" aria-pressed="'+(e.mark===i+1)+'" style="--tag:'+v+'"></button>').join('')+'<button id="clearMarks">清标记</button></div></div>'
  const tip=e.mark?'点格子标色，再点一次取消。':e.erase?'点击格子擦除。':e.i!==undefined&&!s.fixed[e.i]&&s.b[e.i]&&!e.pencil?'再点此格擦除，点其他格继续。':e.cellFirst?'先选格，再点数字。':digit?'已选 '+digit+'，点空格'+(e.pencil?'标记候选数。':'连续填入。'):'点数字高亮全盘同数。'
  return {html,tools,detail,keypad,tip}
 },
 bind(s,e,change,{action,q,put}){
  for(let n=0;n<=9;n++)action('num'+n,()=>choose(s,e,change,n))
  action('fillMode',()=>change(()=>{e.cellFirst=!e.cellFirst;put('cellFirst',e.cellFirst);e.digit=0;e.i=undefined;e.pending=false;e.mark=0;e.erase=false},false))
  action('pencil',()=>change(()=>{e.pencil=!e.pencil;e.erase=false;e.mark=0;if(e.pencil){e.candidates=0;put('candidates',0)}},false))
  q('candidates').selectedIndex=e.candidates||0
  q('candidates').onchange=ev=>change(()=>{e.candidates=ev.target.selectedIndex;put('candidates',e.candidates);if(e.candidates)e.pencil=false},false)
  palette.forEach((v,i)=>action('tag'+i,()=>change(()=>{e.mark=e.mark===i+1?0:i+1;e.erase=false;e.digit=0;e.pending=false;e.i=undefined},false)))
  action('clearMarks',()=>change(()=>{s.marks={};e.mark=0},false))
 },
 key(s,event,e,change){
  const dir={ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[event.key]
  if(dir){
   event.preventDefault()
   const i=e.i??40,j=i+dir
   if(j>=0&&j<81&&(Math.abs(dir)>1||Math.floor(i/9)===Math.floor(j/9)))change(()=>{e.i=j;e.pending=true;e.digit=s.b[j]},false)
   return
  }
  if(event.key==='['||event.key===']'){
   const n=e.digit?((e.digit+(event.key==='['?7:9))%9)+1:(event.key==='['?9:1)
   change(()=>{e.i=undefined;e.mark=0;e.pending=false;e.erase=false;e.digit=n},false)
   return
  }
  if(/^[0-9]$/.test(event.key))choose(s,e,change,+event.key)
  if(['Backspace','Delete'].includes(event.key))choose(s,e,change,0)
  if(event.key==='Escape')change(()=>{e.mark=e.digit=0;e.erase=false;e.i=undefined;e.pending=false},false)
 }
}
export default {puzzle:puzzle(spec),...spec}
