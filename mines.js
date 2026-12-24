import {adj,uncover} from './mine-turn.js?rev=zc24'
import {puzzle,shuffle} from './puzzles.js?rev=zc29'
function make(level){
 const n=[9,12,16][level]
 return {n,count:[10,23,45][level],open:Array(n*n).fill(false),flag:Array(n*n).fill(false),b:null}
}
function plant(s,i){
 const safe=new Set([i,...adj(s.n,i)])
 let mines=new Set(shuffle(s.open.map((_,j)=>j).filter(j=>!safe.has(j))).slice(0,s.count))
 s.b=s.open.map((_,j)=>mines.has(j)?-1:adj(s.n,j).filter(p=>mines.has(p)).length)
}
function reveal(s,i){
 if(s.flag[i])return false
 if(!s.b)plant(s,i)
 return uncover(s,i)
}
const spec={levels:['9 × 9','12 × 12','16 × 16'],make,plant,reveal,
 rules:'数字表示周围八格内的雷数。鼠标右键、触屏长按都可标旗，也可以切换标旗模式。标旗数正确时点已翻开的数字，可快速展开邻格。首击及相邻格安全。',
 status:s=>s.result===1?s.count+' 处雷区安全标记':s.result===-1?'错旗 '+s.flag.filter((f,i)=>f&&s.b[i]!==-1).length+' 面':'雷数 '+s.count+'　已标 '+s.flag.filter(Boolean).length,
 tap(s,i,e,change,right){
  change(()=>{
   e.mark=-1
   if(right||e.flag){if(s.open[i])return false;s.flag[i]=!s.flag[i]}
   else return reveal(s,i)
  },true,right||e.flag?-1-i:i)
 },
 bind(s,e,change,{action}){action('flag',()=>change(()=>{e.flag=!e.flag},false))},
 view(s,e){
  let html=s.open.map((o,i)=>{
   const v=s.b?.[i],mine=v===-1
   let icon='',cls='',desc='未翻开'
   if(mine&&s.result===1){icon='⚑';cls='secured';desc=s.flag[i]?'正确标旗':'自动标旗'}
   else if(mine&&s.result===-1&&o){icon='✹';cls='triggered';desc='触雷点'}
   else if(s.flag[i]&&s.result===-1&&!mine){icon='×';cls='misflag';desc='错误标旗'}
   else if(s.flag[i]){icon='⚑';cls=s.result?'secured':'';desc=s.result?'正确标旗':'已标旗'}
   else if(mine&&s.result===-1){icon='✹';cls='missed';desc='未标出的地雷'}
   else if(o){icon=v||'';cls='open n'+v;desc=v||'安全'}
   return '<button data-i="'+i+'" aria-label="第 '+(Math.floor(i/s.n)+1)+' 行 '+(i%s.n+1)+' 列，'+desc+'" class="'+cls+(e.mark===i?' selected':'')+'">'+icon+'</button>'
  }).join('')
  return {html,tip:e.flag?'标旗模式，点击未翻开的格子放置或移除旗子。':'轻点翻开，长按或右键标旗。',tools:'<button id="flag" class="'+(e.flag?'primary':'')+'">'+(e.flag?'✓ 标旗中':'⚑ 标旗')+'</button>'}
 }
}
export default {puzzle:puzzle(spec),...spec}
