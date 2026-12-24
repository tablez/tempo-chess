'use strict'
function startChess(){
 $('chessLoading').remove();$('app').hidden=false
 const entry=Tempo.intent()
 const saved=read('current',null)
 let opts=null
 const raw=Tempo.raw('current')
 if(raw!==null&&raw.trim()!=='null'){
  try{opts=validate(saved)}catch{return Tempo.unreadable('current',raw)}
 }
 Engine.init()
 newGame(opts?.mode||'study',{...opts,paused:true,skip:true})
 if(location.hash==='#academy'){
  history.replaceState(null,'',location.pathname+location.search)
  openCourse()
  return courseMenu()
 }
 if(!entry&&read('inCourse',false)){const id=drills.findIndex(d=>d.fen===read('drill',null));if(id>=0)enterDrill(id);else openCourse()}
 if(entry?.action==='resume')write('inCourse',false)
 if(entry?.action==='resume'&&entry.id!=='active'){
  try{
   const target=validate(shelf.find(r=>r.id===entry.id))
   if(target.result!=='*')throw Error()
   if(moves.length&&activeId!==target.id){
    archive(false)
    if(!read('games',[]).some(x=>x.id===activeId&&matches(x,snapshotGame())))return toast('存储空间不足，当前局已保留。')
   }
   if(!write('current',target))return toast('无法切换，当前局已保留。')
   newGame(target.mode,{...target,paused:true,skip:true})
   toast('已载入存档，可以继续下棋。')
  }catch{toast('这份存档无法续下，当前局已保留。')}
  return
 }
 if(entry?.action==='library')return library()
 if(['replay','review'].includes(entry?.action)){
  const x=entry.id==='active'?opts:shelf.find(r=>r.id===entry.id)
  try{loadGame(validate(x),entry.action,entry.turn)}catch{toast('这份棋谱无法打开，当前局已保留。')}
  return
 }
 if(opts)toast('已恢复上次对局')
}
openings.forEach(([title],i)=>$('book').add(new Option(title,i)))
$('board').onclick=e=>{const s=e.target.closest('[data-s]')?.dataset.s;if(s)enterMove(s)}
$('tabs').onclick=e=>{
 let m=e.target.dataset.mode
 if(!m)return
 if(m==='course')return course?courseMenu():openCourse()
 if(course)closeCourse()
 if(m==='review'){if(!rev||rev.replay)review(rev?.at||1);return}
 if(m===mode){if(rev)$('leave').click();return}
 newGame(m)
}
$('level').onchange=()=>{level=$('level').selectedIndex;autosave()}
$('book').onchange=()=>newGame('study',{opening:+$('book').value})
$('side').onclick=()=>newGame(mode,{color:opponent(color),route})
$('switchGame').onclick=Tempo.home
$('personalize').onclick=appearance
$('rotate').onclick=()=>{view=opponent(view);selected=null;draw();if(branch?.compare)compareArrows();else if(branch)arrow(branch.custom?null:branch.line[branch.path.length],view)}
$('close').onclick=()=>$('modal').close()
$('modal').addEventListener('click',e=>{if(e.target===$('modal')&&e.clientX<$('modal').getBoundingClientRect().left)$('modal').close()})
$('restart').onclick=()=>newGame(mode,{route})
$('undo').onclick=undo;$('hint').onclick=hint
for(let k of ['auto','silent'])$(k).onchange=()=>{
 pref[k]=$(k).checked;write('settings',pref);paused=false;renderTurn()
}
$('engineInfo').onclick=()=>{
 if(!navigator.onLine&&!Engine.ready)toast('正在使用本机分析，联网后可加载 Stockfish 17.1。')
 else if(Engine.broken)Engine.retry()
 else if(!Engine.ready)toast((Engine.fast?'Stockfish 10 已可用。':'轻量估算已可用。')+'完整引擎正在后台加载，完成后自动切换。')
 else toast('Stockfish 17.1 Lite · 在浏览器本地计算，分数以白方为正')
}
window.addEventListener('offline',engineStatus)
window.addEventListener('online',()=>{if(Engine.broken)Engine.retry();engineStatus()})
window.addEventListener('enginechange',engineStatus)
engineStatus()

if(!window.chessAssetMissing){
 startChess()
 Tempo.warm('chess')
}else $('chessLoading').firstChild.textContent='部分游戏文件未载入，请检查连接并重试。 '
