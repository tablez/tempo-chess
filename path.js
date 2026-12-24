import {paint,square} from './grid.js?rev=zc12'
import {position,games} from './daily-tasks.js?rev=zc12'
import {exercise} from './path-engine.js?rev=zc12'
import {syllabus} from './path-data.js?rev=zc12'
import {journal} from './path-store.js?rev=zc12'

const q=id=>document.getElementById(id),book=journal()
const phases=['示范','跟练','独立题','变式题']
const name=k=>Tempo.catalog[k][0]
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const btn=(id,title,c='')=>'<button class="'+c+'" id="'+id+'">'+title+'</button>'
const url=new URL(location.href)
let k,i,j,task,selected,flip=false,result,tip,info,before,mode,stack,branch,training,used
const record=()=>book.row(k,i,j)
const update=fn=>book.update(k,i,j,fn)
const at=(a,b)=>a===i&&b===j
const isExam=()=>j>1
const canMove=()=>mode==='solve'||mode==='branch'
const label=(game,n)=>syllabus[game][n][0]
const act=(el,fn)=>{for(const b of el.querySelectorAll('[data-step]'))b.onclick=()=>fn(+b.dataset.step)}
const goto=(t,a,b,retry=false,queue=false,resume=false)=>{
 k=t;i=a;j=b;training=queue;task=exercise(k,i,j,Chess)
 selected=null;result=null;tip=0;info='';before=false;branch=null;stack=[]
 mode=j===0?'intro':'solve'
 update(retry?r=>{r.assist=false}:null)
 const saved=record()
 used=!!saved.assist
 if(resume&&book.won(t,a,b)){
  const move=!b?task.answer:Array.isArray(saved.move)&&task.resolve(saved.move)
  if(move&&task.evaluate(move).ok){
   result={...task.evaluate(move),move}
   mode=b?'success':'demo'
  }
 }
 if(!retry&&record().assist&&isExam())info='上次已用提示或尝试过。可继续练习，点「独立重试」重新计分。'
 q('sheet').close()
 q('board').removeAttribute('data-pos')
 url.searchParams.set('game',k);url.searchParams.set('step',i*4+j)
 history.replaceState(null,'',url)
 render()
 if(document.scrollingElement.scrollTop>0)window.scrollTo(0,0)
}
function showAnswer(){
 before=false
 if(isExam())assist('hints')
 result={...task.evaluate(task.answer),move:task.answer}
 mode=j?'answer':'demo';selected=null;info=''
 if(!j)update(r=>r.done=true)
 render()
}
function assist(field){
 if(isExam())used=true
 update(r=>{
  r[field]=(r[field]||0)+1
  if(isExam())r.review=r.assist=true
 })
}
function attempt(move){
 selected=null;info=''
 if(mode==='branch')return extend(move)
 result={...task.evaluate(move),move}
 if(result.ok){
  mode='success'
  update(r=>{
   if(!isExam()||!used&&!r.assist){r.done=true;r.review=false;r.move=move;r.wins=(r.wins||0)+1}
  })
 }else{
  mode='miss';assist('errors')
 }
 render()
}
function tryAgain(retry=false){
 if(retry){used=false;update(r=>{r.assist=false})}
 result=null;before=false;info='';tip=0;selected=null;mode='solve';render()
}
function pick(a,d){
 if(!canMove())return
 const f=branch||task,{s,moves}=f,g=task.g
 if(mode==='branch'&&(!moves.length||stack.length===12))return
 const v=moves.find(m=>m[1]===d&&(g.stones||m[0]===a))
 if(v)return attempt(v)
 if(g.stones)info=s.b[d]?'交叉点已有棋子，试试空点。':'这里不能落子，检查是否自杀或重复局面。'
 else if(s.b[d]*s.t>0){
  selected=selected===d?null:d
  info=selected!==null&&!moves.some(m=>m[0]===d)?'这枚棋子现在没有合法走法。':''
 }else if(a==null)info='先点选己方棋子，再点要去的格子。'
 else if(k==='xiang'&&s.b[a]===4)info='马要走日字，先检查马腿有没有被挡住。'
 else if(k==='xiang'&&s.b[a]===6)info='炮吃子时必须隔一子，走到空点时不能越子。'
 else info='这里不能走。检查走法以及是否需要先解除将军。'
 renderBoard();comment()
}
// Keep exploratory play isolated from the puzzle, engine and saved matches.
const xy=v=>'abcdefgh'[v%8]+(8-(v>>3))
const index=s=>s.charCodeAt(0)-97+(8-Number(s[1]))*8
function analysisFrame(){
 const g=task.g
 if(k==='chess'){
  const c=new Chess(task.fen)
  let last
  for(const [a,d] of [result.move,...stack])last=c.move({from:xy(a),to:xy(d)})
  return {s:position(c),label:last.san,end:c.in_checkmate()?'将死':c.in_draw()?'和棋':'',
   moves:c.game_over()?[]:c.moves({verbose:true}).map(m=>[index(m.from),index(m.to)])}
 }
 let s=result.state,last=result.label
 for(const m of stack){
  last=g.label?g.label(s,m):square(m[1],s.n,g.columns)
  s=g.play(s,m)
 }
 return {s,label:last,end:s.end|| (s.win===1?'黑胜':s.win===-1?'白胜':s.win===0?'和棋':''),moves:s.win===undefined?g.legal(s).filter(m=>m[1]>=0):[]}
}
function extend(m){
 if(m)stack.push(m)
 selected=null;info=''
 branch=analysisFrame()
 renderBoard();comment()
}
function explore(){
 mode='branch';before=false;stack=[]
 extend()
}
function renderBoard(){
 const el=q('board'),g=task.g
 const frame=branch||task,after=result&&!before
 const state=branch?.s||(after?result.state:task.s)
 const show=!after&&!branch&&(mode==='intro'||tip>=2)
 const last=branch?stack.at(-1)||result.move:after?result.move:null
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 paint(el,k,g,state,{
  flip,selected,last,tip:show?task.answer:null,
  targets:frame.moves.filter(m=>m[0]===selected).map(m=>m[1])
 },d=>pick(selected,d),(a,d)=>{if(frame.s.b[a]*frame.s.t>0)pick(a,d)})
 const cell=v=>el.querySelector('[data-i="'+v+'"]')
 if(after&&!branch)for(const v of result.marks)cell(v).classList.add('emphasis')
 const vector=show?task.answer:after&&!branch?result.move:null
 if(vector&&vector[0]>=0){
  const [a,b]=vector.map(v=>cell(v).style)
  const x=parseFloat(a.left),y=parseFloat(a.top),dx=parseFloat(b.left)-x,dy=parseFloat(b.top)-y
  const len=Math.hypot(dx,dy),u=dx/len,v=dy/len
  const tx=x+dx-u*4,ty=y+dy-v*4
  el.insertAdjacentHTML('beforeend','<svg class="lessonArrow" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M'+(x+u*3)+' '+(y+v*3)+' L'+tx+' '+ty+' m'+(-2*u-2*v)+' '+(-2*v+2*u)+' L'+tx+' '+ty+' l'+(-2*u+2*v)+' '+(-2*v-2*u)+'"/></svg>')
 }
 const side=g.names[state.t===1?0:1]
 q('turn').textContent=branch?(branch.end||side+'走')+' · 自由推演':(after?result.label:(before?'原局面':side+'先行'))+'　·　'+name(k)
 q('legend').textContent=before?'对照走子前的局面':after&&!branch?'落子后 · '+(result.marks.length?'金圈标出关键点':'观察局面变化'):show?'蓝圈标出示范走法':g.stones?'点击空交叉点落子':'点选或拖动棋子'
 q('index').textContent=k==='go'?'9 × 9 局部题':k==='five'?'13 × 13 自由规则':'教学局面'
 el.classList.toggle('locked',!canMove())
 if(!canMove()){
  el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
  for(const b of el.querySelectorAll('button'))b.tabIndex=-1
 }
}
function comment(){
 const [,,intro,clue,takeaway]=task.meta
 let tag='',message='',buttons='',note='',c=''
 const retry=btn('retry','独立重试','primary')
 const demo=btn('show','看示范')
 const extra=btn('again','重新练')
 const independent=isExam()&&(used||record().assist)
 if(mode==='intro'){
  tag='先看懂这一步';message=intro
  buttons=btn('show','播放示范 →','primary')+btn('jump','直接跟练')
 }else if(mode==='solve'){
  tag=j===1?'跟着提示试一手':tip?'提示已开启':independent?'练习模式':'独立作答'
  message=info||(j===1||tip?clue:'独立完成本题及变式题，即可掌握本课。用提示、看示范或走错后可独立重试。')
  buttons=(tip<2?btn('hint',tip||j===1?'标出走法':'要个提示'):'')+demo+(independent?retry:'')
 }else if(mode==='branch'){
  tag='双方试走 · '+stack.length+' / 12 手'
  message=info||((stack.length?'刚才走了 '+branch.label+'。':'')+(branch.end||(!branch.moves.length?'暂无合法落点。':stack.length===12?'到达推演上限。':'你可以替双方继续走，看看这一步的后果。推演不会写入实战。')))
  buttons=btn('leave','回到讲解','primary')+btn('undo','撤一步')+btn('reset','重置')
 }else{
  const miss=mode==='miss',needs=mode==='answer'||independent||miss
  c=miss?'wrong':needs?'amber':'right'
  tag=miss?'试试另一个思路':mode==='demo'||mode==='answer'?'示范走法':independent?'走对了 · 再独立试一次':j===1?'跟练成功':book.mastered(k,i)?'本课已掌握 ✓':'独立答对 ✓'
  message=result.reason
  if(!miss)note=takeaway
  const next=training?'继续巩固 →':j===0?'开始跟练 →':j===1?'独立挑战 →':j===2?'变式挑战 →':!book.won(k,i,2)?'补做独立题 →':i<3?'下一课 →':'学习小结 →'
  buttons=needs?(isExam()?retry:btn('retry','自己试试','primary')):btn('next',next,'primary')
  buttons+=btn('compare',before?'看走法':'看原局')
  if(analysisFrame().moves.length)buttons+=btn('explore','往下推演')
  if(miss)buttons+=demo
  else if(j&&!needs)buttons+=extra
 }
 q('comment').className=c
 q('comment').innerHTML='<strong>'+tag+'</strong><p>'+message+'</p>'
 q('takeaway').textContent=note
 q('actions').innerHTML=buttons
 q('memory').textContent=book.warning
 on('next',()=>{
  if(training){
   const target=book.review()[0]
   return target?goto(...target,true,true):mistakes()
  }
  if(j<3)return goto(k,i,j+1)
  if(!book.won(k,i,2))return goto(k,i,2,true)
  if(i<3)return goto(k,i+1,0)
  summary()
 })
 on('jump',()=>goto(k,i,1))
 on('show',showAnswer)
 on('hint',()=>{assist('hints');tip=j===1?2:tip+1;info='';render()})
 on('again',()=>tryAgain(true))
 on('retry',()=>tryAgain(true))
 on('compare',()=>{before=!before;renderBoard();comment()})
 on('explore',()=>{result.origin=mode;explore()})
 on('leave',()=>{branch=null;mode=result.origin;selected=null;info='';render()})
 if(q('undo')){
  q('undo').disabled=q('reset').disabled=!stack.length
  on('undo',()=>{stack.pop();extend()})
  on('reset',()=>{stack=[];extend()})
 }
}
function oldProgress(){
 if(k==='chess'){
  const count=(id,min,max)=>{
   const data=Tempo.get(id,[])
   return Array.isArray(data)?new Set(data.filter(v=>Number.isInteger(v)&&v>=min&&v<max)).size:0
  }
  return '原教程完成 '+count('completed',0,50)+' 课 · 测验 '+count('passed',50,66)+' 题'
 }
 const earned=Tempo.get(k+'.earned',{})
 return '原教程已过 '+games[k].courses.filter((c,n)=>earned[n]===true).length+' / '+games[k].courses.length+' 课'
}
function gateway(){
 const home=k==='chess'?'chess.html?rev=zc12':'./?play='+k
 return '<div class="links"><a id="sprintLink" href="sprint.html?rev=zc30&game='+k+'">限手挑战 ↗</a><a id="setupLink" href="compose.html?rev=zc28&game='+k+'">自摆局面 ↗</a><a href="tactic.html?rev=zc25&game='+k+'">连招实训 ↗</a><a href="'+home+'#academy">基础教程 ↗</a><a href="lines.html?rev=zc13&game='+k+'">开局研究室 ↗</a><a href="daily.html?game='+k+'">每日题 ↗</a><a href="'+home+'#resume=active">去实战 ↗</a></div><small>'+oldProgress()+'　·　学堂另计</small>'
}
function road(){
 q('road').innerHTML='<div class="spread"><b>学习路线</b><button id="summary">已掌握 '+book.total(k)+' / 4　小结 ›</button></div><div class="routes">'+syllabus[k].map(([title],a)=>'<button data-step="'+a+'" aria-pressed="'+(a===i)+'"><span>'+(book.mastered(k,a)?'✓':a+1)+'</span>'+title+'</button>').join('')+'</div>'+gateway()
 act(q('road'),a=>goto(k,a,0))
 on('summary',summary)
}
function progress(){
 const n=book.review().length
 q('mistakes').textContent='待巩固'+(n?' '+n:'')
 q('subjects').innerHTML=book.games.map((t,a)=>'<button data-step="'+a+'" aria-pressed="'+(t===k)+'">'+name(t)+'<span>'+book.total(t)+' / 4</span></button>').join('')
 act(q('subjects'),a=>{const t=book.games[a];if(k!==t)goto(...book.last(t),false,false,true)})
 q('number').textContent='第 0'+(i+1)+' 课　/　'+['入门','应对','技巧','进阶'][i]
 q('title').textContent=label(k,i)
 q('goal').textContent=task.meta[1]
 q('phases').innerHTML=phases.map((title,b)=>'<button data-step="'+b+'" aria-pressed="'+(j===b)+'">'+(book.won(k,i,b)?'✓ ':'')+title+'</button>').join('')
 act(q('phases'),b=>{if(b!==j)goto(k,i,b)})
 road()
}
function render(){progress();renderBoard();comment()}
function dialog(title,body){
 q('sheetTitle').textContent=title;q('details').innerHTML=body
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
function summary(){
 const tests=syllabus[k].flatMap((_,a)=>[2,3].map(b=>({a,b,...book.row(k,a,b)})))
 const complete=tests.filter(t=>t.done&&!t.review)
 const fresh=complete.filter(t=>!t.hints&&!t.errors)
 const pending=tests.filter(t=>t.review)
 const target=pending[0]||tests.find(t=>!t.done)
 const next=book.games.find(t=>book.total(t)<4)
 const route=target?target.review?'重练 '+label(k,target.a):'继续 '+label(k,target.a):next?'学习'+name(next):'查看全部课程'
 const list=syllabus[k].map(([title,,,,use],a)=>{
  const pair=tests.filter(t=>t.a===a)
  const need=pair.find(t=>t.review)||pair.find(t=>!t.done)
  const status=!need?'已掌握':need.review?'待巩固':'待练习'
  return '<section class="recap"><div class="spread"><b>'+title+'</b>'+btn('revisit'+a,status+' ›',!need?'passed':need.review?'pending':'')+'</div><p>'+use+'</p></section>'
 }).join('')
 dialog(name(k)+' · 学习小结','<div class="totals"><span><b>'+book.total(k)+' / 4</b>掌握技能</span><span><b>'+complete.length+' / 8</b>通过测验</span><span><b>'+pending.length+'</b>待巩固</span></div>'+
  '<p>有 '+fresh.length+' 题从未走错或使用提示。'+(target?'建议接下来练习「'+label(k,target.a)+'」。':'四项技能均已掌握。可以试试每日题，或到实战检验。')+'</p>'+
  '<div class="row">'+btn('recommend',route,'primary')+btn('browse','学习地图')+'</div>'+list+gateway())
 on('recommend',()=>{
  if(target)return goto(k,target.a,target.review||book.won(k,target.a,1)?target.b:0,true)
  if(!next)return map()
  const a=syllabus[next].findIndex((_,n)=>!book.mastered(next,n))
  goto(next,a,0)
 })
 on('browse',map)
 for(let a=0;a<4;a++)on('revisit'+a,()=>{
  const r=tests.find(t=>t.a===a&&t.review)
  goto(k,a,r?r.b:0,!!r)
 })
}
function map(){
 const total=book.games.reduce((s,t)=>s+book.total(t),0)
 dialog('学习地图 · '+total+' / 16','<p>每课有示范、跟练和两道测验。两题都独立答对才计入掌握。学习进度仅保存在此浏览器。</p>'+book.games.map(t=>'<div class="mapGame"><div class="spread"><b>'+name(t)+'</b><span>'+book.total(t)+' / 4 课</span></div>'+syllabus[t].map(([title],a)=>'<div class="skill"><b>'+title+'</b>'+phases.map((p,b)=>'<button data-place="'+t+a+b+'" class="'+(book.row(t,a,b).review?'pending':book.won(t,a,b)?'passed':'')+'" aria-current="'+(t===k&&at(a,b))+'">'+(book.row(t,a,b).review?'↻ ':book.won(t,a,b)?'✓ ':'')+p+'</button>').join('')+'</div>').join('')+'</div>').join('')+gateway())
 for(const el of q('details').querySelectorAll('[data-place]'))el.onclick=()=>{
  const x=el.dataset.place;goto(x.slice(0,-2),+x.at(-2),+x.at(-1))
 }
}
function mistakes(){
 const list=book.review()
 dialog('待巩固 · '+list.length+' 题',list.length?'<p>错题、使用提示或查看答案的测验会留在这里。独立答对后移出。</p>'+list.map(([t,a,b],n)=>{
  const r=book.row(t,a,b)
  return '<div class="exercise"><div><b>'+name(t)+' · '+label(t,a)+'</b><small>'+phases[b]+'　失误 '+(r.errors||0)+' 次　提示或示范 '+(r.hints||0)+' 次</small></div>'+btn('fix'+n,'重练')+'</div>'
 }).join(''):'<p>目前没有待巩固的题目。测验中走错、要提示或看示范后，题目会自动收录到这里。</p>'+gateway())
 list.forEach((pos,n)=>on('fix'+n,()=>goto(...pos,true,true)))
}
on('units',map);on('paths',map);on('mistakes',mistakes)
on('close',()=>q('sheet').close())
on('flip',()=>{flip=!flip;renderBoard()})
window.addEventListener('storage',e=>{
 if(!e.key||e.key==='tempo.path.v1'){
  book.refresh();progress()
  if(isExam()&&mode==='solve'){used=used||!!record().assist;comment()}
  if(q('sheet').open)q('sheetTitle').textContent.startsWith('学习地图')?map():q('sheetTitle').textContent.startsWith('待巩固')?mistakes():summary()
 }
})
const asked=url.searchParams.get('game')
const first=book.games.includes(asked)?asked:book.game
const step=url.searchParams.get('step')
const independent=url.searchParams.get('retry')==='1'&&step%4>=2
url.searchParams.delete('retry')
if(/^(?:[0-9]|1[0-5])$/.test(step))goto(first,Math.floor(step/4),step%4,independent,false,!independent)
else goto(...book.last(first),false,false,true)
