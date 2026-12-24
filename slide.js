import {puzzle} from './puzzles.js?rev=board1'
function dist(n,i,j){return Math.abs(i%n-j%n)+Math.abs((i/n|0)-(j/n|0))}
function neighbors(n,i){return [i-1,i+1,i-n,i+n].filter(j=>j>=0&&j<n*n&&dist(n,i,j)===1)}
function cost(b,n){return b.reduce((sum,x,i)=>sum+(x?dist(n,i,x-1):0),0)}
function swap(b,a,i){[b[a],b[i]]=[b[i],b[a]]}
function make(level){
 const n=[3,4,5][level]
 let b=Array.from({length:n*n},(_,i)=>(i+1)%(n*n)),a=b.length-1,prev=-1
 for(let k=0;k<n*n*12||cost(b,n)<n;k++){
  let moves=neighbors(n,a).filter(j=>j!==prev),i=moves[Math.floor(Math.random()*moves.length)]
  swap(b,a,i);prev=a;a=i
 }
 return {n,b}
}
function tap(s,i,e,change){
 let a=s.b.indexOf(0)
 if(!neighbors(s.n,a).includes(i))return
 change(()=>{swap(s.b,a,i);e.mark=-1;e.shift=[i,a];if(!cost(s.b,s.n))s.result=1})
}
const spec={defaultLevel:1,levels:['8 Puzzle · 3×3','15 Puzzle · 4×4','24 Puzzle · 5×5'],make,cost,tap,undo:true,
 rules:'点击空格旁的数字，或用方向键移动滑块。按从左到右、从上到下的顺序排列，最后一格留空。先拼顶行和左列，逐圈缩小范围。',
 status:s=>'距离目标至少 '+cost(s.b,s.n)+' 步',
 hint(s,e){
  let n=s.n,seen=new Set(),best=Infinity
  function search(b,a,depth,first){
   const hash=b.join(',')
   if(seen.has(hash))return
   seen.add(hash)
   let v=cost(b,n)+depth*.32
   if(depth&&v<best){best=v;e.mark=first}
   if(depth>=9||!v)return
   for(let i of neighbors(n,a)){
    swap(b,i,a);search(b,i,depth+1,first??i);swap(b,i,a)
   }
   seen.delete(hash)
  }
  search(s.b,s.b.indexOf(0),0)
  return '尝试移动 '+s.b[e.mark]+'。提示使用局部搜索，不保证最短解。'
 },
 view(s,e){
  let html=s.b.map((v,i)=>'<button data-i="'+i+'" class="'+(!v?'blank':v===i+1?'solved':'')+(e.mark===i?' selected':'')+'">'+(v||'')+'</button>').join('')
  if(e.shift){
   let [i,a]=e.shift;e.shift=null
   requestAnimationFrame(()=>{
    let node=document.querySelector('[data-i="'+a+'"]')
    if(node&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     let size=node.offsetWidth+6
     node.animate([{transform:'translate('+(i%s.n-a%s.n)*size+'px,'+((i/s.n|0)-(a/s.n|0))*size+'px)'},{transform:'none'}],{duration:160})
    }
   })
  }
  return {html,tools:''}
 },
 key(s,event,e,change){
  const delta={ArrowLeft:1,ArrowRight:-1,ArrowUp:s.n,ArrowDown:-s.n}[event.key]
  if(delta){event.preventDefault();tap(s,s.b.indexOf(0)+delta,e,change)}
 }
}
export default {puzzle:puzzle(spec),...spec}
