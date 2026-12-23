'use strict'
const drills=[],tackled=new Set(read('tackled',[]))
if(typeof critical!=='undefined'){
 for(const [fen,r] of Object.entries(critical)){
  if(!r)continue
  const seq=variation(fen,r.choices[0].pv),backup=variation(fen,r.choices[1].pv)
  const color=fen.split(' ')[1]
  const loss=r.choices[0].cp-r.choices[1].cp
  const move=seq[0]
  drills.push({
   fen,choices:r.choices,head:r.head,position:r.head.join(' '),view:color,
   title:openings[r.opening][0],solution:[uci(move)],
   principle:'这道题来自开局后的引擎推演。先观察将军、吃子和对手的威胁，再选一着。两轮搜索的首选相同。',
   task:sideName(color)+'走棋。找出引擎首选。',
   hint:'留意 '+move.from+' 的'+pieceNames[move.piece]+'。'+idea(fen,move,seq,r.head.length),
   why:move.san+'。'+idea(fen,move,seq,r.head.length)+' 走次选 '+backup[0].san+(loss<5000?' 约差 '+(loss/100).toFixed(2)+' 兵。':' 会改变杀棋评估。')
  })
 }
}
function enterDrill(n=drills.findIndex(x=>!tackled.has(x.fen))){
 if(!drills.length)return
 if(n<0)n=0
 if(!course)openCourse(0)
 else stop()
 $('modal').close();selected=null
 let item=drills[n]
 course={drill:true,index:n,exam:true,item,game:makePosition(item),step:0,path:[],busy:false,done:false,help:false,assisted:false}
 write('drill',item.fen);write('inCourse',true)
 view=item.view
 $('chapterName').textContent='关键一步 · 第 '+(n+1)+' 题'
 $('lessonTitle').textContent=item.title
 $('lessonInfo').textContent=item.principle
 $('task').textContent=item.task
 $('reaction').textContent=$('played').textContent=''
 $('pass').hidden=true
 $('showMove').disabled=$('demo').disabled=false
 $('easier').disabled=!n;$('harder').disabled=n===drills.length-1
 $('easier').textContent='‹ 上一题';$('harder').textContent='下一题 ›'
 $('stageName').textContent='关键一步'
 $('lessonCount').textContent='独立完成 '+tackled.size+' / '+drills.length
 $('steps').replaceChildren()
 $('steps').append(button('选题',drillMenu),button('回到教程',()=>openCourse()))
 $('checkChapter').textContent='查看来路与候选推演 →'
 $('checkChapter').onclick=()=>inspectDrill(item)
 lessonBoard()
}
function inspectDrill(item){
 newGame('free',{moves:item.head.concat(variation(item.fen,item.choices[0].pv)[0].san),color:item.view})
 review(moves.length)
}
function drillMenu(){
 modal('关键一步 · '+tackled.size+' / '+drills.length)
 for(let [n,item] of drills.entries()){
  $('content').append(button((tackled.has(item.fen)?'✓ ':'')+(n+1)+'　'+item.title+' · '+sideName(item.view),()=>enterDrill(n)))
 }
}
function finishDrill(){
 const c=course
 if(!c.assisted){tackled.add(c.item.fen);write('tackled',[...tackled])}
 $('lessonCount').textContent='独立完成 '+tackled.size+' / '+drills.length
 $('reaction').className=''
 $('reaction').textContent=c.item.why
 $('pass').hidden=false;$('pass').textContent=c.assisted?'不看提示再试一次 →':'下一题 →'
 $('steps').replaceChildren()
 for(let [n,s] of c.item.choices.entries()){
  const path=variation(c.item.fen,s.pv)
  $('steps').append(button((n+1)+'　'+evaluation(s.cp,c.item.view)+'　'+path.slice(0,5).map(x=>x.san).join(' '),()=>{
   const item=c.item
   inspectDrill(item)
   beginLine(item.head.length,path)
  }))
 }
 $('showMove').disabled=true
}
function repeatLesson(){course.drill?enterDrill(course.index):openCourse(course.index)}
function moveCourse(dir){
 if(course.drill)return enterDrill(course.index+dir)
 if(dir<0&&course.exam)return openCourse(lessons.findIndex(l=>l.ch===course.item.ch))
 openCourse(course.index+dir)
}
function drillFeedback(m){
 const item=course.item,row=item.choices.find(c=>c.pv[0]===uci(m))
 if(!row)return m.san+' 合法，但没有排进当前前三。尝试其他走法，或点提示。'
 const reply=variation(item.fen,row.pv).slice(1,5)
 return m.san+' 的白方视角估值为 '+evaluation(row.cp,item.view)+'。'+(reply.length?'对方可走 '+reply.map(x=>x.san).join(' → ')+'。':'')+'还有更好的选择。'
}
$('drills').hidden=!drills.length
$('drills').onclick=()=>enterDrill()
