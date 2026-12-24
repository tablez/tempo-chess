import {movieLinks} from './puzzle-tape.js?rev=zc24'
import {rewind,stamp,mode,label} from './progress-store.js?rev=zc11'
const point=(s,i)=>'第 '+(Math.floor(i/s.n)+1)+' 行 '+(i%s.n+1)+' 列'
const opened=s=>s.open.filter((v,i)=>v&&s.b[i]!==-1).length
const wrong=s=>s.flag.filter((v,i)=>v&&s.b[i]!==-1).length
export function heading(k,s){
 if(s.result<0)return '触雷了'
 return {mines:'排雷成功',slide:'拼图完成',sudoku:'数独解开了'}[k]
}
function explain(k,s){
 if(k==='slide')return (s.retry?'同题自测 · ':s.walk?'带练通关 · ':'')+(s.n*s.n-1)+' 块数字全部归位'
 if(k==='sudoku')return '全部 '+s.fixed.filter(x=>!x).length+' 个空格都填对了'
 if(s.result>0){
  const auto=s.count-s.flag.filter(Boolean).length
  return '已翻开全部 '+opened(s)+' 个安全格，'+(auto?'自动补齐 '+auto+' 面旗':'全部雷位都标对了')
 }
 const hit=s.open.findIndex((o,i)=>o&&s.b[i]===-1)
 const lead=hit>=0?point(s,hit)+' 触雷。':''
 if(s.finalMove?.chord)return lead+'快速展开时，旗数对了，但位置有误。先检查数字周围的旗子。'
 return lead+(wrong(s)?'另有 '+wrong(s)+' 面旗插在安全格上。':'看相邻数字，确认剩余雷数再翻格。')
}
const trophy='<svg viewBox="0 0 100 88" fill="none" aria-hidden="true"><g stroke="#bb7023" stroke-width="5" stroke-linejoin="round"><path d="M29 19H10Q10 46 37 48M71 19H90Q90 46 63 48"/><path d="M49 53V72"/></g><path fill="#ffcf62" d="M23 10H77Q76 60 50 60Q24 60 23 10"/><path fill="#ed9b31" d="M69 10H77Q76 60 50 60Q65 51 69 10"/><path fill="#fff9dc" d="M50 18l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z"/><path stroke="#ffe19c" stroke-width="7" stroke-linecap="round" d="M23 10H77M39 70H61"/><path stroke="#cb7a20" stroke-width="8" stroke-linecap="round" d="M33 78H67"/></svg>'
const flag='<svg viewBox="0 0 100 88" fill="none" aria-hidden="true"><circle cx="50" cy="44" r="39" fill="#ffe5cd"/><path d="M34 67V21M26 68H58" stroke="#824727" stroke-width="5" stroke-linecap="round"/><path d="M37 19Q47 15 57 20T76 21V46Q67 50 56 46T37 45" fill="#e77647"/></svg>'
function comparison(s,stats){
 const prior=stats.filter(x=>x&&x.date<s.finishedAt&&!x.retry&&!!x.logic===!!s.logic&&x.level===s.level&&x.result===1&&!x.hints&&Number.isSafeInteger(x.elapsed))
 const best=prior.length?Math.min(...prior.map(x=>x.elapsed)):null
 if(s.result<0)return '已翻开 '+opened(s)+' / '+(s.b.length-s.count)+' 个安全格'
 if(s.retry&&Number.isInteger(s.priorPushes)){
  const diff=s.pushes-s.priorPushes
  return (s.hints?'用过提示':'独立完成')+' · '+(diff?'比上次'+(diff>0?'多':'少')+' '+Math.abs(diff)+' 推':'与上次推数相同')
 }
 if(s.retry)return '重练完成 · 不计入最佳用时'
 if(!s.finishedAt)return s.hints?'借助提示完成':'无提示完成'
 if(s.hints)return '借助提示完成'+(best===null?' · 下次试试无提示挑战':' · 无提示最佳 '+stamp(best))
 if(best===null)return '首次无提示通关'
 if(best===s.elapsed)return '追平无提示最佳用时'
 return best>s.elapsed?'刷新无提示纪录 · 快了 '+stamp(best-s.elapsed):'无提示最佳 '+stamp(best)+' · 相差 '+stamp(s.elapsed-best)
}
function metrics(k,s){
 const tiles=k==='slide'?[['推动',s.pushes??s.moves],['移动',s.moves+' 步']]:
  k==='mines'?[['操作',s.moves],['手动标对',s.flag.filter((v,i)=>v&&s.b[i]===-1).length+' 面']]:[['操作',s.moves],['填入',s.fixed.filter(x=>!x).length+' 格']]
 return [['用时',stamp(s.elapsed)],...tiles,['提示',s.hints+' 次']].map(([name,value])=>'<div><small>'+name+'</small><b>'+value+'</b></div>').join('')
}
export function possible(k,s){
 return k==='mines'?!!s.finalMove?.opened?.length:!!s.past?.length
}
export function panel(k,s,btn){
 return '<div class="endBar '+(s.result===1?'won':'lost')+'"><b>'+heading(k,s)+'</b>'+btn('report','成绩单')+(possible(k,s)?btn('trace',k==='mines'?'重看最后一步':'回看收尾'):'')+'</div>'+
 '<p class="endNote">'+explain(k,s)+(k==='mines'&&s.result<0?' 红色为触雷点，× 为错旗。':'')+'</p>'
}
function burst(){
 const colors=['#eeb439','#4bd0ad','#648ffa','#ff8683','#b38aeb']
 return '<div class="confetti" aria-hidden="true">'+Array.from({length:36},(_,i)=>
 '<i style="left:'+((i*37)%100)+'%;background:'+colors[i%5]+';--drift:'+((i*29)%68-34)+'px;animation-delay:'+((i*97)%530)+'ms"></i>').join('')+'</div>'
}
export function report(ctx,s,spec,stats,start,review,fresh,saved){
 const {q,k,btn,action,modal}=ctx
 const win=s.result===1,next=win&&s.level+1<spec.levels.length
 const tools=btn('again','再来一局',next||k==='mines'&&!win&&possible(k,s)?'':'primary')+(next?btn('advance','挑战 '+mode(k,s.level+1),'primary'):'')
 const retry=k==='mines'&&Number.isInteger(s.first)&&s.b?.[s.first]===0
 const fix=k==='mines'&&!win&&possible(k,s)&&s.moves>1
 const source=k==='slide'&&(s.firstBoard||(!s.tape?.partial&&s.tape?.base?.moves===0&&s.tape.base.b))
 const practice=(source?btn('sameSlide','同题自测 · 从头拼'):'')+(retry?btn('sameMine','重练本题'):'')+(fix?btn('repairMine','从触雷前练','primary'):'')
 const recorded=!s.finishedAt||stats.some(r=>r?.date===s.finishedAt&&r.level===s.level&&r.moves===s.moves&&r.result===s.result)
 const film=saved&&s.finishedAt?movieLinks(k,{...s,date:s.finishedAt},'result'):''
 const badge=saved&&recorded?comparison(s,stats):'未找到本局成绩，请检查本机存储'
 modal(label[k]+' · '+(k==='mines'?(s.logic?'纯推理':'经典')+(s.retry?' 重练':'')+' · ':'')+mode(k,s.level),'<section id="results" class="'+(win?'won':'lost')+'">'+
  '<div class="resultArt">'+(fresh&&win?burst():'')+(win?trophy:flag)+'</div><h2>'+heading(k,s)+'</h2><p>'+explain(k,s)+'</p>'+
  '<strong class="personal">'+badge+'</strong><div class="numbers">'+metrics(k,s)+'</div>'+
   (practice?'<div class="playNext revise">'+practice+'</div>':'')+'<div class="playNext">'+tools+'</div>'+(film.includes('filmLinks')?film:'')+'<div class="afterGame">'+btn('showBoard','查看终盘')+(possible(k,s)?btn('studyEnd',k==='mines'?'重看最后一步':'回看收尾'):'')+'<a href="progress.html?rev=zc24&game='+k+'&view=scores">历史成绩 ↗</a></div></section>')
 const close=()=>q('modal').close()
 action('sameSlide',()=>{close();start(s.level,false,{b:source,priorPushes:s.pushes??s.moves})})
 action('sameMine',()=>{close();start(s.level,!!s.logic,s)})
 action('repairMine',()=>{close();start(s.level,!!s.logic,s,true)})
 action('advance',()=>{close();start(s.level+1)})
 action('again',()=>{close();start(s.level)})
 action('showBoard',()=>{close();q('report')?.focus({preventScroll:true})})
 action('studyEnd',()=>{close();review()})
 q('showBoard').focus({preventScroll:true})
}
// Replay clones only. Never rewind a finished save or alter its score.
export function trace(ctx,s,spec,preferences,back){
 const {q,k,btn,action,toast}=ctx,board=q('board'),mine=k==='mines'
 const frames=[structuredClone(s)]
 if(mine){
  const pre=structuredClone(s),last=s.finalMove
  if(!Array.isArray(last?.opened)||!last.opened.every(i=>Number.isInteger(i)&&s.open[i]))return toast('这一步无法还原。')
  for(const i of last.opened)pre.open[i]=false
  pre.result=0;pre.moves--;frames.unshift(pre)
 }else{
  try{
   while(frames.length<=80&&frames[0].past?.length){
    const pre=structuredClone(frames[0]);pre.result=0
    if(!rewind(pre))break
    frames.unshift(pre)
   }
  }catch{}
 }
 if(frames.length===1)return toast('没有可回看的步骤。')
 let index=Math.max(0,frames.length-1-(mine?1:5)),timer
 const end=frames.length-1
 const note=mine?(s.finalMove.chord?'最后点击了高亮数字，尝试展开周围格子。':'最后翻开了黄色高亮格。'):'回看最后 '+end+' 次操作，不影响成绩。'
 q('left').innerHTML='<section class="panel endReview"><div class="spread"><b>'+(mine?'最后一步':'收尾回放')+'</b>'+btn('returnEnd','返回终盘')+'</div><p id="frameText"></p>'+
  '<input type="range" id="scrub" aria-label="回看进度" min="0" max="'+end+'"><div class="playNext">'+btn('backStep','上一步')+btn('playEnd',mine?'看结果':'播放','primary')+btn('forwardStep','下一步')+'</div></section>'
 function stop(){clearTimeout(timer);timer=null}
 let previous
 function render(){
  const frame=frames[index],done=index===end
  const e={...preferences(),candidates:0,lens:false}
  if(mine&&!done)e.mark=s.finalMove.cell
  if(k==='slide'&&previous!==undefined&&Math.abs(index-previous)===1){
   const from=frames[previous].b,pairs=[]
   frame.b.forEach((value,dest)=>{if(value&&from[dest]!==value)pairs.push([from.indexOf(value),dest])})
   if(pairs.length)e.shift={pairs,fraction:0}
  }
  previous=index
  board.classList.toggle('cleared',done&&s.result===1)
  board.classList.toggle('lostBoard',done&&s.result===-1)
  const data=spec.view(frame,e)
  if(data.render)data.render(board)
  else board.innerHTML=data.html
  spec.afterDraw?.(board,frame,e)
  freeze(board)
  q('frameText').textContent=done?explain(k,s):note
  q('scrub').value=index;q('backStep').disabled=!index;q('forwardStep').disabled=done
  q('playEnd').textContent=mine?(done?'看之前':'看结果'):timer?'暂停':done?'从头播放':'播放'
  q('south').innerHTML='<b>'+(mine?(done?'操作后':'操作前'):'回看 '+index+' / '+end)+'</b><small>'+frame.moves+' 步</small>'
 }
 function tick(){
  if(!board.isConnected||!q('scrub'))return stop()
  if(!document.hidden&&!q('modal').open)index++
  timer=index<end?setTimeout(tick,550):null;render()
 }
 function seek(i){stop();index=Math.min(end,Math.max(0,i));render()}
 q('scrub').oninput=e=>seek(+e.target.value)
 action('backStep',()=>seek(index-1));action('forwardStep',()=>seek(index+1))
 action('playEnd',()=>{
  if(mine)return seek(1-index)
  if(timer)stop()
  else{if(index===end)index=0;timer=setTimeout(tick,550)}
  render()
 })
 action('returnEnd',()=>{stop();back();q('trace')?.focus({preventScroll:true})})
 render()
 return stop
}
export function freeze(board){
 board.classList.add('finished')
 for(const tile of board.children){tile.tabIndex=-1;tile.setAttribute('aria-disabled','true')}
}
export function celebrate(board,k,s){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 if(reduce||!board.animate)return
 const win=s.result===1
 const cells=win?board.querySelectorAll(k==='mines'?'.secured':k==='slide'?'button:not(.blank)':'button:not(.fixed)'):board.querySelectorAll('.triggered')
 for(const el of cells){
  const i=Number(el.dataset.i),t=((i%s.n)+Math.floor(i/s.n))/(2*s.n-2)
  const delay=win?(k==='slide'?170:0)+t*365:0
  el.animate(win?[{transform:'scale(1)'},{transform:'scale(.87)',filter:'brightness(1.22)'},{transform:'scale(1)'}]:[{transform:'scale(.8)'},{transform:'scale(1)'}],{delay,duration:win?300:200,easing:'ease-in-out'})
 }
}
