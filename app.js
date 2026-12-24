'use strict'
let game=new Chess(),moves=[],mode='study',color='w',view='w',opening=0,level=0,selected=null
let rev=null,branch=null,epoch=0,current=null,previous=null,autoTimer,playTimer,toastTimer,paused=false
let route=-1,lesson=[],goal=0
const modes={study:'开局训练',play:'人机实战',free:'自由摆演'}
const sideName=c=>c==='w'?'白方':'黑方'
const opponent=c=>c==='w'?'b':'w'
const uci=m=>m.from+m.to+(m.promotion||'')
const notation=(i,s)=>Math.floor(i/2+1)+(i%2?'... ':'. ')+s
const sanAt=i=>notation(i,moves[i].san)
const ownTurn=()=>mode==='free'||game.turn()===color
const shown=()=>course?.game||branch?.game||rev?.game||game
const offset=()=>rev?rev.at:moves.length
const isOff=()=>mode==='study'&&moves.length&&moves.at(-1).san!==lesson[moves.length-1]
const complete=()=>mode==='study'&&moves.length>=lesson.length&&!isOff()
function result(g=game){
 if(g.in_checkmate())return g.turn()==='b'?'1-0':'0-1'
 return g.in_draw()?'1/2-1/2':'*'
}
function reason(g=game){
 if(g.in_checkmate())return sideName(opponent(g.turn()))+'将死获胜'
 if(g.in_stalemate())return '无子可动 · 和棋'
 if(g.insufficient_material())return '子力不足 · 和棋'
 if(g.in_threefold_repetition())return '三次重复 · 和棋'
 return '五十回合 · 和棋'
}
function button(text,fn){
 let el=document.createElement('button');el.type='button';el.textContent=text;el.onclick=fn;return el
}
function toast(text){
 $('toast').textContent=text;$('toast').hidden=false
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3000)
}
function modal(title){
 $('modal').classList.remove('wide')
 $('heading').textContent=title;$('content').replaceChildren()
 if(!$('modal').open)$('modal').showModal()
}
function stop(){
 clearTimeout(autoTimer);clearInterval(playTimer);playTimer=null
 $('run').textContent='播放';$('linePlay').textContent='播放推演'
}
function construct(n){
 let g=new Chess()
 for(let i=0;i<n;i++)g.move(moves[i])
 return g
}
function getLesson(index,variationId){
 let sequence=openings[index][2].split(' ')
 if(variationId<0)return sequence
 let b=new Chess();sequence.forEach(s=>b.move(s))
 for(let j=0;j<16&&!b.game_over();j++){
  let r=Engine.lookup(b.fen()),c=r?.choices[j?0:variationId]
  if(!c)break
  let m=b.move(uciMove(c.pv[0]));if(!m)break
  sequence.push(m.san)
 }
 return sequence
}
function sync(){
 $('startCourse').hidden=mode!=='study'||!!moves.length
 $('startCourse').textContent=completed.size?'新手教程 · 已完成 '+completed.size+' / '+lessons.length+' 课 →':'第一次下棋？从新手教程开始 →'
 for(let el of $('tabs').children)el.classList.toggle('active',el.dataset.mode===(rev?(rev.replay?'': 'review'):mode))
 $('setup').hidden=!!rev;$('review').hidden=!rev;$('reviewGame').hidden=!!rev
 $('modeName').textContent=modes[mode]
 $('side').textContent=color==='w'?'执白 ⇄':'执黑 ⇄'
 $('side').hidden=mode==='free'
 $('book').hidden=mode!=='study';$('book').value=opening
 $('level').hidden=mode!=='play';$('level').selectedIndex=level
 $('automatic').hidden=mode==='free'
 $('auto').checked=pref.auto;$('silent').checked=pref.silent
 $('plan').textContent=mode==='study'?openings[opening][1]:mode==='free'?'双方都由你走。可以还原一盘棋，随时切换到复盘或人机实战。':'点击棋子和目标格走棋。开启「赛后再分析」可以隐藏实时提示。'
 $('progress').hidden=mode!=='study';$('drills').hidden=mode!=='study'||!drills.length
 $('progress').replaceChildren()
 if(mode==='study'){
  for(let i=0;i<lesson.length;i++){
   let span=document.createElement('span');span.classList.toggle('done',i<moves.length&&moves[i].san===lesson[i])
   $('progress').append(span)
  }
  if(route>=0)$('plan').textContent+='　中局推演 '+(route+1)+' · Stockfish 示范'
 }
 $('undo').disabled=!!rev||moves.length<=(mode!=='free'&&color==='b'?1:0)
 $('save').disabled=!moves.length
 $('hint').disabled=!!rev||(!isOff()&&game.game_over())||complete()||pref.silent&&mode!=='free'
 $('watchGame').hidden=!!rev
 $('watchGame').disabled=$('reviewGame').disabled=!moves.length
 $('app').classList.toggle('watching',!!rev?.replay)
 $('viewerTitle').textContent=rev?.replay?'棋局回放':'整盘复盘'
 $('film').hidden=!rev?.replay
 $('leave').textContent=returnGame?'返回当前局':'返回对局'
 setVisitStyle($('watchGame'),'回放',visits.replayed)
 setVisitStyle($('reviewGame'),'复盘',visits.reviewed)
 $('tabs').lastElementChild.disabled=!moves.length
 $('history').querySelector('#count').textContent='棋谱　'+offset()+' / '+(mode==='study'&&!rev?lesson.length:moves.length)+' 步'
}
function draw(anim,reverse){
 if(course)return lessonBoard(anim)
 let g=shown(),last=branch?(branch.path.at(-1)||moves[branch.base-1]):moves[offset()-1]
 drawBoard(g,view,selected,last,anim,reverse)
 arrow(null,view)
 for(let id of ['north','south']){
  let s=id==='south'?view:opponent(view),el=$(id)
  let who=mode==='free'?'':s===color?'我':'训练对手'
  el.innerHTML='<img alt="" src="'+s+'K.svg">'+sideName(s)+(who?' · '+who:'')
  let active=s===g.turn()&&!g.game_over()
  if(active)el.insertAdjacentHTML('beforeend','<b></b>')
  let taken=(branch?moves.slice(0,branch.base).concat(branch.path):moves.slice(0,offset())).filter(m=>m.color===s&&m.captured)
  let icons=taken.map(m=>'♟♞♝♜♛'['pnbrq'.indexOf(m.captured)]).join('')
  el.insertAdjacentHTML('beforeend','<small>'+icons+(active?(g.in_check()?'　被将军':'　行棋'):'')+'</small>')
 }
}
function historyPanel(){
 showNote()
 $('battleHistory')?.remove()
 if(rev&&!branch&&!course&&mode!=='study'&&game.game_over()){
  const recap=button('终局战报 ↗',()=>{})
  recap.id='battleHistory'
  $('history').append(recap)
  Tempo.battle(recap,false,chessBattle,toast)
 }
 let root=$('moves'),prevScroll=root.scrollTop
 root.replaceChildren()
 if(!moves.length){root.textContent='等待第一步';root.style.display='block';return}
 root.style.display=''
 moves.forEach((m,i)=>{
  if(i%2===0){let n=document.createElement('span');n.textContent=i/2+1;root.append(n)}
  let b=button(m.san,()=>rev?seek(i+1):review(i+1))
  b.className=(i+1===offset()?'active ':'')+(rev?.labels[i]?.cls||'')
  b.title=sanAt(i)+(rev?.labels[i]?' · '+rev.labels[i].text:'')
  if(notes[i+1]){b.title+=' · '+notes[i+1];b.classList.add('noted')}
  root.append(b)
 })
 root.scrollTop=prevScroll
 let active=root.querySelector('.active')
 if(active){
  let a=active.getBoundingClientRect(),r=root.getBoundingClientRect()
  if(a.bottom>r.bottom||a.top<r.top)root.scrollTop+=a.top-r.top-root.clientHeight/2
 }else root.scrollTop=0
}
function refresh(anim,reverse){
 sync();draw(anim,reverse);historyPanel()
}
function newGame(nextMode=mode,opts={}){
 if(course)closeCourse(false)
 stop();epoch++
 if(moves.length&&!opts.skip&&!returnGame)archive(false)
 if(!opts.inspect)returnGame=null
 initRecord(opts)
 mode=nextMode;color=opts.color||color;view=color
 opening=opts.opening??opening;level=opts.level??level;route=opts.route??-1
 lesson=getLesson(opening,route)
 game=new Chess();moves=[];rev=branch=selected=current=previous=null
 notes={...opts.notes};gameTitle=opts.title||''
 if(opts.moves)for(let san of opts.moves)moves.push(game.move(san))
 paused=!!opts.paused
 if(!opts.inspect){renderTurn();autosave()}
}
function enterMove(s){
 if(course)return teach(s)
 if(rev&&!branch||branch?.locked)return
 const b=branch?.game||game
 if(!branch&&(game.game_over()||!ownTurn()||complete()||isOff()))return
 if(b.game_over())return
 if(b.get(s)?.color===b.turn()){
  selected=selected===s?null:s;draw();return
 }
 if(!selected)return
 const from=selected
 const commit=p=>{
  const m=b.move({from,to:s,promotion:p})
  if(!m){toast('这步不合法，请换一个落点');return}
  selected=null
  if(branch){branch.path.push(m);branch.custom=true;if(branch.quiz)checkQuiz(m);else branchLine(m);return}
  playMove(m)
 }
 if(b.get(from)?.type==='p'&&/[18]/.test(s)&&b.moves({square:from,verbose:true}).some(m=>m.to===s)){
  modal('选择升变棋子')
  for(let q of ['q','r','b','n'])$('content').append(button(pieceNames[q],()=>{$('modal').close();commit(q)}))
 }else commit('q')
}
function playMove(m){
 changeRecord();previous=current;current=null;paused=false;moves.push(m)
 autosave();renderTurn(m)
 if(complete())trackOpening()
 if(game.game_over()||complete())archive(false)
}
function undo(){
 if(rev||$('undo').disabled)return
 changeRecord(true);let anim=game.undo();moves.pop()
 if(!ownTurn()){game.undo();moves.pop();anim=null}
 for(let index of Object.keys(notes))if(+index>moves.length)delete notes[index]
 paused=true;previous=current=null;autosave();renderTurn(anim,true)
}
function random(a){return a[Math.floor(Math.random()*a.length)]}
function respond(){
 if(ownTurn()||rev||!current||game.game_over()||complete()||isOff())return
 let c=current.choices
 let move=mode==='study'?lesson[moves.length]:level===0&&Math.random()<.33?random(game.moves()):uciMove((level===2?c[0]:random(c)).pv[0])
 let m=game.move(move)
 if(m)playMove(m)
}
function displayScore(r,turn,hide=false){
 $('engine').textContent=hide?'训练模式':r?.source||'分析中…'
 $('score').textContent=hide?'':r?evaluation(r.cp,turn):''
 $('meter').style.width=(hide||!r?50:50+49*Math.tanh((turn==='w'?r.cp:-r.cp)/440))+'%'
}
function emptyCoach(){
 $('compare').hidden=$('saveLine').hidden=true
 $('advice').textContent=$('feedback').textContent=''
 $('variants').replaceChildren();$('navLine').hidden=true;$('next').hidden=true
}
function action(label,fn){
 $('next').hidden=false;$('next').textContent=label;$('next').onclick=fn
}
function chessBattle(){
 const past=!!rev
 const win=game.in_checkmate()?(game.turn()==='b'?1:-1):0
 return {k:'chess',names:['白方','黑方'],moves,win,reason:reason(),vs:mode==='play',side:color==='w'?0:1,past,modal,pause:stop,
  jump:i=>{review(0,true);stop();seek(i)},replay:i=>review(i,true),review:i=>review(i),
  again:past?null:()=>{
   archive(false)
   if(!read('games',[]).some(x=>x.id===activeId&&matches(x,snapshotGame())))return toast('无法保存本局，请先导出棋谱。')
   newGame(mode,{color,level,skip:true})
  }}
}
function renderTurn(anim,reverse=false){
 stop();let token=++epoch
 selected=null;current=null
 refresh(anim,reverse);emptyCoach()
 const hidden=pref.silent&&mode!=='free'
 displayScore(null,game.turn(),hidden)
 if(game.game_over()){
  $('statusText').textContent=reason()
  $('engine').textContent='终局';$('score').textContent=result()
  $('feedback').textContent='对局结束。查看双方的关键选择，试走更好的变化。'
  action('开始整盘复盘 →',()=>review(1))
  $('variants').append(button('回放这盘棋',()=>review(0,true)))
  if(mode!=='study'&&!course){
   const recap=button('终局战报 ↗',()=>{})
   recap.id='battleOpen';$('variants').prepend(recap)
   Tempo.battle(recap,!!anim&&!reverse,chessBattle,toast)
  }
  return
 }
 if(isOff()){
  $('statusText').textContent='偏离示范路线'
  $('feedback').textContent='本课走 '+lesson[moves.length-1]+'。其他走法也可能成立，可以在复盘中比较。'
  action('撤回再试',undo);$('engine').textContent='开局训练';return
 }
 if(complete()){
  $('statusText').textContent='路线完成';$('engine').textContent='开局训练'
  $('feedback').textContent='现在可以复盘这条路线，或从这里开始自由对弈。'
  action('查看全线复盘 →',()=>review(1))
  $('variants').append(button('从这里人机实战',()=>resumeFrom(moves.length)))
  if(route<0){
   for(let i=0;i<3;i++)if(hasRoute(i))$('variants').append(button('中局推演 '+(i+1)+' · 继续练习 '+(getLesson(opening,i).length-moves.length)+' 步',()=>newGame('study',{moves:moves.map(m=>m.san),route:i})))
  }
  return
 }
 const own=ownTurn()
 $('statusText').textContent=own?(game.in_check()?'被将军了':mode==='free'?sideName(game.turn())+'走棋':'轮到你了'):'正在准备应手'
 $('feedback').textContent=moves.length?sanAt(moves.length-1):'选择棋子，再点击目标格。'
 const note=r=>{
  if(token!==epoch)return
  current=r;displayScore(r,game.turn(),hidden)
  if(!hidden&&previous){
   let m=moves.at(-1),v=verdict(previous,r,m)
   let top=variation(construct(moves.length-1).fen(),previous.choices[0].pv)[0]
   $('feedback').textContent=sanAt(moves.length-1)+' · '+v.text+(top&&m.san!==top.san?'，可考虑 '+top.san:'')+lossText(v)
  }
  if(!own){
   $('statusText').textContent=mode==='study'?'示范应手':'电脑应手'
   action('下一步 →',respond)
   if((pref.auto&&!paused)||!moves.length)autoTimer=setTimeout(()=>{
    if(token===epoch&&!$('modal').open)respond()
   },Math.max(pref.duration+200,850))
  }
 }
 Engine.analyse(game.fen(),false,moves.map(uci).join(' '),()=>token===epoch).then(note)
}
function hasRoute(i){
 const c=Engine.lookup(game.fen())?.choices[i]
 if(!c)return false
 let g=new Chess(game.fen())
 g.move(uciMove(c.pv[0]))
 return !!Engine.lookup(g.fen())
}
function hint(){
 if(!current||rev||complete()||isOff())return
 let best=variation(game.fen(),current.choices[0].pv)
 const m=mode==='study'?new Chess(game.fen()).move(lesson[moves.length]):best[0]
 if(!m)return
 arrow(m,view)
 $('advice').textContent=(mode==='study'?'本课 ':'推荐 ')+m.san+' · '+idea(game.fen(),m,best[0]?.san===m.san?best:[],moves.length)
 $('variants').replaceChildren()
 for(const c of current.choices){
  const path=variation(game.fen(),c.pv)
  $('variants').append(button(path.slice(0,5).map(m=>m.san).join(' → '),()=>arrow(path[0],view)))
 }
}
let lastEngine=''
function engineStatus(){
 const kind=Engine.ready?'17.1':Engine.fast?'10':''
 $('engineInfo').textContent=Engine.ready?'● Stockfish 17.1 Lite 已就绪'+(Engine.cached?' · 本机缓存':''):(Engine.fast?'● Stockfish 10':'● 轻量估算')+(!navigator.onLine?' · 离线可用':Engine.broken?' · 完整引擎重试 ↻':' · 17.1 加载 '+Engine.progress+'%')
 if(kind===lastEngine)return
 lastEngine=kind
 if(kind&&!course){
  if(rev){if(!rev.replay)scan()}
  else if(current?.grade===0||Engine.ready&&current?.source.startsWith('Stockfish 10 '))renderTurn()
 }
}
function lossText(v){return v.loss>=10&&v.loss<5000?'（约 −'+(v.loss/100).toFixed(2)+' 兵）':''}
function explain(m,seq,n){
 if(!m)return ''
 let intro=pieceNames[m.piece]+'从 '+m.from+' 到 '+m.to+'。'
 if(m.san.endsWith('#'))return intro+'对方的王没有合法逃生路线，将死。'
 if(m.flags.includes('k')||m.flags.includes('q'))return '王车易位，王离开中路，车向中心靠拢。'
 if(m.promotion)return intro+'兵升变为'+pieceNames[m.promotion]+'，改变了子力对比。'
 if(m.flags.includes('e'))return intro+'趁对手刚走两格兵，立即吃过路兵。'
 if(m.captured)intro+='吃掉对方的'+pieceNames[m.captured]+'。'
 if(m.san.includes('+'))intro+='将军，迫使对手先应将。'
 else if(seq[1]?.captured&&seq[1].to===m.to)intro+='对方可用 '+seq[1].san+' 回吃，算清交换后的子力。'
 else if(!m.captured&&n<22&&'nb'.includes(m.piece)&&/[18]/.test(m.from))intro+='让底线轻子参与战斗，腾出后排空间。'
 else if(!m.captured&&/^[de][45]$/.test(m.to))intro+='占据中心格，注意对手能否用兵驱赶。'
 else if(!m.captured&&m.piece==='r')intro+='留意 '+m.to[0]+' 线上是否有可进攻的目标。'
 else if(!m.captured&&m.piece==='p')intro+='兵不能后退，注意原先保护的格子。'
 return intro
}

