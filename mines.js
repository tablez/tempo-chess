import {puzzle,shuffle} from './puzzles.js?rev=zc16'
function make(level){
 const n=[9,12,16][level]
 return {n,count:[10,23,45][level],open:Array(n*n).fill(false),flag:Array(n*n).fill(false),b:null}
}
function adj(n,i){
 let out=[]
 for(let y=Math.max(0,(i/n|0)-1);y<=Math.min(n-1,(i/n|0)+1);y++)
  for(let x=Math.max(0,i%n-1);x<=Math.min(n-1,i%n+1);x++)if(y*n+x!==i)out.push(y*n+x)
 return out
}
function plant(s,i){
 const safe=new Set([i,...adj(s.n,i)])
 let mines=new Set(shuffle(s.open.map((_,j)=>j).filter(j=>!safe.has(j))).slice(0,s.count))
 s.b=s.open.map((_,j)=>mines.has(j)?-1:adj(s.n,j).filter(p=>mines.has(p)).length)
}
function reveal(s,i){
 if(s.flag[i])return false
 if(!s.b)plant(s,i)
 const cells=adj(s.n,i)
 if(s.open[i]&&cells.filter(j=>s.flag[j]).length!==s.b[i])return false
 const chord=s.open[i],opened=[]
 const queue=chord?cells:[i]
 for(let j of queue){
  if(s.flag[j]||s.open[j])continue
  s.open[j]=true;opened.push(j)
  if(s.b[j]===-1){s.result=-1;s.finalMove={cell:i,opened,chord};return}
  if(!s.b[j])queue.push(...adj(s.n,j))
 }
 if(!opened.length)return false
 if(s.open.filter(Boolean).length===s.n*s.n-s.count){s.result=1;s.finalMove={cell:i,opened,chord}}
}
const spec={levels:['9 × 9','12 × 12','16 × 16'],make,plant,reveal,
 rules:'数字表示周围八格内的雷数。鼠标右键、触屏长按都可标旗，也可以切换标旗模式。标旗数正确时点已翻开的数字，可快速展开邻格。首击及相邻格安全。',
 status:s=>s.result===1?s.count+' 处雷区安全标记':s.result===-1?'错旗 '+s.flag.filter((f,i)=>f&&s.b[i]!==-1).length+' 面':'雷数 '+s.count+'　已标 '+s.flag.filter(Boolean).length,
 tap(s,i,e,change,right){
  change(()=>{
   e.mark=-1
   if(right||e.flag){if(s.open[i])return false;s.flag[i]=!s.flag[i]}
   else return reveal(s,i)
  })
 },
 bind(s,e,change,{action}){action('flag',()=>change(()=>{e.flag=!e.flag},false))},
 hint(s,e){
  e.flag=false
  if(!s.b){e.mark=Math.floor(s.n/2)*s.n+Math.floor(s.n/2);return '第一步可以从中心开始。'}
  const wrong=s.flag.findIndex((v,i)=>v&&s.b[i]!==-1)
  if(wrong!==-1){e.mark=wrong;return '高亮格不是雷，请先取消这面旗子。'}
  for(let i=0;i<s.open.length;i++)if(s.open[i]){
   let near=adj(s.n,i),unknown=near.filter(j=>!s.open[j]&&!s.flag[j])
   if(unknown.length&&near.filter(j=>s.flag[j]).length===s.b[i]&&s.b[unknown[0]]!==-1){
    e.mark=unknown[0];return '数字 '+s.b[i]+' 周围的地雷已全部标出，高亮格可以翻开。'
   }
  }
  e.mark=s.open.findIndex((v,i)=>!v&&s.b[i]>=0)
  return s.flag[e.mark]?'高亮位置的旗子有误，请取消标记。':'已为你找到一格安全位置。'
 },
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
