'use strict'
let course=null,completed=new Set(read('completed',[])),returnView
const passed=new Set(read('passed',[]))
const curriculum=lessons.concat(tests)
const testStart=ch=>lessons.length+ch*2
function openCourse(index=read('lesson',0)){
 if(!curriculum[index])index=0
 stop();epoch++
 if(!course){
  returnView=view
  if(rev)rev.serial++
  branch=null
 }
 $('modal').close()
 $('app').classList.add('studying')
 $('coursePanel').hidden=$('lessonTools').hidden=false
 selected=null
 const item=curriculum[index],exam=index>=lessons.length
 course={item,index,game:makePosition(item),step:0,path:[],busy:false,done:false,help:false,exam,assisted:false}
 view=item.view||'w'
 for(let el of $('tabs').children)el.classList.toggle('active',el.dataset.mode==='course')
 $('library').hidden=true
 $('chapterName').textContent='第 '+(item.ch+1)+' 章　'+chapters[item.ch][0]
 $('lessonTitle').textContent=(exam?'测验 '+(index-testStart(item.ch)+1):String(index+1).padStart(2,'0'))+'　'+item.title
 $('lessonInfo').textContent=item.principle
 $('task').textContent=item.task
 $('reaction').textContent=$('played').textContent=''
 $('pass').hidden=true
 $('showMove').disabled=$('demo').disabled=false
 $('easier').disabled=!index;$('harder').disabled=exam?index===curriculum.length-1:index===lessons.length-1
 $('easier').textContent=exam?'回到本章':'‹ 上一课'
 $('harder').textContent=exam?'下一题 ›':'下一课 ›'
 $('autosave').textContent='教程与棋局分开保存'
 write('inCourse',true);write('drill',null);write('lesson',index)
 updateSteps();lessonBoard()
}
function updateSteps(){
 let {index,item}=course
 $('stageName').textContent='本章课程'
 $('lessonCount').textContent='累计完成 '+completed.size+' / '+lessons.length
 const first=testStart(item.ch)
 $('checkChapter').textContent='本章测验　'+[first,first+1].filter(i=>passed.has(i)).length+' / 2　→'
 $('checkChapter').onclick=()=>openCourse(passed.has(first)&&!passed.has(first+1)?first+1:first)
 $('steps').replaceChildren()
 lessons.forEach((l,i)=>{
  if(l.ch!==item.ch)return
  let b=button((completed.has(i)?'✓　':'')+l.title,()=>openCourse(i))
  if(index===i)b.className='active'
  $('steps').append(b)
 })
}
function closeCourse(restore=true){
 if(!course)return
 course=null;view=returnView;selected=null;write('inCourse',false)
 $('app').classList.remove('studying')
 $('coursePanel').hidden=$('lessonTools').hidden=true
 $('library').hidden=false
 if(!restore)return
 autosave()
 if(rev){seek(rev.at);if(!rev.replay)scan()}
 else{paused=true;previous=null;renderTurn()}
}
function lessonBoard(anim){
 const c=course,g=c.game
 const saved=[pref.marks,pref.coord]
 pref.marks=true;pref.coord=true
 drawBoard(g,view,selected,c.path.at(-1),anim)
 ;[pref.marks,pref.coord]=saved
 arrow(null,view)
 let target=c.item.solution[c.step]
 if(c.help&&target&&!c.done){
  if(target.length===2)$('board').children[indexOfSquare(target,view==='b')].classList.add('focusCell')
  else arrow(uciMove(target),view)
 }
 if(c.done&&c.item.solution[0].length===2)$('board').children[indexOfSquare(c.item.solution[0],view==='b')].classList.add('focusCell')
 $('north').innerHTML='<img src="'+opponent(view)+'K.svg" alt="">'+sideName(opponent(view))+'<small>教学局面</small>'
 $('south').innerHTML='<img src="'+view+'K.svg" alt="">'+sideName(view)+' · 你<small>'+(c.done?'已完成':c.busy?'示范中':g.in_check()?'正在被将军':'轮到你了')+'</small>'
 $('played').textContent=c.path.map(m=>m.san).join('　')
}
function failLesson(msg){
 $('reaction').textContent=msg
 $('reaction').className='error'
}
function teach(s){
 const c=course
 if(c.busy||c.done||c.demo)return
 const g=c.game,goal=c.item.solution[c.step]
 if(goal.length===2){
  if(s===goal)return finishLesson()
  return failLesson('你点的是 '+s+'。再观察一次坐标和棋子，或点「提示」。')
 }
 if(g.get(s)?.color===g.turn()){
  selected=s===selected?null:s
  lessonBoard()
  if(selected){
   const p=g.get(s),count=g.moves({square:s}).length
   $('reaction').className=''
   $('reaction').textContent=sideName(p.color)+pieceNames[p.type]+' · '+s+(count?'，有 '+count+' 种走法。':'，现在没有合法走法。')
  }
  return
 }
 if(!selected)return failLesson('先选择自己的棋子。你执'+sideName(view)+'。')
 let from=selected
 let choices=g.moves({square:from,verbose:true}).filter(m=>m.to===s)
 if(!choices.length){
  const p=g.get(from)
  const rule={p:'兵直走、斜吃，不能后退或跳过棋子。',r:'车只走横线和竖线，中间不能有棋子。',n:'马要走成 L 形，一边两格，另一边一格。',b:'象沿斜线走，不能穿过阻挡的棋子。',q:'后沿直线或斜线移动，不能越子。',k:'王不能进入受攻击的格子，通常一次只走一格。'}
  return failLesson(g.in_check()?'王正被将军。这步无法应将，试着逃王、吃子或挡住攻击。':p.type==='k'&&Math.abs(from.charCodeAt(0)-s.charCodeAt(0))===2?'这侧无法易位，检查王经过的格子是否受攻击。':rule[p.type]+' 也要检查王是否安全。')
 }
 function decide(m){
  const probe=new Chess(g.fen());probe.move(m)
  const otherMate=c.item.end==='mate'&&c.item.solution.length===1&&probe.in_checkmate()
  if(uci(m)!==goal&&!otherMate){
   selected=null;lessonBoard()
   if(c.drill)return failLesson(drillFeedback(m))
   if(probe.in_stalemate())return failLesson('这会造成逼和。请找一着同时将军、又能封住所有出口的棋。')
  return failLesson(m.san+' 合法，但没有完成指定目标。'+(c.exam?'再试一次或查看提示。':c.item.hint))
  }
  selected=null;c.help=false
  const move=g.move(m);c.path.push(move);c.step++
  if(c.step===c.item.solution.length)return finishLesson(move,uci(m)!==goal)
  c.busy=true;lessonBoard(move)
  $('reaction').className='';$('reaction').textContent='走对了！现在看对方的回应。'
  setTimeout(()=>{
   if(course!==c)return
   const reply=g.move(uciMove(c.item.solution[c.step++]))
   c.path.push(reply);c.busy=false;lessonBoard(reply)
   $('reaction').textContent='对手走了 '+reply.san+'。请继续。'
  },Math.max(850,pref.duration+260))
 }
 if(choices.length>1){
  modal('选择升变棋子')
  for(let m of choices)$('content').append(button(pieceNames[m.promotion],()=>{$('modal').close();if(course===c)decide(m)}))
 }else decide(choices[0])
}
function finishLesson(anim,alternate=false){
 const c=course
 c.done=true;selected=null;lessonBoard(anim)
 if(c.drill){$('task').textContent='✓　找到了首选';return finishDrill()}
 const record=c.exam?passed:completed
 if(!c.exam||!c.assisted)record.add(c.index)
 const ok=write(c.exam?'passed':'completed',[...record])
 $('task').textContent='✓　练习完成'
 $('reaction').className=''
 $('reaction').textContent=(alternate?'你找到了另一种将死。对方没有合法的应将。':c.item.why)+(ok?'':' 此浏览器无法保存进度。')
 $('pass').hidden=false
 if(c.exam){
  $('pass').textContent=c.assisted?'不看提示再试一次 →':c.index%2===0?'下一道测验 →':c.item.ch===7?'进入开局训练 →':'进入下一章 →'
  if(c.assisted)$('reaction').textContent+=' 请再独立完成一次，计入测验进度。'
 }else $('pass').textContent=c.index===lessons.length-1?'进入开局训练 →':'下一课　'+lessons[c.index+1].title+' →'
 $('showMove').disabled=true
 updateSteps()
}
function courseMenu(){
 modal('新手教程 · '+completed.size+' / '+lessons.length)
 const root=$('content')
 root.append(button('四棋学堂 · 分级练习 ↗',()=>location.href='path.html?rev=zc12&game=chess'))
 root.append(button('查看进度与备份',trainingStats))
 for(let [ch,[name,desc]] of chapters.entries()){
  let box=document.createElement('details'),sum=document.createElement('summary')
  let entries=lessons.map((l,i)=>l.ch===ch?i:-1).filter(i=>i>=0)
  sum.textContent=(ch+1)+'　'+name+'　'+entries.filter(i=>completed.has(i)).length+' / '+entries.length
  box.append(sum);box.open=ch===course.item.ch
  const p=document.createElement('p');p.className='note';p.textContent=desc;box.append(p)
  entries.forEach(i=>box.append(button((completed.has(i)?'✓ ':i+1+'  ')+lessons[i].title,()=>openCourse(i))))
  for(let i of [testStart(ch),testStart(ch)+1])box.append(button((passed.has(i)?'✓ ':'')+'测验 '+(i%2+1),()=>openCourse(i)))
  root.append(box)
 }
}
function demonstration(){
 if(course.busy)return
 repeatLesson()
 const c=course
 c.busy=true
 $('showMove').disabled=true;$('demo').disabled=true
 $('reaction').className=''
 $('reaction').textContent='先看示范。看完再亲自试一次。'
 function play(){
  if(c!==course)return
  let u=c.item.solution[c.step]
  if(!u){
   $('task').textContent='示范结束，轮到你试了'
   $('reaction').textContent=c.item.why
   $('pass').hidden=false;$('pass').textContent='我来试试 →'
   $('demo').disabled=false;c.demo=true;c.busy=false;return
  }
  c.help=true;lessonBoard()
  setTimeout(()=>{
   if(c!==course)return
   if(u.length===2){c.step++;play();return}
   let m=c.game.move(uciMove(u));c.path.push(m);c.help=false;c.step++;lessonBoard(m)
   $('reaction').textContent=sideName(m.color)+pieceNames[m.piece]+'从 '+m.from+' 走到 '+m.to+'　'+m.san
   setTimeout(play,Math.max(1000,pref.duration+500))
  },1050)
 }
 play()
}
$('startCourse').onclick=()=>openCourse()
$('lessonMenu').onclick=()=>course.drill?drillMenu():courseMenu()
$('exitLesson').onclick=()=>closeCourse()
$('easier').onclick=()=>moveCourse(-1)
$('harder').onclick=()=>moveCourse(1)
$('replay').onclick=()=>repeatLesson()
$('showMove').onclick=()=>{
 if(course.busy)return
 course.help=true;course.assisted=true;lessonBoard()
 $('reaction').className='';$('reaction').textContent=course.item.hint
}
$('demo').onclick=demonstration
$('pass').onclick=()=>{
 if(course.demo)return repeatLesson()
 if(course.drill)return course.assisted?repeatLesson():enterDrill((course.index+1)%drills.length)
 if(course.exam){
  if(course.assisted)return openCourse(course.index)
  if(course.index%2===0)return openCourse(course.index+1)
  if(course.item.ch===7)return newGame('study',{opening:0,color:'w'})
  return openCourse(lessons.findIndex(l=>l.ch===course.item.ch+1))
 }
 if(course.index+1<lessons.length)return openCourse(course.index+1)
 newGame('study',{opening:0,color:'w'})
}
$('terms').onclick=()=>{
 modal('棋谱和术语速查')
 for(let [title,text] of [
 ['K 王 · Q 后 · R 车 · B 象 · N 马','兵省略字母。e4 表示兵走到 e4，Nf3 表示马走到 f3。'],
 ['x 吃子 · + 将军 · # 将死','Bxf7+ 表示象吃掉 f7 的棋子，同时将军。'],
 ['O-O 短易位 · O-O-O 长易位','王沿底线向车移动两格，车跳到王的另一侧。'],
 ['=Q 升后 · =N 升马','兵到达最后一排必须升变，也可以升为车或象。'],
 ['1. e4 e5　2. Nf3 Nc6','数字是回合数，每回合白方先行。1...e5 指黑方第一步。'],
 ['胜负与和棋','1-0 白胜，0-1 黑胜，1/2-1/2 和棋。逼和、子力不足等局面可能和棋。'],
 ['引擎估值','正分对白方有利，负分对黑方有利。1.00 大约相当于一个兵的优势，评估也考虑位置。'],
 ['开局、中局、残局','开局先争中心、发展棋子、保护王。中局找战术和计划。残局子少时，王也要参与。']
 ]){
  let el=document.createElement('div'),b=document.createElement('b'),p=document.createElement('p')
  b.textContent=title;p.textContent=text;el.append(b,p);$('content').append(el)
 }
}
