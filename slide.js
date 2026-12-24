import {puzzle} from './puzzles.js?rev=zc4'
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
function tap(s,i,e,change){
 if(e.goal)return
 let a=s.b.indexOf(0)
 if(!neighbors(s.n,a).includes(i))return
 change(()=>{swap(s.b,a,i);e.mark=-1;e.shift=[i,a];if(!cost(s.b,s.n))s.result=1})
}
const hues=[157,211,33,275,346,186,70,238,9,119,315,195,48,255,140]
const spec={defaultLevel:1,levels:Array.from({length:13},(_,i)=>(i+3)+' × '+(i+3)+'　·　'+((i+3)**2-1)+' 块'),make,cost,tap,undo:true,
 rules:'点击或滑动空格旁的数字，也可用方向键移动。按从左到右、从上到下的顺序排列，最后一格留空。先拼顶行和左列，逐圈缩小范围。',
 status:s=>'距离目标至少 '+cost(s.b,s.n)+' 步',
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
  let html=nums.map((v,i)=>{
   const row=Math.floor((v-1)/n),col=(v-1)%n
   const cls=!v?'blank':!e.goal&&v===i+1?'solved':''
   const mark=e.mark===i&&!e.goal?' selected':''
   const style='--tileHue:'+hues[byColumn?col:row]+';--edgeHue:'+hues[byColumn?row:col]
   return '<button data-i="'+i+'" style="'+style+'" class="'+cls+mark+'" '+(e.goal?'disabled':'')+' title="'+(v?'目标位置为第 '+(row+1)+' 行，第 '+(col+1)+' 列':'空格')+'">'+(v||'')+'</button>'
  }).join('')
  if(e.shift){
   let [i,a]=e.shift;e.shift=null
   requestAnimationFrame(()=>{
    let node=document.querySelector('[data-i="'+a+'"]')
    if(node&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     let size=node.getBoundingClientRect().width+parseFloat(getComputedStyle(node.parentNode).columnGap)
     node.animate([{transform:'translate('+(i%s.n-a%s.n)*size+'px,'+((i/s.n|0)-(a/s.n|0))*size+'px)'},{transform:'none'}],{duration:160})
    }
   })
  }
  const tools='<div class="slideOptions"><button id="axis" aria-pressed="'+!!byColumn+'">按'+(byColumn?'列':'行')+'配色 ⇄</button><button id="goal" aria-pressed="'+!!e.goal+'">'+(e.goal?'回到游戏':'目标图')+'</button></div>'
  const correct=s.b.filter((v,i)=>v===i+1).length
  const detail='<div class="slideStats"><div class="spread"><b>已归位 '+correct+' / '+(n*n-1)+'</b><small>'+Math.round(correct/(n*n-1)*100)+'%</small></div><progress max="'+(n*n-1)+'" value="'+correct+'"></progress><div class="colorsKey">'+hues.slice(0,n).map((h,i)=>'<i style="--tileHue:'+h+'">'+(i+1)+'</i>').join('')+'</div><p>底色对应目标'+(byColumn?'列':'行')+'，底边对应目标'+(byColumn?'行':'列')+'。带圆点的数字已经归位。</p></div>'
  return {html,tools,detail}
 },
 bind(s,e,change,{action,put}){
  action('axis',()=>change(()=>{e.col=!e.col;put('byColumn',e.col)},false))
  action('goal',()=>change(()=>{e.goal=!e.goal},false))
 },
 key(s,event,e,change){
  if(e.goal)return
  const delta={ArrowLeft:1,ArrowRight:-1,ArrowUp:s.n,ArrowDown:-s.n}[event.key]
  if(delta){event.preventDefault();tap(s,s.b.indexOf(0)+delta,e,change)}
 }
}
export default {puzzle:puzzle(spec),...spec}
