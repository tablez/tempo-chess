import {adj,uncover} from './mine-turn.js?rev=zc24'
import {puzzle,shuffle} from './puzzles.js?rev=zc38'
import {pickBoard,practice} from './mine-challenge.js?rev=zc36'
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
 if(!s.b){
  if(s.logic)return false
  plant(s,i);s.first=i
 }
 return uncover(s,i)
}
function restart(s,fromHit=false){
 if(fromHit){
  const a=structuredClone(s)
  for(const i of a.finalMove.opened)a.open[i]=false
  delete a.result;delete a.finalMove;delete a.finishedAt
  a.retry=true;a.moves--;a.updated=Date.now()
  if(a.tape){
   if(a.tape.steps.pop()!==s.finalMove.cell||!a.tape.steps.length)delete a.tape
   else a.tape.size=JSON.stringify(a.tape.steps).length
  }
  return a
 }
 return {...make(s.level),logic:!!s.logic,first:s.first,retry:true,b:s.b.slice()}
}
function lens(s,e){
 const {n}=s,i=e.mark
 const valid=Number.isInteger(i)&&i>=0
 const title=valid?'第 '+(Math.floor(i/n)+1)+' 行 '+(i%n+1)+' 列':'先在棋盘选一格'
 const cells=Array.from({length:9},(_,v)=>{
  const r=Math.floor(i/n)+Math.floor(v/3)-1,c=i%n+v%3-1,j=r*n+c
  if(!valid||r<0||c<0||r>=n||c>=n)return '<span></span>'
  const face=s.open[j]?(s.b[j]||'·'):s.flag[j]?'⚑':''
  return '<button data-near="'+j+'" class="'+(s.open[j]?'opened':'')+'" aria-label="第 '+(r+1)+' 行 '+(c+1)+' 列，'+(face||'未翻开')+'">'+face+'</button>'
 }).join('')
 const command=(id,name,disabled)=>'<button id="'+id+'"'+(!valid||disabled?' disabled':'')+'>'+name+'</button>'
 const marked=valid&&s.flag[i],open=valid&&s.open[i]
 const around=open?adj(n,i):[]
 const canExpand=open&&around.some(x=>!s.open[x]&&!s.flag[x])&&around.filter(x=>s.flag[x]).length===s.b[i]
 return '<div class="mineZoom"><div class="minePatch">'+cells+'</div><strong>'+title+'</strong>'+
  command('revealMine',open?'展开':'翻开',marked||open&&!canExpand)+command('flag',marked?'撤旗':'标旗',open)+
  '<small>'+(open?'周围标旗 '+around.filter(x=>s.flag[x]).length+' / '+s.b[i]+' · 留意错旗':valid?'点邻格微调位置':'选中后确认操作')+'</small></div>'
}
function move(s,i,e,change,right){
 if(s.logic&&!s.b&&!right&&!s.flag[i]){
  e.begin?.(i)
  return
 }
 change(()=>{
  if(!e.lens)e.mark=-1
  if(right){if(s.open[i])return false;s.flag[i]=!s.flag[i]}
  else return reveal(s,i)
 },true,right?-1-i:i)
}
const spec={restart,practice,levels:['9 × 9','12 × 12','16 × 16'],make,plant,reveal,
 rules:'数字表示周围八格内的雷数。鼠标右键、触屏长按都可标旗，也可以切换标旗模式。数字周围旗数相符时，再点数字会展开其他邻格，错旗可能触雷。首击及相邻格安全。</p><p>纯推理模式从首击起，先用邻格计数和范围相减验证可以翻开全部安全格。提示只看已开数字，不假定旗子正确。遇到困难时依次点「提示」「看推理」「看结论」。</p><p>切换模式会开新局，未完成的对局自动保留。重练可以从原首击或触雷前继续，单独记为练习，不参与最佳用时。',
 status:s=>s.result===1?s.count+' 处雷区安全标记':s.result===-1?'错旗 '+s.flag.filter((f,i)=>f&&s.b[i]!==-1).length+' 面':'雷数 '+s.count+'　已标 '+s.flag.filter(Boolean).length,
 tap(s,i,e,change,right){
  if(e.lens){change(()=>{e.mark=i},false);return}
  move(s,i,e,change,right||e.flag)
 },
 bind(s,e,change,ctx){
  ctx.action('lens',()=>change(()=>{
   e.flag=false;e.lens=!e.lens;e.mark=-1;ctx.put('lens',e.lens)
  },false))
  if(e.lens){
   for(const b of document.querySelectorAll('[data-near]'))b.onclick=()=>change(()=>{e.mark=+b.dataset.near},false)
   ctx.action('revealMine',()=>move(s,e.mark,e,change,false))
   ctx.action('flag',()=>move(s,e.mark,e,change,true))
  }else ctx.action('flag',()=>change(()=>{e.flag=!e.flag},false))
  e.begin=async first=>{
   if(ctx.q('modal').open)return
   const ready=()=>ctx.current()&&!s.b
   const b=await pickBoard(s,first,ctx,ready)
   if(!b||!ready())return
   change(()=>{s.b=b;s.first=first;return reveal(s,first)},true,first)
  }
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
  const tip=s.logic?(!s.b?'任选一格，验证整盘可推理后开局。':'仅凭数字可通关。长按标旗，点提示看推理。'):'轻点翻开，长按或右键标旗。'
  const zoom='<button id="lens" aria-pressed="'+!!e.lens+'">'+(e.lens?'退出放大':'局部放大')+'</button>'
  if(e.lens)return {html,tools:lens(s,e)+zoom,tip:''}
  return {html,tip:e.flag?'标旗模式，点击未翻开的格子放置或移除旗子。':tip,tools:zoom+'<button id="flag" class="'+(e.flag?'primary':'')+'">'+(e.flag?'✓ 标旗中':'⚑ 标旗')+'</button>'}
 }
}
export default {puzzle:puzzle(spec),...spec}
