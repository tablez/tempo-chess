import {beginTurn,addTurn,storeFilm,movieLinks} from './puzzle-tape.js?rev=zc24'
import {stamp,checkpoint,remember,rewind,hasWork,swap,isPlayable,activeKey} from './progress-store.js?rev=zc11'
import {panel,report,trace,celebrate,freeze} from './finish.js?rev=zc37'
import {tutor} from './hint-panel.js?rev=zc37'
export function shuffle(a){
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
export function puzzle(spec){
 return ctx=>{
  const {q,btn,get,put,action,modal,toast,name,k,options,download,esc}=ctx
  let stats=get('scores',[]),s=get('active',null),paused=false,extra={}
  const mine=k==='mines'
  const raw=()=>{try{return localStorage.getItem(activeKey(k))}catch{return null}}
  let snapshot=raw(),unsaved=false,scoreSaved=true,showTimer,stopTrace
  const skin=document.createElement('link')
  skin.rel='stylesheet';skin.href='finish.css?rev=zc36';document.head.append(skin)
  const coach=tutor(k,{draw,save,spec,modal,live:state=>state===s&&!paused&&!s.result&&snapshot===raw()})
  const guide=spec.trainer?.({spec,modal,draw,save,toast,resetHint:coach.reset,live:state=>state===s&&!paused&&!s.result&&snapshot===raw()})
  function cancelReport(){clearTimeout(showTimer)}
  function review(){
   cancelReport()
   stopTrace=trace(ctx,s,spec,preferences,draw)
  }
  function results(fresh=false){
   cancelReport()
   if(!s.result||q('modal').open||!q('report'))return
   report(ctx,s,spec,stats,start,review,fresh,scoreSaved)
  }
  function announce(){
   celebrate(q('board'),k,s)
   showTimer=setTimeout(()=>results(true),matchMedia('(prefers-reduced-motion: reduce)').matches?180:s.result===1?920:720)
  }
  document.addEventListener('pointerdown',e=>{if(s?.result&&e.target.closest('button:not([data-i]),select,a'))cancelReport()},true)
  document.addEventListener('keydown',e=>{if(s?.result&&['Escape','Enter',' '].includes(e.key))cancelReport()},true)
  window.addEventListener('pagehide',cancelReport)
  if(snapshot!==null&&!isPlayable(k,s)){
   document.querySelector('.stage').hidden=true
   q('left').innerHTML='<section class="panel"><h2>上次进度无法读取</h2><p>已保留原始数据，先到进度中心下载备份。</p><a href="progress.html">打开进度中心</a></section>'
   return
  }
  document.querySelector('.room').classList.add(k+'Room','logicRoom')
  if(k==='sudoku'){
   const frame=document.createElement('div')
   frame.className='numberFrame'
   frame.innerHTML=['123456789','ABCDEFGHI'].map((axis,i)=>'<div aria-hidden="true" class="numberAxis '+(i?'vertical':'')+'">'+Array.from(axis,c=>'<span>'+c+'</span>').join('')+'</div>').join('')
   const board=q('board')
   board.replaceWith(frame);frame.appendChild(board)
  }
  const preferences=()=>k==='sudoku'?{cellFirst:get('cellFirst',false),candidates:get('candidates',0)}:k==='slide'?{col:get('byColumn',false),line:get('lineMove',true)}:mine?{lens:get('lens',false)===true}:{}
  extra=preferences()
  let desired=s?.level
  paused=!!s?.paused
  if(!Array.isArray(stats))stats=[]
  q('modes').innerHTML=btn('shelf','进度中心')+btn('rules','规则')
  action('shelf',()=>{
   interrupt();save(true)
   if(!unsaved){location.href='progress.html?rev=zc24&game='+k;return}
   modal('当前进度尚未保存','<p>本机空间不足或已关闭存储。离开前可导出备份，之后在进度中心导入。</p>'+btn('emergency','导出当前进度')+' <a href="progress.html">离开并打开进度中心</a>')
   action('emergency',()=>download({format:'ZChess.Puzzle.1',game:k,state:s},name+'-进度'))
  })
  action('rules',()=>modal(name+' · 玩法','<p>'+spec.rules+'</p>'))
  function save(passive=false){
   if(snapshot!==raw()){
    if(!passive){syncPuzzle();toast('其他页面已更新进度，已重新载入。')}
    return
   }
   s.paused=paused
   unsaved=!put('active',s)
   if(unsaved&&s.tape){
    const old=s.tape
    delete s.tape
    unsaved=!put('active',s)
    if(unsaved)s.tape=old
    else toast('空间不足，优先保存当前棋盘。此前操作将无法回放。')
   }
   if(!unsaved)snapshot=JSON.stringify(s)
   else if(!passive)toast('无法写入本机，可点进度中心导出备份。')
  }
  function syncPuzzle(){
   const latest=get('active',null)
   if(!isPlayable(k,latest))return
   const text=raw()
   if(text===snapshot)return
   snapshot=text
   if(JSON.stringify({...s,elapsed:0})===JSON.stringify({...latest,elapsed:0})){
    s.elapsed=Math.max(s.elapsed,latest.elapsed);q('time').textContent=stamp(s.elapsed);return
   }
   if(q('results')&&q('modal').open)q('modal').close()
   coach.reset();s=latest;scoreSaved=true;paused=!!s.paused;desired=s.level;extra=preferences();draw()
  }
  function start(level,logic=!!s?.logic,replay=null,fromHit=false){
   const next={...spec.make(level),level,elapsed:0,moves:0,hints:0,updated:Date.now()}
   if(mine&&logic)next.logic=true
   if(replay&&k==='slide'){
    if(!isPlayable(k,{...next,b:replay.b})||!spec.cost(replay.b,next.n))return toast('无法还原原题，请检查存档。')
    Object.assign(next,{b:replay.b.slice(),priorPushes:replay.priorPushes,retry:true,started:true})
   }else if(replay){
    Object.assign(next,spec.restart(replay,fromHit))
    if(!fromHit){
     const tape=beginTurn(k,next)
     spec.reveal(next,next.first);next.moves=1;next.started=true
     addTurn(k,next,tape,next.first)
    }
   }
   const retained=hasWork(s)
   if(s){
    try{swap(k,next,s,snapshot)}
    catch(err){toast(err.message);return}
    snapshot=JSON.stringify(next)
   }
   desired=level;scoreSaved=true
   coach.reset();s=next
   extra=preferences();paused=false;save();draw()
   if(fromHit){
    extra.review={cell:replay.finalMove.cell,chord:replay.finalMove.chord}
    q('hint')?.click()
   }
   if(retained)toast('上一局已保留，随时可在进度中心继续。')
  }
  function change(fn,record=true,cell){
   if(s.result||paused)return
   if(snapshot!==raw()){syncPuzzle();toast('其他页面已更新进度，请重新确认。');return}
   const prev=record&&spec.undo?checkpoint(s):null
   const tape=record?beginTurn(k,s):null
   let result=fn()
   if(result===false)return
   if(record){
    coach.moved(s,extra)
    s.started=true;s.moves+=Number.isInteger(result)&&result>0?result:1
    if(prev)remember(s,prev)
    addTurn(k,s,tape,cell)
   }
   if(record||!mine&&extra.mark)s.updated=Date.now()
   if(s.result){
    s.finishedAt=Date.now()
    save()
    const recent=get('scores',null)
    const safe=Array.isArray(recent)||Tempo.raw(k+'.scores')===null
    const row={...(k==='sudoku'&&s.lesson?{lesson:true}:{}),...(k==='slide'&&s.walk?{guided:true}:{}),...(k==='slide'&&s.retry?{retry:true}:{}),...(mine?{...(s.logic?{logic:true}:{}),...(s.retry?{retry:true}:{}),...(Number.isInteger(s.first)?{first:s.first}:{})}:{}),date:s.finishedAt,level:s.level,elapsed:s.elapsed,moves:s.moves,...(s.title?{title:s.title}:{}),...(k==='slide'?{pushes:s.pushes??s.moves}:{}),result:s.result,hints:s.hints}
    const next=[row,...(Array.isArray(recent)?recent:[])].slice(0,500)
    scoreSaved=!unsaved&&safe&&put('scores',next)
    if(scoreSaved){
     stats=next
     if(!storeFilm(k,s,row))toast('已记录成绩，回放未能保存。')
    }
    else toast('成绩未写入，请检查本机存储。')
   }else save()
   draw()
   if(s.result)announce()
  }
  let touchPress=false,holdTimer,cancelGesture
  function interrupt(){
   clearTimeout(holdTimer)
   cancelGesture?.()
  }
  function draw(){
   cancelReport();stopTrace?.();stopTrace=null
   clearTimeout(holdTimer)
   cancelGesture=null
   let level=spec.levels[s.level],board=q('board')
   if(k==='slide'&&s.retry)level='同题自测 · '+level
   if(mine)level=(s.retry?'重练 · ':'')+(s.logic?'纯推理':'经典')+' · '+level
   q('north').innerHTML='<b class="puzzleName">'+(s.title?esc(s.title)+' · ':'')+level+'</b><span id="time">'+stamp(s.elapsed)+'</span>'
   if(k==='sudoku'){
    q('time').insertAdjacentHTML('beforebegin',btn('sdkLessons','技巧课 ↗','primary'))
    action('sdkLessons',()=>{
     interrupt();save(true)
     if(unsaved){toast('进度尚未保存，请先到进度中心导出备份。');return}
     location.href='sudoku-study.html?rev=zc38'
    })
   }
   q('south').innerHTML='<b>'+(k==='slide'?(s.pushes??s.moves)+' 推 · ':'')+s.moves+' 步</b><small>'+spec.status(s)+'</small>'
   if(mine&&!paused&&!s.result){
    const safe=s.open.filter(Boolean).length,total=s.n*s.n-s.count
    q('south').innerHTML='<b>安全格 '+safe+' / '+total+'</b><small>'+spec.status(s)+'</small><span class="mineMeter"><i style="width:'+safe*100/total+'%"></i></span>'
   }
   if(s.result&&k==='sudoku')extra=preferences()
   let data=spec.view(s,extra)
   const title=paused?'已暂停':k==='slide'?(s.n*s.n-1)+' Puzzle':k==='sudoku'?'数字键盘':'扫雷'
   const setup='<div class="puzzleSetup"><select aria-label="'+(k==='slide'?'棋盘尺寸':'难度')+'" id="level">'+options(spec.levels,desired)+'</select>'+btn('new',s.level===desired?'新局':'开始','primary')+(!s.result?btn('pause',paused?'继续':'暂停'):'')+'</div>'
   const variants=mine?'<div class="mineModes" aria-label="切换模式并开新局"><button id="classic" aria-pressed="'+(!s.logic)+'">经典随机</button><button id="logical" aria-pressed="'+!!s.logic+'">纯推理挑战</button></div>':''
   const actions=(spec.undo?btn('undo','撤销')+btn('redo','重做'):'')+btn('hint','提示')
   const hintText='<p class="puzzleHint" aria-live="polite">'+(data.tip||'')+'</p>'
   let controls=''
   if(!s.result&&!paused){
    if(k==='sudoku')controls='<div class="pad">'+data.keypad+'<div class="sudokuActions">'+data.tools+actions+'</div>'+hintText+data.detail+'</div>'
    else if(k==='slide')controls='<div class="slideControls">'+data.tools+actions+'</div>'+hintText+data.mode
    else controls='<div class="mineControls">'+data.tools+actions+'</div>'+hintText
   }
   q('left').innerHTML='<section class="panel puzzlePanel">'+(s.result?panel(k,s,btn):'<h2>'+title+'</h2>')+variants+controls+setup+(k==='slide'&&!s.result&&!paused?data.detail:'')+'</section><small>已用提示 '+s.hints+' 次　·　'+(mine?s.moves+' 步　·　':'')+(unsaved?'未保存，请检查本机空间':s.result&&!scoreSaved?'成绩未保存':'本机自动保存')+'</small>'
   if(k==='slide'){
    document.title='Z·Chess · '+(s.n*s.n-1)+' Puzzle'
    document.querySelector('.roomHead strong').textContent=(s.n*s.n-1)+' Puzzle'
   }
   board.className='puzzleBoard '+k+'Board'+(s.result===1?' cleared':s.result===-1?' lostBoard':'')
   if(s.result){action('report',()=>results());action('trace',review)}
   board.style.setProperty('--n',s.n)
   board.dataset.size=s.n
   if(k==='sudoku'){
    const i=extra.i
    document.querySelectorAll('.numberAxis span').forEach((el,index)=>el.classList.toggle('active',!paused&&i!==undefined&&(index===i%9||index===9+Math.floor(i/9))))
   }
   board.style.setProperty('--gap',s.n>10?'2px':s.n>6?'4px':'6px')
   if(paused)board.innerHTML='<strong>已暂停</strong>'
   else if(data.render)data.render(board)
   else board.innerHTML=data.html
   board.classList.toggle('paused',paused)
   if(!paused)spec.afterDraw?.(board,s,extra)
   if(s.result)freeze(board)
   q('level').onchange=e=>{desired=+e.target.value;q('new').textContent=desired===s.level?'新局':'开始'}
   if(q('undo'))q('undo').disabled=!s.past?.length
   if(q('redo'))q('redo').disabled=!s.future?.length
   action('new',()=>start(+q('level').value))
   if(mine){
    action('logical',()=>{if(!s.logic)start(desired,true)})
    action('classic',()=>{if(s.logic)start(desired,false)})
   }
   action('pause',()=>{coach.reset();paused=!paused;s.updated=Date.now();save();draw()})
   for(const id of ['undo','redo'])action(id,()=>{
    if(snapshot!==raw()){syncPuzzle();return}
    const tape=beginTurn(k,s)
    if(!rewind(s,id==='redo'))return toast('这一步无法恢复，当前进度已保留。')
    coach.reset();addTurn(k,s,tape,null,id==='undo')
    s.updated=Date.now();extra=preferences();save();draw()
   })
   coach.paint(s,extra,board,paused)
   guide?.paint(s,extra,board,paused)
   if(!paused&&!s.result){
    let origin=null
    if(k==='mines'){
     board.onpointerdown=e=>{
      clearTimeout(holdTimer)
      touchPress=e.pointerType==='touch'
      delete board.dataset.held
      const tile=e.target.closest('[data-i]')
      if(extra.lens||!touchPress||!tile||s.open[+tile.dataset.i])return
      origin=[e.clientX,e.clientY]
      holdTimer=setTimeout(()=>{
       if(!tile.isConnected||q('modal').open)return
       spec.tap(s,+tile.dataset.i,extra,change,true)
       // The tap renders a new board before touch release.
       board.dataset.held=tile.dataset.i
      },430)
     }
     cancelGesture=()=>{
      if(origin)board.dataset.held='cancelled'
      origin=null;clearTimeout(holdTimer)
     }
     board.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>10)cancelGesture()}
     board.onpointercancel=cancelGesture
     board.onpointerup=()=>{origin=null;clearTimeout(holdTimer)}
    }
    board.onclick=e=>{
     const el=e.target.closest('[data-i]')
     if(!el)return
     if(board.dataset.held!==undefined&&e.detail){delete board.dataset.held;return}
     spec.tap(s,+el.dataset.i,extra,change,false)
    }
    board.oncontextmenu=e=>{e.preventDefault();let el=e.target.closest('[data-i]');if(el&&k==='mines'&&!touchPress)spec.tap(s,+el.dataset.i,extra,change,true)}
    const state=s
    cancelGesture=spec.bind?.(s,extra,change,mine?{...ctx,current:()=>state===s&&!paused&&!s.result&&snapshot===raw()}:ctx)??cancelGesture
   }else board.onclick=board.oncontextmenu=board.onpointerdown=board.onpointerup=board.onpointerover=board.onpointerleave=board.onpointermove=board.onpointercancel=board.onlostpointercapture=null
  }
  action('library',()=>{
   const history=stats.filter(x=>x&&Number.isInteger(x.level)&&[1,-1].includes(x.result)&&[x.date,x.moves,x.elapsed,x.pushes??0,x.hints??0].every(Number.isSafeInteger))
   let won=history.filter(x=>x.result===1)
   function item(x,j){
    const date=new Date(x.date).toLocaleString('zh-CN')
    const status=spec.levels[x.level]+' · '+(x.result===1?'成功':'失败')
    const film=movieLinks(k,x)
    if(mine){
     const practice=x.logic&&film.includes('filmLinks')?btn('practice'+j,'重练本题','practiceMine'):''
     return '<div class="record mineRecord"><b>'+(x.logic?'纯推理':'经典')+(x.retry?' 重练':'')+' · '+status+'</b><small>'+date+'</small><span>'+stamp(x.elapsed)+' · '+x.moves+' 步 · 提示 '+x.hints+' 次</span><div class="mineLinks">'+film+practice+'</div></div>'
    }
    return '<div class="record">'+date+' · '+status+(x.lesson?' · 技巧课':'')+(x.retry?' · 自测':'')+(x.guided?' · 带练':'')+'<br>'+stamp(x.elapsed)+' · '+(k==='slide'?(x.pushes??x.moves)+' 推 · ':'')+x.moves+' 步 · 提示 '+x.hints+' 次'+film+'</div>'
   }
   modal(name+' · 本地战绩','<p>最近 '+history.length+' 局 · 完成 '+won.length+' 局'+(mine?'<br><small>最佳用时只统计无提示首玩</small>':'')+'</p>'+spec.levels.map((v,i)=>{
    const records=won.filter(x=>x.level===i&&!x.hints&&!x.retry).sort((a,b)=>a.elapsed-b.elapsed)
    if(mine)return '<div class="spread mineBest"><b>'+v+'</b>'+[false,true].map(logic=>{
     const top=records.find(x=>!!x.logic===logic)
     return '<small>'+(logic?'推理':'经典')+' '+(top?stamp(top.elapsed):'—')+'</small>'
    }).join('')+'</div>'
    const best=records[0]
    return '<div class="spread"><b>'+v+'</b><small>无提示最佳　'+(best?stamp(best.elapsed):'—')+'</small></div>'
   }).join('')+'<p class="filmCaption">本机保留最近 30 局操作记录。蓝色表示未查看，灰色表示已打开。旧局仅保留成绩。</p>'+btn('export','导出成绩 JSON')+history.slice(0,60).map(item).join(''))
   if(mine)history.slice(0,60).forEach((row,j)=>action('practice'+j,async ev=>{
    const button=ev.currentTarget
    try{
     const seed=await spec.practice(row)
     if(button.isConnected&&q('modal').open){q('modal').close();start(row.level,true,{level:row.level,logic:true,...seed})}
    }catch{button.textContent='无法验证原题';button.disabled=true}
   }))
   action('export',()=>download(stats,name+'-成绩'))
  })
  const eventIsForm=e=>e.ctrlKey||e.metaKey||e.altKey||['SELECT','TEXTAREA','INPUT'].includes(e.target.tagName)
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape')interrupt()
   if((e.ctrlKey||e.metaKey)&&!e.altKey&&!q('modal').open&&!paused&&!s.result&&spec.undo&&/^[zy]$/i.test(e.key)){
    e.preventDefault()
    q(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo')?.click()
    return
   }
   if(paused||s.result||q('modal').open||eventIsForm(e))return
   spec.key?.(s,e,extra,change)
  })
  setInterval(()=>{
   if((s.started||s.moves)&&!s.result&&!paused&&!document.hidden&&!q('modal').open){
    s.elapsed++;q('time').textContent=stamp(s.elapsed);if(!(s.elapsed%5))save(true)
   }
  },1000)
  window.addEventListener('blur',interrupt)
  document.addEventListener('visibilitychange',()=>{if(document.hidden){interrupt();save(true)}})
  window.addEventListener('pagehide',()=>{interrupt();save(true)})
  window.addEventListener('pageshow',e=>{if(e.persisted){syncPuzzle();if(q('modal').open&&q('export'))q('library').click();else if(q('results')&&q('modal').open)report(ctx,s,spec,stats,start,review,false,scoreSaved)}})
  window.addEventListener('storage',e=>{
   if(e.key==='tempo.'+k+'.active')syncPuzzle()
   if(e.key==='tempo.'+k+'.scores'){const latest=get('scores',[]);if(Array.isArray(latest))stats=latest}
  })
  if(s)draw()
  else start(spec.defaultLevel??0)
  if(new URLSearchParams(location.search).get('history')==='1'){
   const path=new URL(location.href)
   path.searchParams.delete('history')
   history.replaceState(null,'',path)
   q('library').click()
  }
 }
}
