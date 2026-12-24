import {puzzle} from './puzzles.js?rev=zc16'
function dist(n,i,j){return Math.abs(i%n-j%n)+Math.abs((i/n|0)-(j/n|0))}
function neighbors(n,i){return [i-1,i+1,i-n,i+n].filter(j=>j>=0&&j<n*n&&dist(n,i,j)===1)}
function cost(b,n){return b.reduce((sum,x,i)=>sum+(x?dist(n,i,x-1):0),0)}
function swap(b,a,i){[b[a],b[i]]=[b[i],b[a]]}
function make(level){
 const n=level+3
 let b=Array.from({length:n*n},(_,i)=>(i+1)%(n*n)),a=b.length-1,prev=-1
 for(let k=0;k<n*n*12||cost(b,n)<n;k++){
  let moves=neighbors(n,a).filter(j=>j!==prev),i=moves[Math.floor(Math.random()*moves.length)]
  swap(b,a,i);prev=a;a=i
 }
 return {n,b}
}
// Each pair is a tile and the space it moves into. Start beside the gap.
function train(s,i,line){
 const {b,n}=s,a=b.indexOf(0)
 if(!Number.isInteger(i)||i===a||i<0||i>=b.length)return []
 const vertical=i%n===a%n
 if(!vertical&&Math.floor(i/n)!==Math.floor(a/n))return []
 const step=Math.sign(i-a)*(vertical?n:1)
 if(!line&&i!==a+step)return []
 const pairs=[]
 for(let j=a;j!==i;j+=step)pairs.push([j+step,j])
 return pairs
}
function tap(s,i,e,change,fraction=0){
 if(e.goal)return
 const pairs=train(s,i,e.line)
 if(!pairs.length)return
 change(()=>{
  e.shift={pairs,fraction,previousHint:e.mark};e.mark=-1
  s.pushes=(s.pushes??s.moves??0)+1
  for(const [from,to] of pairs)swap(s.b,from,to)
  if(!cost(s.b,s.n))s.result=1
  return pairs.length
 })
}
const translate=(x,y)=>'translate3d('+x+'px,'+y+'px,0)'
function geometry(board,n){
 const css=getComputedStyle(board),gap=parseFloat(css.columnGap)
 return (board.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)+gap)/n
}
function animateShift(board,s,e){
 const shift=e.shift
 if(!shift)return
 e.shift=null
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const pitch=geometry(board,s.n)*(1-shift.fraction)
 for(const [i,a] of shift.pairs){
  const node=board.children[a]
  if(!node)continue
  const x=(i%s.n-a%s.n)*pitch,y=((i/s.n|0)-(a/s.n|0))*pitch
  node.animate([{transform:translate(x,y)},{transform:'none'}],{duration:Math.max(65,170*(1-shift.fraction)),easing:'cubic-bezier(.18,.7,.24,1)'})
 }
}
function gestures(board,s,e,change){
 let drag=null,hot=[]
 const label=document.querySelector('#south small'),status=label.textContent
 function clear(){
  for(const el of hot)el.classList.remove('pushable')
  hot=[];label.textContent=status
 }
 function preview(pairs){
  clear()
  if(!pairs.length)return
  const [i,a]=pairs[0]
  const dir=a-i===1?'→':a-i===-1?'←':a>i?'↓':'↑'
  label.textContent='一起推动 '+pairs.length+' 块　'+dir
  hot=pairs.map(([i])=>board.children[i])
  for(const el of hot)el.classList.add('pushable')
 }
 board.onpointerover=ev=>{
  if(drag||ev.pointerType==='touch'||e.goal)return
  const tile=ev.target.closest('[data-i]')
  preview(tile?train(s,+tile.dataset.i,e.line):[])
 }
 board.onpointerleave=()=>{if(!drag)clear()}
 board.onpointerdown=ev=>{
  if(ev.button!==0||!ev.isPrimary||e.goal||drag)return
  delete board.dataset.held
  const tile=ev.target.closest('[data-i]')
  if(!tile)return
  tile.setPointerCapture(ev.pointerId)
  const i=+tile.dataset.i
  drag={id:ev.pointerId,i,x:ev.clientX,y:ev.clientY,pitch:geometry(board,s.n),pairs:train(s,i,e.line),fraction:0}
  preview(drag.pairs)
 }
 function motion(ev){
  if(!drag||ev.pointerId!==drag.id)return
  const x=ev.clientX-drag.x,y=ev.clientY-drag.y
  if(!drag.moved&&Math.max(Math.abs(x),Math.abs(y))<4)return
  if(!drag.moved){
   drag.moved=true
   board.dataset.held='drag'
   if(!s.b[drag.i]){
    const step=Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*s.n
    drag.i-=step
    drag.pairs=train(s,drag.i,false)
    preview(drag.pairs)
   }
   for(const el of hot)for(const animation of el.getAnimations())animation.cancel()
  }
  if(!drag.pairs.length)return
  const [from,to]=drag.pairs[0],dx=to%s.n-from%s.n,dy=(to/s.n|0)-(from/s.n|0)
  const distance=Math.max(0,Math.min(drag.pitch,x*dx+y*dy))
  drag.fraction=distance/drag.pitch
  drag.orthogonal=Math.abs(x*dy+y*dx)
  drag.projection=x*dx+y*dy
  for(const el of hot)el.style.transform=translate(dx*distance,dy*distance)
 }
 function end(ev){
  if(!drag||ev.pointerId!==drag.id)return
  if(ev.type==='pointerup')motion(ev)
  const d=drag;drag=null
  const moved=d.fraction*d.pitch
  if(ev.type==='pointerup'&&d.moved&&moved>=Math.min(24,d.pitch*.34)&&d.orthogonal<=d.projection*1.25){
   tap(s,d.i,e,change,d.fraction)
   return
  }
  for(const tile of hot){
   const from=tile.style.transform
   tile.style.transform=''
   if(moved&&!matchMedia('(prefers-reduced-motion: reduce)').matches)tile.animate([{transform:from},{transform:'none'}],{duration:125,easing:'ease-out'})
  }
  clear()
 }
 board.onpointermove=motion
 board.onpointercancel=board.onlostpointercapture=board.onpointerup=end
 return ()=>{
  if(!drag)return
  // A click can still follow pointerup after focus returns.
  board.dataset.held='cancelled'
  end({type:'pointercancel',pointerId:drag.id})
 }
}
const hues=[157,211,33,275,346,186,70,238,9,119,315,195,48,255,140]
const spec={defaultLevel:1,levels:Array.from({length:13},(_,i)=>(i+3)+' × '+(i+3)+'　·　'+((i+3)**2-1)+' 块'),make,cost,tap,train,afterDraw:animateShift,undo:true,
 rules:'点击数字或向空格方向拖动，同行、同列的数字会一起移动一格。例：1 2 3 □，向右推 1 就变为 □ 1 2 3。按从左到右、从上到下的顺序排列，最后一格留空。方向键单步，Shift 加方向键推到行或列的边缘。每块移动一格计一步，撤销按次还原。先拼顶行和左列，逐圈缩小范围。',
 status:s=>s.result?'数字全部归位':'距离目标至少 '+cost(s.b,s.n)+' 步',
 hint(s,e){
  e.goal=false
  let n=s.n,seen=new Set(),best=Infinity,limit=n>9?6:n>6?7:9
  function search(b,a,depth,first){
   const hash=b.join(',')
   if(seen.has(hash))return
   seen.add(hash)
   let v=cost(b,n)+depth*.32
   if(depth&&v<best){best=v;e.mark=first}
   if(depth>=limit||!v)return
   for(let i of neighbors(n,a)){
    swap(b,i,a);search(b,i,depth+1,first??i);swap(b,i,a)
   }
   seen.delete(hash)
  }
  search(s.b,s.b.indexOf(0),0)
  return '尝试移动 '+s.b[e.mark]+'。提示使用局部搜索，不保证最短解。'
 },
 view(s,e){
  const {n}=s,byColumn=e.col,nums=e.goal?s.b.map((_,i)=>(i+1)%(n*n)):s.b
  function tile(i){
   const v=nums[i]
   const row=Math.floor((v-1)/n),col=(v-1)%n
   const cls=!v?'blank':!e.goal&&v===i+1?'solved':''
   const mark=e.mark===i&&!e.goal?' selected':''
   const style='--tileHue:'+hues[byColumn?col:row]+';--edgeHue:'+hues[byColumn?row:col]
   return '<button aria-label="'+(v?'数字 '+v:'空格')+'" data-i="'+i+'" style="'+style+'" class="'+cls+mark+'" '+(e.goal?'disabled':'')+' title="'+(v?'目标位置为第 '+(row+1)+' 行，第 '+(col+1)+' 列':'空格')+'">'+(v||'')+'</button>'
  }
  function render(board){
   // A push changes only the aligned tiles, the old gap and any prior hint.
   if(e.shift&&board.children.length===nums.length){
    const touched=new Set(e.shift.pairs.flat())
    if(e.shift.previousHint>=0)touched.add(e.shift.previousHint)
    for(const el of board.querySelectorAll('.pushable'))touched.add(+el.dataset.i)
    for(const i of touched)board.children[i].outerHTML=tile(i)
   }else board.innerHTML=nums.map((_,i)=>tile(i)).join('')
  }
  const tools='<div class="slideOptions"><button id="axis" aria-pressed="'+!!byColumn+'">按'+(byColumn?'列':'行')+'配色 ⇄</button><button id="goal" aria-pressed="'+!!e.goal+'">'+(e.goal?'回到游戏':'目标图')+'</button></div>'
  const correct=s.b.filter((v,i)=>v===i+1).length
  const detail='<div class="slideStats"><label><input type="checkbox" id="lineMove" '+(e.line?'checked':'')+'> 整排滑动 <small>点按或推向空格</small></label><div class="spread"><b>已归位 '+correct+' / '+(n*n-1)+'</b><small>'+Math.round(correct/(n*n-1)*100)+'%</small></div><progress max="'+(n*n-1)+'" value="'+correct+'"></progress><div class="colorsKey">'+hues.slice(0,n).map((h,i)=>'<i style="--tileHue:'+h+'">'+(i+1)+'</i>').join('')+'</div><p>底色对应目标'+(byColumn?'列':'行')+'，底边对应目标'+(byColumn?'行':'列')+'。带圆点的数字已经归位。</p></div>'
  return {render,tools,detail}
 },
 bind(s,e,change,{action,put,q}){
  q('lineMove').onchange=ev=>change(()=>{e.line=ev.target.checked;put('lineMove',e.line)},false)
  action('axis',()=>change(()=>{e.col=!e.col;put('byColumn',e.col)},false))
  action('goal',()=>change(()=>{e.goal=!e.goal},false))
  return gestures(q('board'),s,e,change)
 },
 key(s,event,e,change){
  if(e.goal)return
  const delta={ArrowLeft:1,ArrowRight:-1,ArrowUp:s.n,ArrowDown:-s.n}[event.key]
  if(delta){
   event.preventDefault()
   let i=s.b.indexOf(0)
   if(!neighbors(s.n,i).includes(i+delta))return
   i+=delta
   if(event.shiftKey&&e.line)while(neighbors(s.n,i).includes(i+delta))i+=delta
   tap(s,i,e,change)
  }
 }
}
export default {puzzle:puzzle(spec),...spec}
