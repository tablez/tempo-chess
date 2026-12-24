const stamp=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
export function shuffle(a){
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
export function puzzle(spec){
 return ctx=>{
  const {q,btn,get,put,action,modal,toast,name,k,options,download}=ctx
  let stats=get('scores',[]),s=get('active',null),paused=false,undo=[],hint='',extra={}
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
   s=latest;paused=!!s.paused;desired=s.level;extra={};undo=[];hint='';draw()
  }
  function start(level){
   desired=level
   s={...spec.make(level),level,elapsed:0,moves:0,hints:0}
   extra={};paused=false;hint='';undo=[];save();draw()
  }
  function change(fn,record=true){
   if(s.result||paused)return
   const prev=record&&spec.undo?structuredClone(s):null
   let result=fn()
   if(result===false)return
   if(record){
    if(prev){undo.push(prev);if(undo.length>80)undo.shift()}
    s.started=true;s.moves++;hint=''
   }
   if(s.result){
    const recent=get('scores',stats)
    if(Array.isArray(recent))stats=recent
    stats.unshift({date:Date.now(),level:s.level,elapsed:s.elapsed,moves:s.moves,result:s.result,hints:s.hints})
    stats=stats.slice(0,500);if(!put('scores',stats))toast('成绩保存失败，请检查本机空间')
   }
   save();draw()
  }
  function draw(){
   let level=spec.levels[s.level],board=q('board')
   q('north').innerHTML='<b>'+level+'</b><span id="time">'+stamp(s.elapsed)+'</span>'
   q('south').innerHTML='<b>'+s.moves+' 步</b><small>'+spec.status(s)+'</small>'
   let data=spec.view(s,extra)
   q('left').innerHTML='<div class="panel"><div class="kicker">Z·Chess　 /　 '+name+'</div><h2>'+(s.result?s.result===1?'挑战成功':'踩到地雷':paused?'已暂停':'第 '+(s.moves+1)+' 步')+'</h2><p>'+spec.rules+'</p><div class="row wrap"><select aria-label="难度" id="level">'+options(spec.levels,desired)+'</select>'+btn('new','新局','primary')+(!s.result?btn('pause',paused?'继续':'暂停'):'')+'</div></div>'+
   (s.result?'':paused?'':'<div class="panel"><div class="row wrap">'+(spec.undo?btn('undo','撤销'):'')+btn('hint','提示')+data.tools+'</div><p>'+hint+'</p></div>')+'<small>本机自动保存 · 本局已使用 '+s.hints+' 次提示</small>'
   board.className='puzzleBoard '+k+'Board'
   board.style.setProperty('--n',s.n)
   board.innerHTML=paused?'<strong>已暂停</strong>':data.html
   board.classList.toggle('paused',paused)
   q('level').onchange=e=>{desired=+e.target.value}
   if(q('undo'))q('undo').disabled=!undo.length
   action('new',()=>{if(!s.moves||s.result||confirm('结束当前挑战，开始新局？'))start(+q('level').value)})
   action('pause',()=>{paused=!paused;save();draw()})
   action('undo',()=>{
    if(!undo.length)return toast('当前没有可撤销的步骤')
    let {elapsed,hints}=s
    s={...undo.pop(),elapsed,hints,started:true};extra={};hint='';save();draw()
   })
   action('hint',()=>{s.hints++;hint=spec.hint(s,extra);save();draw()})
   if(!paused&&!s.result){
    let origin=null
    if(k==='slide'){
     board.onpointerdown=e=>{const el=e.target.closest('[data-i]');if(el&&e.button===0)origin={i:+el.dataset.i,x:e.clientX,y:e.clientY}}
     board.onpointercancel=()=>{origin=null}
     board.onpointerup=e=>{
      if(!origin)return
      const {i,x,y}=origin;origin=null
      const dx=e.clientX-x,dy=e.clientY-y
      if(Math.max(Math.abs(dx),Math.abs(dy))<16)return
      const step=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*s.n
      const blank=s.b.indexOf(0),from=i===blank?blank-step:i
      if(from+step===blank)spec.tap(s,from,extra,change,false)
     }
    }
    board.onclick=e=>{let el=e.target.closest('[data-i]');if(el)spec.tap(s,+el.dataset.i,extra,change,false)}
    board.oncontextmenu=e=>{e.preventDefault();let el=e.target.closest('[data-i]');if(el&&k==='mines')spec.tap(s,+el.dataset.i,extra,change,true)}
    spec.bind?.(s,extra,change,ctx)
   }else board.onclick=board.oncontextmenu=board.onpointerdown=board.onpointerup=null
  }
  action('library',()=>{
   let won=stats.filter(x=>x.result===1)
   modal(name+' · 本地战绩','<p>最近 '+stats.length+' 局 · 完成 '+won.length+' 局</p>'+spec.levels.map((v,i)=>{
    const best=won.filter(x=>x.level===i&&!x.hints).sort((a,b)=>a.elapsed-b.elapsed)[0]
    return '<div class="spread"><b>'+v+'</b><small>无提示最佳　'+(best?stamp(best.elapsed):'—')+'</small></div>'
   }).join('')+btn('export','导出成绩 JSON')+stats.slice(0,60).map(x=>'<div class="record">'+new Date(x.date).toLocaleString('zh-CN')+' · '+spec.levels[x.level]+' · '+(x.result===1?'成功':'失败')+'<br>'+stamp(x.elapsed)+' · '+x.moves+' 步 · 提示 '+x.hints+' 次</div>').join(''))
   action('export',()=>download(stats,name+'-成绩'))
  })
  document.addEventListener('keydown',e=>{
   if(paused||s.result||q('modal').open||e.target.tagName==='SELECT')return
   spec.key?.(s,e,extra,change)
  })
  setInterval(()=>{
   if((s.started||s.moves)&&!s.result&&!paused&&!document.hidden&&!q('modal').open){
    s.elapsed++;q('time').textContent=stamp(s.elapsed);if(!(s.elapsed%5))save(true)
   }
  },1000)
  window.addEventListener('pagehide',()=>save(true))
  window.addEventListener('pageshow',e=>{if(e.persisted)syncPuzzle()})
  window.addEventListener('storage',e=>{
   if(e.key==='tempo.'+k+'.active')syncPuzzle()
   if(e.key==='tempo.'+k+'.scores')stats=get('scores',[])
  })
  if(s){try{draw()}catch{start(spec.defaultLevel??0);toast('存档无法读取，已创建新题')}}else start(spec.defaultLevel??0)
 }
}
