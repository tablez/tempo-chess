const stamp=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
export function shuffle(a){
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
export function puzzle(spec){
 return ctx=>{
  const {q,btn,get,put,action,modal,toast,name,k,options,download}=ctx
  let stats=get('scores',[]),s=get('active',null),paused=false,undo=[],hint='',extra={}
  document.querySelector('.room').classList.add(k+'Room','logicRoom')
  if(k==='sudoku'){
   const frame=document.createElement('div')
   frame.className='numberFrame'
   frame.innerHTML=['123456789','ABCDEFGHI'].map((axis,i)=>'<div aria-hidden="true" class="numberAxis '+(i?'vertical':'')+'">'+Array.from(axis,c=>'<span>'+c+'</span>').join('')+'</div>').join('')
   const board=q('board')
   board.replaceWith(frame);frame.appendChild(board)
  }
  const preferences=()=>k==='sudoku'?{cellFirst:get('cellFirst',false),candidates:get('candidates',0)}:k==='slide'?{col:get('byColumn',false),line:get('lineMove',true)}:{}
  extra=preferences()
  let desired=s?.level
  paused=!!s?.paused
  if(!Array.isArray(stats))stats=[]
  q('modes').innerHTML=btn('rules','玩法说明')
  action('rules',()=>modal(name+' · 玩法','<p>'+spec.rules+'</p>'))
  let snapshot=JSON.stringify(s)
  function save(passive=false){
   if(passive&&snapshot!==JSON.stringify(get('active',null)))return
   s.paused=paused
   if(put('active',s))snapshot=JSON.stringify(s)
   else toast('浏览器无法写入进度')
  }
  function syncPuzzle(){
   const latest=get('active',null)
   if(!latest||!Array.isArray(latest.b)&&k!=='mines'||!spec.levels[latest.level])return
   const text=JSON.stringify(latest)
   if(text===snapshot)return
   snapshot=text
   if(JSON.stringify({...s,elapsed:0})===JSON.stringify({...latest,elapsed:0})){
    s.elapsed=Math.max(s.elapsed,latest.elapsed);q('time').textContent=stamp(s.elapsed);return
   }
   s=latest;paused=!!s.paused;desired=s.level;extra=preferences();undo=[];hint='';draw()
  }
  function start(level){
   desired=level
   s={...spec.make(level),level,elapsed:0,moves:0,hints:0}
   extra=preferences();paused=false;hint='';undo=[];save();draw()
  }
  function change(fn,record=true){
   if(s.result||paused)return
   const prev=record&&spec.undo?structuredClone(s):null
   let result=fn()
   if(result===false)return
   if(record){
    if(prev){undo.push(prev);if(undo.length>80)undo.shift()}
    s.started=true;s.moves+=Number.isInteger(result)&&result>0?result:1;hint=''
   }
   if(s.result){
    const recent=get('scores',stats)
    if(Array.isArray(recent))stats=recent
    stats.unshift({date:Date.now(),level:s.level,elapsed:s.elapsed,moves:s.moves,...(k==='slide'?{pushes:s.pushes??s.moves}:{}),result:s.result,hints:s.hints})
    stats=stats.slice(0,500);if(!put('scores',stats))toast('成绩保存失败，请检查本机空间')
   }
   save();draw()
  }
  let touchPress=false,holdTimer,cancelGesture
  function interrupt(){
   clearTimeout(holdTimer)
   cancelGesture?.()
  }
  function draw(){
   clearTimeout(holdTimer)
   cancelGesture=null
   let level=spec.levels[s.level],board=q('board')
   q('north').innerHTML='<b>'+level+'</b><span id="time">'+stamp(s.elapsed)+'</span>'
   q('south').innerHTML='<b>'+(k==='slide'?(s.pushes??s.moves)+' 推 · ':'')+s.moves+' 步</b><small>'+spec.status(s)+'</small>'
   let data=spec.view(s,extra)
   const title=s.result?s.result===1?'挑战成功':'踩到地雷':paused?'已暂停':k==='slide'?(s.n*s.n-1)+' Puzzle':k==='sudoku'?'数字键盘':'扫雷'
   const setup='<div class="puzzleSetup"><select aria-label="'+(k==='slide'?'棋盘尺寸':'难度')+'" id="level">'+options(spec.levels,desired)+'</select>'+btn('new',s.level===desired?'新局':'开始','primary')+(!s.result?btn('pause',paused?'继续':'暂停'):'')+'</div>'
   const actions=(spec.undo?btn('undo','撤销'):'')+btn('hint','提示')
   const hintText='<p class="puzzleHint" aria-live="polite">'+(hint||data.tip||'')+'</p>'
   let controls=''
   if(!s.result&&!paused){
    if(k==='sudoku')controls='<div class="pad">'+data.keypad+'<div class="sudokuActions">'+data.tools+actions+'</div>'+hintText+data.detail+'</div>'
    else if(k==='slide')controls='<div class="slideControls">'+data.tools+actions+'</div>'+hintText
    else controls='<div class="mineControls">'+data.tools+actions+'</div>'+hintText
   }
   q('left').innerHTML='<section class="panel puzzlePanel"><h2>'+title+'</h2>'+controls+setup+(k==='slide'&&!s.result&&!paused?data.detail:'')+'</section><small>已用提示 '+s.hints+' 次　·　本机自动保存</small>'
   if(k==='slide'){
    document.title='Z·Chess · '+(s.n*s.n-1)+' Puzzle'
    document.querySelector('.roomHead strong').textContent=(s.n*s.n-1)+' Puzzle'
   }
   board.className='puzzleBoard '+k+'Board'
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
   q('level').onchange=e=>{desired=+e.target.value;q('new').textContent=desired===s.level?'新局':'开始'}
   if(q('undo'))q('undo').disabled=!undo.length
   action('new',()=>{if(!s.moves||s.result||confirm('结束当前挑战，开始新局？'))start(+q('level').value)})
   action('pause',()=>{paused=!paused;save();draw()})
   action('undo',()=>{
    if(!undo.length)return toast('当前没有可撤销的步骤')
    let {elapsed,hints}=s
    s={...undo.pop(),elapsed,hints,started:true};extra=preferences();hint='';save();draw()
   })
   action('hint',()=>{s.hints++;hint=spec.hint(s,extra);save();draw()})
   if(!paused&&!s.result){
    let origin=null
    if(k==='mines'){
     board.onpointerdown=e=>{
      clearTimeout(holdTimer)
      touchPress=e.pointerType==='touch'
      delete board.dataset.held
      const tile=e.target.closest('[data-i]')
      if(!touchPress||!tile||s.open[+tile.dataset.i])return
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
    cancelGesture=spec.bind?.(s,extra,change,ctx)??cancelGesture
   }else board.onclick=board.oncontextmenu=board.onpointerdown=board.onpointerup=board.onpointerover=board.onpointerleave=board.onpointermove=board.onpointercancel=board.onlostpointercapture=null
  }
  action('library',()=>{
   let won=stats.filter(x=>x.result===1)
   modal(name+' · 本地战绩','<p>最近 '+stats.length+' 局 · 完成 '+won.length+' 局</p>'+spec.levels.map((v,i)=>{
    const best=won.filter(x=>x.level===i&&!x.hints).sort((a,b)=>a.elapsed-b.elapsed)[0]
    return '<div class="spread"><b>'+v+'</b><small>无提示最佳　'+(best?stamp(best.elapsed):'—')+'</small></div>'
   }).join('')+btn('export','导出成绩 JSON')+stats.slice(0,60).map(x=>'<div class="record">'+new Date(x.date).toLocaleString('zh-CN')+' · '+spec.levels[x.level]+' · '+(x.result===1?'成功':'失败')+'<br>'+stamp(x.elapsed)+' · '+(k==='slide'?(x.pushes??x.moves)+' 推 · ':'')+x.moves+' 步 · 提示 '+x.hints+' 次</div>').join(''))
   action('export',()=>download(stats,name+'-成绩'))
  })
  const eventIsForm=e=>e.ctrlKey||e.metaKey||e.altKey||['SELECT','TEXTAREA','INPUT'].includes(e.target.tagName)
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape')interrupt()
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
  window.addEventListener('pageshow',e=>{if(e.persisted)syncPuzzle()})
  window.addEventListener('storage',e=>{
   if(e.key==='tempo.'+k+'.active')syncPuzzle()
   if(e.key==='tempo.'+k+'.scores')stats=get('scores',[])
  })
  if(s){try{draw()}catch{start(spec.defaultLevel??0);toast('存档无法读取，已创建新题')}}else start(spec.defaultLevel??0)
 }
}
