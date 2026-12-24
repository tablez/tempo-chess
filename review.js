'use strict'
function review(at=1,replay=false,fromShelf=false){
 rev?.book?.flush();$('reviewMeter').replaceChildren()
 $('labNotice').replaceChildren()
 if(!moves.length)return library()
 stop();epoch++;branch=null;selected=null
 markVisit(replay?'replayed':'reviewed')
 if(replay){
  rev={at:0,game:new Chess(),labels:[],scores:[],serial:0,replay:true}
  seek(at);togglePlayback(false);return
 }
 let g=new Chess(),positions=[g.fen()],terminal=null
 for(let m of moves){g.move(m);positions.push(g.fen())}
 if(g.game_over())terminal={choices:[],cp:g.in_checkmate()?-100000:0,grade:3,source:reason(g)}
 rev={at:0,game:new Chess(),positions,labels:[],scores:[],serial:0,terminal,reading:true,busy:false,paused:false}
 if(terminal)rev.scores[moves.length]=terminal
 seek(at);readReport(rev,fromShelf)
}
function scanRows(session){
 const list=[]
 for(let j=0;j<moves.length;j++){
  const v=session.labels[j],pre=session.scores[j],post=session.scores[j+1]
  if(!v||!pre?.choices.length||!post)continue
  const comparable=v.loss!==null
  list.push({i:j+1,side:moves[j].color==='w'?0:1,move:moves[j].san,tag:v.text+lossText(v),
   best:v.cls==='best',comparable,loss:v.loss,focus:comparable&&v.loss>=40&&v.cls!=='best',
   source:pre.source,path:()=>variation(session.positions[j],pre.choices[0].pv).map(m=>m.san).join(' → ')+'。'+explainVerdict(j,session).better})
 }
 return list
}
function pauseReport(session){
 session.paused=true;session.busy=false;session.serial++
 session.book?.flush();session.book?.refresh()
}
async function readReport(session,fromShelf){
 const active=()=>rev===session
 const game=snapshotGame()
 try{
  const mod=await import('./review-book.js?rev=zc34')
  if(!active())return
  session.book=mod.attach({k:'chess',game,active,host:()=>$('reviewMeter'),
   count:()=>session.scores.filter(Boolean).length,busy:()=>session.busy,
   retry:()=>session.scores.some(s=>s?.grade===0)&&(Engine.ready||Engine.fast),
   run:()=>{session.paused=false;scan()},pause:()=>{stop();pauseReport(session)},
   restore(data){
    Object.assign(session.scores,data)
    if(Object.values(data).some(x=>x.grade===2)&&!session.choseDepth)$('quality').selectedIndex=1
    for(let i=0;i<moves.length;i++){
     const a=session.scores[i],b=session.scores[i+1]
     if(a&&b)session.labels[i]=verdict(a,b,moves[i])
    }
   },
   rows:()=>scanRows(session),
   jump(i,way){
    seek(i)
    if(way==='retry')quiz([i-1])
    if(way==='line')beginLine(i-1,variation(session.positions[i-1],session.scores[i-1].choices[0].pv))
   }
  })
  await session.book.load()
 }catch(e){
  console.warn('Review report unavailable',e)
  if(!active())return
  session.book=null
  $('reviewMeter').textContent='本机报告暂不可用，仍可复盘。'
 }
 if(!active())return
 session.reading=false
 if(session.terminal)session.book?.save(moves.length,session.terminal)
 if(!branch){graph();describe();historyPanel()}
 if(fromShelf&&session.book&&session.scores.filter(Boolean).length===session.positions.length){
  stop();session.book.open()
 }else scan()
}
async function scan(){
 if(!rev||rev.replay||rev.reading||rev.paused)return
 const session=rev,id=++session.serial
 const full=$('quality').selectedIndex===1
 const valid=()=>rev===session&&id===session.serial
 const todo=Array.from(session.positions.keys()).filter(i=>!session.scores[i]||session.scores[i].grade<(Engine.ready||Engine.fast?(full?2:1):0)||Engine.ready&&session.scores[i].source.startsWith('Stockfish 10 '))
 session.busy=!!todo.length;session.book?.refresh()
 while(valid()&&todo.length){
  let pick=todo.indexOf(Math.max(0,session.at-1))
  if(pick===-1)pick=todo.indexOf(session.at)
  const i=todo.splice(Math.max(0,pick),1)[0]
  const deep=typeof critical!=='undefined'&&critical[session.positions[i]]
  let r=deep?snapshot(deep.choices,'Stockfish · 复核 '+deep.choices[0].depth,3):await Engine.analyse(session.positions[i],full,moves.slice(0,i).map(uci).join(' '),valid)
  if(!valid())return
  session.scores[i]=r
  session.book?.save(i,r,!todo.length)
  for(let k of [i-1,i])if(k>=0&&session.scores[k]&&session.scores[k+1])session.labels[k]=verdict(session.scores[k],session.scores[k+1],moves[k])
  if(!branch&&[session.at-1,session.at].includes(i))describe()
  if(!todo.length||i%3===0||r.grade!==3){graph();historyPanel()}
  if(!r.grade||i%8===0)await new Promise(ok=>setTimeout(ok,20))
 }
 if(valid()){session.busy=false;session.book?.flush();graph();historyPanel()}
}
function seek(index,keep=false){
 if(!rev)return
 $('labNotice').replaceChildren()
 if(!keep)stop()
 branch=null;selected=null
 const n=Math.max(0,Math.min(moves.length,index)),delta=n-rev.at
 let anim=Math.abs(delta)===1?moves[Math.max(rev.at,n)-1]:null
 rev.at=n;rev.game=construct(n)
 refresh(anim,delta<0)
 if(rev.replay){
  $('filmTitle').textContent=(gameTitle||modes[mode])+' · '+outcome(snapshotGame())
  $('filmMove').textContent=n?sanAt(n-1)+'　'+pieceNames[moves[n-1].piece]+' '+moves[n-1].from+' → '+moves[n-1].to:'初始局面'
  $('filmRange').max=moves.length;$('filmRange').value=n
  $('filmCount').textContent=n+' / '+moves.length+' 步'+(n===moves.length?' · 已结束':'')
 }else{graph();describe()}
 $('prev').disabled=$('start').disabled=!n
 $('forward').disabled=$('end').disabled=n===moves.length
 $('try').disabled=!n
 $('continue').disabled=rev.game.game_over()
 rev.book?.refresh()
}
function graph(){
 rev.book?.refresh()
 let n=rev.scores.filter(Boolean).length,N=moves.length+1
 let bad=rev.labels.filter(v=>v?.cls==='bad').length,top=rev.labels.filter(v=>v?.cls==='best').length
 let approx=rev.scores.filter(r=>r?.grade===0).length
 $('summary').textContent=(n===N?'已分析 '+moves.length+' 步':'计算 '+n+' / '+N)+' · 首选 '+top+' · 失误 '+bad+(approx?' · 含 '+approx+' 个轻量局面':'')
 $('mistake').disabled=!bad
 $('notes').disabled=$('report').disabled=n!==N
 $('quiz').disabled=!quizItems().length
 $('saveTurn').disabled=!rev.at||!rev.labels[rev.at-1]||!rev.scores[rev.at-1]?.choices.length
 $('saveSwings').disabled=n!==N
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
 const detail=i?explainVerdict(k,rev):null
 if(i){
  $('feedback').textContent=detail.after
  $('compare').hidden=false
  $('change').textContent=evaluation(pre.cp,actual.color)+' → '+evaluation(post.cp,opponent(actual.color))
  $('showBefore').textContent='对比走法'
  if(post.source!=='终局'&&rev.game.game_over())$('feedback').textContent+=' '+reason(rev.game)+'。'
 }
 $('advice').textContent=(i?detail.better:'推荐 '+seq[0].san+'。'+idea(fen,seq[0],seq,k))+' 点击下方路线推演。'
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
 let b=branch,i=b.path.length,m=b.path.at(-1),next=b.custom||b.game.game_over()?null:b.line[i]
 selected=null;draw(anim,reverse)
 emptyCoach();$('navLine').hidden=false
 $('saveLine').hidden=!i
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
 },Math.max(+$('pace').value,pref.duration+180))
}
$('pace').value=String(pref.pace||1350)
$('pace').onchange=()=>{pref.pace=+$('pace').value;write('settings',pref);if(playTimer){const line=$('linePlay').textContent==='暂停';stop();togglePlayback(line)}}
$('showBefore').onclick=()=>{
 const k=rev.at-1
 if(k<0||!rev.scores[k])return
 if(branch)return seek(rev.at)
 stop()
 const m=moves[k],pre=rev.scores[k],best=variation(rev.positions[k],pre.choices[0].pv)[0]
 branch={base:k,game:construct(k),path:[],locked:true,compare:true,custom:true,line:[]}
 draw()
 $('showBefore').textContent='返回实战'
 const same=m.san===best.san
 $('feedback').textContent=same?'实战与推荐一致 · '+m.san:'橙色为实战 '+m.san+'，蓝色为推荐 '+best.san+'。'
 $('statusText').textContent='走棋前 · '+sideName(m.color)+'行棋'
 displayScore(pre,m.color)
 compareArrows()
}
function compareArrows(){
 let k=rev.at-1,m=moves[k],best=variation(rev.positions[k],rev.scores[k].choices[0].pv)[0]
 arrow(m,view)
 if(m.san!==best.san){
  let original=$('arrows').firstElementChild
  arrow(best,view)
  $('arrows').firstElementChild.setAttribute('fill','#246cf2')
  $('arrows').prepend(original)
 }
}
$('saveLine').onclick=()=>{
 if(!branch?.path.length)return
 stop()
 const n=branch.base
 const alt={...snapshotGame(),id:recordID(),replayed:false,reviewed:false,title:'推演 · '+notation(n,branch.path[0].san),mode:'free',route:-1,
  moves:moves.slice(0,n).concat(branch.path).map(m=>m.san),result:result(branch.game),
  notes:Object.fromEntries(Object.entries(notes).filter(([k])=>+k<=n))}
 if(shelf.some(x=>x.moves.join(' ')===alt.moves.join(' ')&&x.mode==='free'&&x.color===alt.color))return toast('棋库里已有这条路线')
 let updated=[alt,...shelf]
 if(write('games',updated)){shelf=updated;toast('推演已另存，原棋局保持不变')}
 else toast('本机存储空间不足')
}
function resumeFrom(n){
 const sans=moves.slice(0,n).map(m=>m.san)
 newGame('play',{moves:sans,color:n%2?'b':'w',notes:Object.fromEntries(Object.entries(notes).filter(([k])=>+k<=n))})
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
$('quality').onchange=()=>{if(rev){rev.choseDepth=true;rev.paused=false;scan()}}
$('leave').onclick=()=>{
 rev?.book?.flush();stop();rev=branch=null;previous=null;paused=true
 if(returnGame){const original=returnGame;newGame(original.mode,{...original,skip:true,paused:true})}
 else renderTurn()
}
$('watchGame').onclick=()=>review(0,true)
$('filmRange').oninput=e=>seek(+e.target.value)
$('toAnalysis').onclick=()=>review(rev.at||1)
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
