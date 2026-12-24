// Replay on an isolated board. Each frame is a legal click in the current input mode.
export function preview(s,e,path,spec,modal,follow,guide=null){
 const n=s.n,frames=[{b:s.b.slice(),step:0}],q=id=>document.getElementById(id)
 let cursor=0
 while(cursor<path.length){
  const previous=frames.at(-1),gap=previous.b.indexOf(0),delta=path[cursor]-gap
  let end=cursor
  while(e.line&&end+1<path.length&&path[end+1]-path[end]===delta)end++
  const dest=path[end],pairs=spec.train({b:previous.b,n},dest,e.line)
  if(!pairs.length||pairs.length!==end-cursor+1)return
  const b=previous.b.slice()
  for(const [a,d] of pairs){b[d]=b[a];b[a]=0}
  cursor=end+1
  const dir=delta===1?'左':delta===-1?'右':delta>0?'上':'下'
  frames.push({b,step:cursor,pairs,from:dest,label:'点 '+previous.b[dest]+' 向'+dir+'推 '+pairs.length+' 块'})
 }
 const outline=guide?'<select id="routePart" aria-label="选择预演段落">'+guide.list.map((title,i)=>'<option value="'+i+'"'+(i===guide.index?' selected':'')+'>'+title+'</option>').join('')+'</select><small id="routeWhy">'+guide.note+'</small>':''
 modal(guide?'分段预演':'路线预演','<section id="routeView"><div id="routeBoard" class="puzzleBoard slideBoard" inert></div><div id="routeNotes">'+outline+'<b id="routeInfo"></b><span id="routeText"></span>'+
  '<input type="range" id="routeIndex" min="0" max="'+(frames.length-1)+'" value="0" aria-label="预演推数">'+
  '<div class="routeNav"><button id="routeBack">上一步</button><button id="routeAuto">播放</button><button id="routeNext">下一步</button></div>'+
  '<button id="routeStart" class="primary">回到原盘跟练</button><small>'+(guide?.rest?'从当前进度预演。':'')+'预演不会移动原盘或增加步数。</small></div></section>')
 const el=q('routeBoard'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 el.style.setProperty('--n',n);el.style.setProperty('--gap',n>10?'2px':n>6?'4px':'6px')
 el.dataset.size=n
 let index=0,timer
 function stop(){
  clearInterval(timer);timer=null
  if(q('routeAuto'))q('routeAuto').textContent=index===frames.length-1?'重播':'播放'
 }
 function show(next){
  const f=frames[next],state={b:f.b,n},opts={col:e.col}
  spec.view(state,opts).render(el)
  if(next===index+1&&!reduced)spec.afterDraw(el,state,{shift:{pairs:f.pairs,fraction:0}})
  if(guide){
   for(const j of guide.part.locked)el.children[j].classList.add('walkLocked')
   if(guide.part.target.length<=2)for(const j of guide.part.target){
    el.children[j].classList.add('walkGoal')
    el.children[f.b.indexOf(j+1)].classList.add('walkTile')
   }
  }
  const upcoming=frames[next+1]
  if(upcoming){
   if(guide)for(const [j] of upcoming.pairs)el.children[j].classList.add('walkTrain')
   el.children[upcoming.from].classList.add(guide?'walkPick':'selected')
  }
  q('routeInfo').textContent=next+' / '+(frames.length-1)+' 推 · '+f.step+' / '+path.length+' 步'
  q('routeText').textContent=upcoming?'接下来'+upcoming.label:spec.cost(f.b,n)?'本段结束，可从原盘跟练。':'全部归位！'
  q('routeIndex').value=index=next
  q('routeBack').disabled=!index;q('routeNext').disabled=!upcoming
  if(!upcoming)stop()
  else if(!timer)q('routeAuto').textContent='播放'
 }
 if(guide)q('routePart').onchange=ev=>{
  stop();q('modal').removeEventListener('close',stop)
  guide.change(+ev.target.value)
 }
 q('routeIndex').oninput=ev=>{stop();show(+ev.target.value)}
 q('routeBack').onclick=()=>{stop();show(index-1)}
 q('routeNext').onclick=()=>{stop();show(index+1)}
 q('routeAuto').onclick=()=>{
  if(timer)return stop()
  if(index===frames.length-1)show(0)
  q('routeAuto').textContent='暂停'
  timer=setInterval(()=>{if(!el.isConnected||!q('modal').open||document.hidden)return stop();show(index+1)},850)
 }
 q('routeStart').onclick=()=>{stop();q('modal').close();follow()}
 q('modal').addEventListener('close',stop,{once:true})
 show(0)
}
