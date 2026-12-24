'use strict'
function startChess(){
 $('chessLoading').remove();$('app').hidden=false
 Engine.init()
 const saved=read('current',null)
 let opts=null
 if(saved)try{opts=validate(saved)}catch{toast('上次的自动存档无法加载')}
 newGame(opts?.mode||'study',{...opts,paused:true,skip:true})
 if(read('inCourse',false)){const id=drills.findIndex(d=>d.fen===read('drill',null));if(id>=0)enterDrill(id);else openCourse()}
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
 if(!Engine.ready)Engine.retry()
 else toast('Stockfish 17.1 Lite · 在浏览器本地计算，分数以白方为正')
}
window.addEventListener('enginechange',engineStatus)
engineStatus()

startChess()
Tempo.warm('chess')
