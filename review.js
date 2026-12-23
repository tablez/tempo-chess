'use strict'
function review(at=1){
 if(!moves.length)return library()
 stop();epoch++;branch=null;selected=null
 let g=new Chess(),positions=[g.fen()],terminal=null
 for(let m of moves){g.move(m);positions.push(g.fen())}
 if(g.game_over())terminal={choices:[],cp:g.in_checkmate()?-100000:0,grade:3,source:reason(g)}
 rev={at:0,game:new Chess(),positions,labels:[],scores:[],serial:0}
 if(terminal)rev.scores[moves.length]=terminal
 seek(at);scan()
}
async function scan(){
 const session=rev,id=++session.serial
 const full=$('quality').selectedIndex===1
 const valid=()=>rev===session&&id===session.serial
 const todo=Array.from(session.positions.keys()).filter(i=>!session.scores[i]||session.scores[i].grade<(Engine.ready||Engine.fast?(full?2:1):0)||Engine.ready&&session.scores[i].source.startsWith('Stockfish 10 '))
 while(valid()&&todo.length){
  let pick=todo.indexOf(Math.max(0,session.at-1))
  if(pick===-1)pick=todo.indexOf(session.at)
  const i=todo.splice(Math.max(0,pick),1)[0]
  const deep=typeof critical!=='undefined'&&critical[session.positions[i]]
  let r=deep?snapshot(deep.choices,'Stockfish · 复核 '+deep.choices[0].depth,3):await Engine.analyse(session.positions[i],full,moves.slice(0,i).map(uci).join(' '),valid)
  if(!valid())return
  session.scores[i]=r
  for(let k of [i-1,i])if(k>=0&&session.scores[k]&&session.scores[k+1])session.labels[k]=verdict(session.scores[k],session.scores[k+1],moves[k])
  if(!branch&&[session.at-1,session.at].includes(i))describe()
  if(!todo.length||i%3===0||r.grade!==3){graph();historyPanel()}
  if(!r.grade||i%8===0)await new Promise(ok=>setTimeout(ok,20))
 }
 if(valid()){graph();historyPanel()}
}
function seek(index,keep=false){
 if(!rev)return
 if(!keep)stop()
 branch=null;selected=null
 const n=Math.max(0,Math.min(moves.length,index)),delta=n-rev.at
 let anim=Math.abs(delta)===1?moves[Math.max(rev.at,n)-1]:null
 rev.at=n;rev.game=construct(n)
 refresh(anim,delta<0);graph();describe()
 $('prev').disabled=$('start').disabled=!n
 $('forward').disabled=$('end').disabled=n===moves.length
 $('try').disabled=!n
 $('continue').disabled=rev.game.game_over()
}
function graph(){
 let n=rev.scores.filter(Boolean).length,N=moves.length+1
 let bad=rev.labels.filter(v=>v?.cls==='bad').length,top=rev.labels.filter(v=>v?.cls==='best').length
 let approx=rev.scores.filter(r=>r?.grade===0).length
 $('summary').textContent=(n===N?'已分析 '+moves.length+' 步':'计算 '+n+' / '+N)+' · 首选 '+top+' · 失误 '+bad+(approx?' · 含 '+approx+' 个轻量局面':'')
 $('mistake').disabled=!bad
 $('notes').disabled=$('report').disabled=n!==N
 $('quiz').disabled=!quizItems().length
 let root=$('plot');root.replaceChildren()
 for(let i=0;i<N;i++){
  let r=rev.scores[i],b=button('',()=>seek(i))
  b.title=(i?sanAt(i-1):'初始局面')+(r?'　'+evaluation(r.cp,i%2?'b':'w'):'')
  b.setAttribute('aria-label',b.title)
  if(r){
   let y=Math.tanh((i%2?-r.cp:r.cp)/370)*48
   let bar=document.createElement('i')
   bar.style.top=(50-Math.max(0,y))+'%';bar.style.height=Math.max(2,Math.abs(y))+'%';b.append(bar)
  }
  if(i===rev.at)b.className='current'
  if(rev.labels[i-1]?.cls==='bad')b.classList.add('bad')
  root.append(b)
 }
}
function describe(){
 const i=rev.at,k=Math.max(0,i-1),pre=rev.scores[k],post=rev.scores[i],actual=moves[k]
 emptyCoach()
 displayScore(post,rev.game.turn())
 $('statusText').textContent=i?sanAt(k)+' · '+(rev.labels[k]?.text||'分析中'):'初始局面'
 if(!pre||!post){$('feedback').textContent='正在计算这一步前后的局面…';return}
 const list=pre.choices,fen=rev.positions[k],seq=variation(fen,list[0].pv)
 if(i){
  $('feedback').textContent=explainVerdict(k,rev).after
  if(post.source!=='终局'&&rev.game.game_over())$('feedback').textContent+=' '+reason(rev.game)+'。'
 }
 $('advice').textContent=(i?explainVerdict(k,rev).better:'推荐 '+seq[0].san+'。'+idea(fen,seq[0],seq,k))+' 点击下方路线推演。'
 $('engine').textContent=pre.source
 for(let [j,c] of list.entries()){
  const path=variation(fen,c.pv)
  if(!path.length)continue
  const b=button('',()=>beginLine(k,path))
  const title=document.createElement('b');title.textContent=(j+1)+'　'+evaluation(c.cp,actual.color)
  b.append(title,path.slice(0,6).map(m=>m.san).join('　')+(path.length>6?' …':''))
  $('variants').append(b)
 }
 if(i&&post.choices.length&&seq[0].san!==actual.san)$('variants').append(button('看实战后对方的最佳应对 →',()=>beginLine(i,variation(rev.positions[i],post.choices[0].pv))))
}
function beginLine(base,line=[]){
 stop();selected=null
 branch={base,game:construct(base),line,path:[],custom:!line.length}
 branchLine()
}
function branchLine(anim,reverse=false){
 let b=branch,i=b.path.length,m=b.path.at(-1),next=b.custom?null:b.line[i]
 selected=null;draw(anim,reverse)
 emptyCoach();$('navLine').hidden=false
 $('lineBack').disabled=!i
 $('lineNext').disabled=$('linePlay').disabled=!next
 $('statusText').textContent=b.custom?'自由试走 · '+i+' 步':'候选推演 · '+i+' / '+b.line.length
 $('feedback').textContent=i?b.path.map(m=>m.san).join(' → '):'当前为走棋前的局面。'
 $('advice').textContent=b.game.game_over()?reason(b.game):next?'下一步 '+next.san+'。可播放，也可在棋盘上尝试其他走法。':'直接走双方的棋子试招，原始棋谱会保留。'
 arrow(next,view)
 displayScore(null,b.game.turn())
 if(b.game.game_over())$('engine').textContent='推演结束'
 else{
  const fen=b.game.fen()
  Engine.analyse(fen,false,'',()=>branch===b&&b.game.fen()===fen).then(r=>{
   if(branch!==b||b.game.fen()!==fen)return
   displayScore(r,b.game.turn())
   if(!next){
    const seq=variation(fen,r.choices[0].pv)
    $('variants').append(button('继续推荐线　'+seq.slice(0,4).map(m=>m.san).join(' → '),()=>{
     b.line=b.path.concat(seq);b.custom=false;branchLine()
    }))
   }
  })
 }
 if(m)$('feedback').textContent+='。'+explain(m,[],b.base+i-1)
 if(!next)stop()
}
function stepLine(){
 if(!branch)return
 let m=branch.line[branch.path.length]
 if(!m||branch.custom)return stop()
 let x=branch.game.move(m)
 if(x){branch.path.push(x);branchLine(x)}
}
function togglePlayback(line){
 if(playTimer)return stop()
 if(!line&&rev.at===moves.length)seek(0)
 $(line?'linePlay':'run').textContent='暂停'
 playTimer=setInterval(()=>{
  if(line)stepLine()
  else{
   seek(rev.at+1,true)
   if(rev.at===moves.length)stop()
  }
 },Math.max(1150,pref.duration+600))
}
function resumeFrom(n){
 const sans=moves.slice(0,n).map(m=>m.san)
 newGame('play',{moves:sans,color:n%2?'b':'w'})
}
$('start').onclick=()=>seek(0)
$('end').onclick=()=>seek(moves.length)
$('prev').onclick=()=>seek(rev.at-1)
$('forward').onclick=()=>seek(rev.at+1)
$('run').onclick=()=>togglePlayback(false)
$('try').onclick=()=>beginLine(Math.max(0,rev.at-1))
$('continue').onclick=()=>resumeFrom(rev.at)
$('mistake').onclick=()=>{
 let bad=rev.labels.map((v,i)=>v?.cls==='bad'?i+1:0).filter(Boolean)
 seek(bad.find(i=>i>rev.at)||bad[0])
}
$('lineBack').onclick=()=>{
 stop()
 if(branch?.path.length){let m=branch.game.undo();branch.path.pop();branchLine(m,true)}
}
$('lineNext').onclick=()=>{stop();stepLine()}
$('linePlay').onclick=()=>togglePlayback(true)
$('lineExit').onclick=()=>seek(rev.at)
$('quality').onchange=()=>scan()
$('leave').onclick=()=>{stop();rev=branch=null;previous=null;paused=true;renderTurn()}
$('reviewGame').onclick=()=>review(1)
document.addEventListener('keydown',e=>{
 if(course||!rev||$('modal').open||e.target.tagName==='SELECT')return
 if(e.key==='Escape'&&branch)seek(rev.at)
 if(['ArrowRight','ArrowLeft'].includes(e.key)){
  e.preventDefault()
  if(branch)$(e.key==='ArrowRight'?'lineNext':'lineBack').click()
  else seek(rev.at+(e.key==='ArrowRight'?1:-1))
 }
})
