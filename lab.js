import {lessons,miniature,accomplished} from './duel-lessons.js?rev=zc23'
import {day,due,readCards,record,remove,games,guides} from './lab-store.js?rev=zc11'
import {prepare,same} from './lab-position.js?rev=zc28'
import {paint} from './grid.js?rev=zc12'
const q=id=>document.getElementById(id)
const name=k=>Tempo.catalog[k][0]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(id,text,cls='')=>'<button id="'+id+'" class="'+cls+'">'+esc(text)+'</button>'
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const route=new URL(location.href),initial=route.searchParams.get('game')
let game=games.includes(initial)?initial:'all',theme='',status='all',limit=20
let deck=[],queue=[],card,task,mode,selected,flip,assist,feedback,frames,index,step,branch,guess
let round={},overlay=false,fromStep=0
const focusScope=route.searchParams.get('focus')
let focused=games.includes(initial)&&['mine','both','0','1'].includes(focusScope)&&!!route.searchParams.get('id')
const focusLink='focus.html?rev=zc34&game='+game+'&scope='+focusScope
const sessionKey=()=>focused?'tempo.focus.round.'+initial+'.'+focusScope:'tempo.lab.round'
let subject=games.includes(initial)?initial:'chess'
function showLessons(){
 q('focusLink').href='focus.html?rev=zc34&game='+subject
 q('setupLink').href='compose.html?rev=zc28&game='+subject
 const list=lessons.filter(x=>x.k===subject)
 q('badges').textContent=lessons.filter(accomplished).length+' / '+lessons.length+' 个目标已达成'
 q('drillTabs').innerHTML=games.map(k=>'<button id="drill-'+k+'" aria-pressed="'+(subject===k)+'">'+name(k)+'</button>').join('')
 for(const k of games)on('drill-'+k,()=>{subject=k;showLessons()})
 q('scenes').innerHTML=list.map(c=>'<button class="scene" id="'+c.id+'">'+miniature(c.k,prepare(c,Chess))+
  '<span><b>'+c.title+'</b><small>'+c.goal+'</small><em>'+(accomplished(c)?'✓ 已达成 · 再练':'开始挑战')+' →</em></span></button>').join('')
 list.forEach(c=>on(c.id,()=>scenario(c)))
}
function scenario(c,resume){
 subject=c.k;card=c;task=prepare(c,Chess);mode='solve'
 guess=null;queue=[];showDesk(true)
 q('lesson').textContent='正在准备对练…'
 launch(resume)
}
let duel=null,loading=0,trialPrefix=[]
async function launch(resume){
 const ticket=++loading,owner=task
 try{
  const {spar}=await import('./duel.js?rev=zc28')
  if(ticket!==loading||owner!==task||duel||q('sheet').open)return
  const paths=[]
  const add=(name,frames)=>{
   if(!paths.some(p=>same(p.frames.map(f=>f.move),frames.map(f=>f.move))))paths.push({name,frames})
  }
  if(mode==='compare')add('当前推演',frames.slice(1,step+1))
  if(mode==='explore')add('当前试走',[...trialPrefix,...branch.slice(1)])
  add('原题',[])
  if(guess)add('我的着法',[guess.frame])
  if(mode!=='solve'){
   add('原局走法',[task.lines[0].frames[1]])
   add('首选之后',[task.lines[1].frames[1]])
  }
  const demo=lessons.includes(card)
  spar({task,card,paths,resume,dialog,button,esc,demo,entered:session=>{duel=session;notify()},
   exit:next=>{
    duel=null;selected=null
    if(demo){
     if(next)scenario(lessons[(lessons.indexOf(card)+1)%lessons.length])
     else library()
    }else{render();window.scrollTo(0,0)}
   }})
 }catch{
  if(ticket!==loading)return
  if(duel){duel.stop();duel=null}
  if(lessons.includes(card))library();else render()
  if(resume)try{sessionStorage.removeItem('tempo.lab.duel')}catch{}
  notify(resume?'上次对练无法恢复，已保留原题。':'无法启动对练，请检查网络或离线更新后重试。')
 }
}
function saveRound(){
 try{sessionStorage.setItem(sessionKey(),JSON.stringify({id:card.id,queue:queue.map(c=>c.id),round}))}catch{}
}
const stage=c=>!c.rounds?'未练习':!c.streak?'待攻克':due(c)?'到期复习':'已通过'
const dueText=c=>!c.rounds?'首次挑战':due(c)?'今天复习':c.due-day()===1?'明天复习':(c.due-day())+' 天后复习'
const date=t=>new Date(t).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'})
const links=()=>'<div class="labLinks">'+games.map(k=>'<a href="./?play='+k+'">'+name(k)+' ↗</a>').join('')+'</div>'
function notify(text=''){
 q('noticeLab').hidden=!text;q('noticeLab').textContent=text
}
function dialog(title,body){
 q('sheetTitle').textContent=title
 q('details').innerHTML=body
 q('sheet').showModal()
}
on('close',()=>q('sheet').close())
on('help',()=>dialog('把对局变成练习题','<p>无需棋谱也可以先试「AI 续局挑战」。先达成局面目标，再和 AI 继续下。完成标记只存在本浏览器。</p><p>① 从棋局或战绩打开 AI 复盘，选择你想再练的一步，等分析结束后点「收录这一步」。</p><p>② 批量收录时，国际象棋等全盘评分完成后点「收录转折」。中国象棋、围棋和五子棋先点「整盘分析」，再收录建议重练的转折。每次最多收录 6 题，人机对局只批量收录己方。</p><p>③ 回到这里，先独立下，再看实战应对和其他候选。提示或看答案会记入本次练习，重新独立通过才会推迟复习日期。</p><p>④ 点「AI 对练」，可从原题、答案推演或自由试走中的某一步接着下。选执方和强度，退回合改走后可以切回上一条路线。对练本身不计分。</p><p>主题按推荐理由归类，只统计你主动收录的局面。评分随引擎和计算深度而异。重复收录同一棋谱的同一步会保留第一次的分析和成绩。</p>'+links()))
function showDesk(open){
 q('libraryLab').hidden=open;q('studio').hidden=!open;q('catalog').hidden=!open
 q('catalog').textContent=focused?'跨局选题':'我的题库'
 if(focused&&open)route.searchParams.set('focus',focusScope)
 else route.searchParams.delete('focus')
 if(open)route.searchParams.set('id',card.id)
 else route.searchParams.delete('id')
 route.searchParams.set('game',game)
 history.replaceState(null,'',route)
 window.scrollTo(0,0)
}
function library(){
 loading++
 if(duel){duel.stop();duel=null}
 notify()
 if(card&&!lessons.includes(card))try{sessionStorage.removeItem(sessionKey())}catch{}
 task=card=null
 showDesk(false)
 showLessons()
 try{
  const {cards,invalid}=readCards()
  deck=cards
  if(invalid.length)notify('已跳过 '+invalid.length+' 份格式异常的训练记录，原数据已保留。')
 }catch{deck=[];notify('无法读取实战题库，请检查浏览器存储权限。')}
 renderList()
}
function renderList(){
 const group=deck.filter(c=>game==='all'||c.k===game)
 const themes=[...new Set(group.map(c=>c.theme))]
 if(!themes.includes(theme))theme=''
 if(game!=='all')q('focusLink').href='focus.html?rev=zc34&game='+game
 const base=group.filter(c=>!theme||c.theme===theme)
 const pending=base.filter(c=>due(c)),practiced=base.filter(c=>c.rounds)
 const pass=base.filter(c=>c.streak),first=practiced.filter(c=>c.first)
 const list=base.filter(c=>status==='new'?!c.rounds:status==='due'?due(c):status==='passed'?c.streak:status==='miss'?c.rounds&&!c.streak:true)
 const weight=c=>!due(c)?3:!c.rounds?1:c.streak?2:0
 list.sort((a,b)=>weight(a)-weight(b)||(a.due||0)-(b.due||0))
 q('today').hidden=!pending.length
 q('today').textContent='开始复习 · '+pending.length+' 题 →'
 on('today',()=>begin(pending.sort((a,b)=>weight(a)-weight(b))))
 q('numbers').innerHTML=[['已收录',base.length],['今日待练',pending.length],['首次独立答对',first.length+' / '+practiced.length],['当前独立通过',pass.length]].map(([a,b])=>'<div><b>'+b+'</b>'+a+'</div>').join('')
 const topics=themes.map(t=>{
  const rows=group.filter(c=>c.theme===t)
  return {t,n:rows.length,miss:rows.filter(c=>c.rounds&&!c.streak).length,recovered:rows.filter(c=>c.streak&&c.first===false).length}
 }).sort((a,b)=>b.miss-a.miss||b.n-a.n)
 q('breakdown').innerHTML='<h2>薄弱点追踪</h2><p>首次未独立答对，后来通过的题目计入「已攻克」。</p>'+
  (topics.length?topics.map(({t,n,miss,recovered},i)=>'<button id="topic'+i+'" aria-pressed="'+(theme===t)+'"><b>'+t+'</b>　'+n+' 题<small>待攻克 '+miss+'　·　已攻克 '+recovered+'</small><span><i style="width:'+100*recovered/n+'%"></i><i style="width:'+100*miss/n+'%"></i></span></button>').join(''):'<p>收录后会按训练主题分组。</p>')
 topics.forEach(({t},i)=>on('topic'+i,()=>filter(game,theme===t?'':t,'all')))
 q('filters').innerHTML=['all',...games].map(k=>'<button id="filter-'+k+'" aria-pressed="'+(k===game)+'">'+(k==='all'?'全部':name(k))+'</button>').join('')
 for(const k of ['all',...games])on('filter-'+k,()=>filter(k,'','all'))
 q('theme').innerHTML='<option value="">全部主题</option>'+themes.map(t=>'<option>'+t+'</option>').join('')
 q('status').value=status;q('theme').value=theme
 q('total').textContent=list.length+' 题'
 const el=q('cards')
 if(!list.length){
  el.innerHTML=!group.length?'<div class="emptyLab"><h2>收录第一道实战题</h2><p>从棋局或战绩进入 AI 复盘，点「收录这一步」。也可以在整盘分析后批量收录转折。</p>'+links()+'<a href="daily.html?rev=zc11">先练每日四棋 →</a></div>':'<div class="emptyLab"><p>没有符合条件的题目。</p>'+button('clear','清除筛选')+'</div>'
  on('clear',()=>filter('all','','all'))
  return
 }
 el.innerHTML=list.slice(0,limit).map((c,i)=>'<article><div><small>'+name(c.k)+'　·　第 '+c.moves.length+' 步　·　'+esc(date(c.created))+' 收录</small><h3>'+c.theme+(c.title?' · '+esc(c.title):'')+'</h3><span class="state '+(c.streak?'passed':'')+'">'+stage(c)+'</span><span>'+dueText(c)+'　·　独立答对 '+Number(c.hits)+' / '+Number(c.rounds)+'</span></div><div>'+button('practice'+i,c.rounds?'重练':'开始','primary')+button('delete'+i,'移除')+'</div></article>').join('')+(list.length>limit?button('more','查看更多'):'')
 list.slice(0,limit).forEach((c,i)=>{
  on('practice'+i,()=>begin([c,...list.filter(v=>v.id!==c.id&&due(v))]))
  on('delete'+i,()=>{
   dialog('移除训练题？','<p>'+name(c.k)+' · 第 '+c.moves.length+' 步的练习记录也会移除，原对局不受影响。</p>'+button('confirmDelete','确认移除'))
   on('confirmDelete',()=>{q('sheet').close();try{remove(c);library()}catch(e){notify(e.message)}})
  })
 })
 on('more',()=>{limit+=20;renderList()})
}
function filter(k,t,s){
 game=k;theme=t;status=s;limit=20
 route.searchParams.set('game',game);history.replaceState(null,'',route)
 renderList()
}
q('theme').onchange=e=>filter(game,e.target.value,status)
q('status').onchange=e=>filter(game,theme,e.target.value)
on('catalog',()=>focused?location.assign(focusLink):library())
function begin(items,progress={}){
 round=progress
 queue=items.slice(1)
 card=items[0]
 try{task=prepare(card,Chess)}
 catch{library();notify('无法还原这道题，已保留记录。可以移除后从原局重新收录。');return}
 notify();showDesk(true);saveRound()
 flip=task.origin.state.t<0
 reset()
}
function reset(){
 mode='solve';assist=false;selected=null;guess=null;branch=null;feedback='';overlay=false
 frames=task.history;index=-1;step=frames.length-1
 render()
}
function log(code){
 try{
  card=record(card,code)
  const previous=round[card.id]
  round[card.id]={first:previous?.first||code,last:code}
  saveRound()
 }
 catch(e){
  round[card.id]={first:round[card.id]?.first||'error',last:'error'}
  saveRound();notify(e.message+' 本次成绩未保存。')
 }
}
function hint(){
 if(!assist)log('hint')
 assist=true;feedback=guides[card.theme];render()
}
function compare(i,n=1){
 index=i;frames=(i===-1?task.played:task.lines[i]).frames;step=n;mode='compare';branch=null;selected=null;overlay=false
 render()
}
function answer(raw){
 const frame=task.next(frames[step],raw)
 if(!frame)return
 selected=null
 if(mode==='explore'){
  if(branch.length>=41){feedback='已试走 40 步，请退回或结束试走。';render();return}
  branch.push(frame);step++;feedback='';render();return
 }
 const hit=task.accepted(raw),candidate=task.match(raw)
 guess={hit,frame,candidate,actual:same(raw,card.real.path[0])}
 if(!assist)log(hit?'hit':'miss')
 feedback='你走了 '+frame.label+'。'+(hit?(candidate===1?'与首选一致。':'也是可接受的候选。'):guess.actual?'和实战相同，看看首选哪里不同。':candidate>0?'也是候选，但评分低于本题通过标准。':'未列入当前候选，可以从这步继续试走。')
 if(assist)feedback+=' 本次用过提示，请再独立练习。'
 compare(hit?candidate:1)
}
function reveal(){
 if(!assist)log('show')
 feedback='已查看答案，独立通过后才会安排下次复习。'
 compare(1)
}
function attempt(from,to,options){
 const possible=options.filter(o=>o.move[0]===from&&o.move[1]===to)
 if(!possible.length)return false
 if(possible.length===1)answer(possible[0].raw)
 else{
  dialog('选择升变棋子',possible.map(o=>button('promote'+o.move[2],({q:'后',n:'马',b:'象',r:'车'})[o.move[2]])).join(' '))
  possible.forEach(o=>on('promote'+o.move[2],()=>{q('sheet').close();answer(o.raw)}))
 }
 return true
}
function arrows(el){
 const point=i=>{
  const tile=el.querySelector('[data-i="'+i+'"]')
  return [parseFloat(tile.style.left),parseFloat(tile.style.top)]
 }
 let svg=''
 function mark([a,b],color){
  if(b<0)return
  const [u,v]=point(b)
  if(a<0){
   const r=38/(card.n+1)
   svg+='<circle cx="'+u+'" cy="'+v+'" r="'+r+'" stroke="'+color+'" fill="'+color+'" fill-opacity=".28"/>'
   return
  }
  const [x,y]=point(a),len=Math.hypot(u-x,v-y)
  const dx=(u-x)/len,dy=(v-y)/len,tx=u-dx*3.4,ty=v-dy*3.4
  svg+='<path stroke="'+color+'" d="M'+x+' '+y+' L'+tx+' '+ty+' m'+(-dx*2-dy*2)+' '+(-dy*2+dx*2)+' L'+tx+' '+ty+' l'+(-dx*2+dy*2)+' '+(-dy*2-dx*2)+'"/>'
 }
 if(overlay){
  const best=task.lines[1].frames[1].move,real=task.lines[0].frames[1].move
  if(!same(real,best))mark(real,'#b64925')
  mark(best,'#1260c9')
 }else if(step&&frames[step].move?.[0]>=0)mark(frames[step].move,'#b75b13')
 if(svg)el.insertAdjacentHTML('beforeend','<svg viewBox="0 0 100 100" class="lessonArrow" aria-hidden="true" preserveAspectRatio="none">'+svg+'</svg>')
}
function board(options,can){
 const frame=frames[step],g=task.g,s=frame.state,el=q('board')
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 function pick(i){
  if(!can)return
  if(attempt(g.stones?-1:selected,i,options))return
  if(!g.stones&&s.b[i]*s.t>0)selected=selected===i?null:i
  else{selected=null;feedback=g.stones?'这里不能落子。':'请选择能走到目标位置的棋子。'}
  render()
 }
 paint(el,card.k,g,s,{flip,selected,last:frame.move,targets:options.filter(x=>x.move[0]===selected).map(x=>x.move[1])},pick,(a,d)=>{if(can)attempt(a,d,options)})
 if(mode==='compare'||mode==='explore')arrows(el)
 if(!can)el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 q('north').innerHTML='<b>'+g.names[s.t===1?0:1]+(can&&options.length?'走棋':mode==='compare'?' · 对照推演':options.length?'':' · 查看局面')+'</b>'+button('flip','翻转 ⇅')
 on('flip',()=>{flip=!flip;render()})
 q('south').innerHTML=overlay?'<span class="legendLab"><b>实战 '+esc(task.lines[0].frames[1].label)+'</b><b>首选 '+esc(task.lines[1].frames[1].label)+'</b></span>':'<small>'+esc(card.source)+'</small><b>'+esc(frame.label||'初始局面')+'</b>'
}
function navigate(n){
 selected=null;overlay=false;step=Math.max(0,Math.min(frames.length-1,n));render()
}
function explore(first){
 trialPrefix=first===guess?.frame?[first]:frames.slice(1,step+1)
 fromStep=step;overlay=false
 branch=[first];frames=branch;step=0;selected=null;mode='explore'
 feedback='';render()
}
function loss(diff=card.loss){
 if(!Number.isFinite(diff))return '轻量估算'
 if(!diff)return '与首选同分'
 if(card.k==='chess')return diff>=5000?'涉及杀棋':'相差约 '+(diff/100).toFixed(2)+' 兵'
 if(diff>=50000)return card.k==='go'?'涉及终局数子':'涉及胜负手'
 return diff<1?'评分接近':'启发式差值 '+Math.round(diff)+' 分'
}
function render(){
 const solving=mode==='solve',exploring=mode==='explore',can=exploring||solving&&step===frames.length-1
 const frame=frames[step],options=can?task.legal(frame):[]
 board(options,can)
 q('gameLabel').textContent=name(card.k)+'　·　第 '+card.moves.length+' 步'
 q('stepLabel').textContent=focused?'跨局重练 · '+(queue.length?'还剩 '+(queue.length+1)+' 题':'最后一题'):queue.length?'后续 '+queue.length+' 题':'本轮最后一题'
 q('context').textContent=(card.title||'个人棋谱')+'　·　'+(solving?'独立挑战':card.theme)
 const heading=solving?can?'你会怎么走？':'回看前序着法':exploring?'自由试走':!guess?'答案演示':guess.hit?'找到了好棋':'比较一下两种走法'
 const pass=card.k==='go'&&options.some(o=>o.move[1]===-1)?button('pass','停着'):''
 let html='<div class="dBar"><h2>'+heading+'</h2>'+(!solving||can?button('duel','AI 对练 ↗'):'')+'</div>'
 if(solving){
  html+='<p>'+(can?(card.k==='chess'?'找出分析首选，或与首选相差不超过 0.30 兵的已列候选。':'找出本机分析的首选或并列候选。评分只作练习参考。'):'这里仅回看原局。回到题目后再落子。')+'</p>'
  if(can)html+='<div class="row wrap actions">'+pass+button('hint','提示')+button('show','看答案')+(queue.length?button('skip','跳过'):'')+'</div>'
  if(frames.length>1)html+='<div class="row wrap playback">'+button('back','‹ 前一步')+button('forward','后一步 ›')+button('return','回到题目')+'</div>'
 }else if(exploring){
  html+='<p>'+(!options.length?'变化结束。':'从选中的局面继续走，最多 40 步。')+'试走不会改动评分或原局。</p><div class="row wrap actions">'+pass+button('undo','退一步')+button('endTrial','结束试走')+'</div><p>'+esc(branch.map(f=>f.label).filter(Boolean).join(' → '))+'</p>'
 }else{
  const current=index===-1?task.played:task.lines[index]
  html+='<div class="row wrap compare">'+task.lines.map((l,i)=>button('line'+i,['实战','首选','次选','备选'][i]+' '+l.frames[1].label,i===index?'current':'')).join('')+'</div>'
  html+='<div class="row wrap playback">'+button('back','‹ 上一步')+'<span class="stepCount">'+step+' / '+(frames.length-1)+'</span>'+button('forward','下一步 ›')+'<div class="track">'+frames.map((f,j)=>button('frame'+j,j?f.label:'原题',j===step?'current':'')).join('')+'</div></div>'
  html+='<div class="row wrap actions">'+button('retry','独立重练')+button('next',queue.length?'下一题 →':'本轮总结','primary')+'</div>'
  const metric=index>1?loss(task.lines[1].value-current.value):loss()
  html+='<div class="labCompare">'+button('overlay',overlay?'关闭对比':'对比落点',overlay?'current':'')+(task.played?button('played','原局后续',index===-1?'current':''):'')+'</div>'
  if(overlay){
   const [actual,best]=task.lines
   html+='<div class="impact">'+(same(actual.path[0],best.path[0])?'<p>实战与首选相同。</p>':'<p><b>实战 '+esc(actual.frames[1].label)+'</b>　'+esc(actual.effect||actual.why)+'</p>')+
    '<p><b>首选 '+esc(best.frames[1].label)+'</b>　'+esc(best.effect||best.why)+'</p></div>'
  }else{
   html+='<p><b>'+esc(index===1?'实战对比 · '+metric:metric)+'</b>　'+esc(current.why)+'</p>'
   if(index!==-1&&card.k!=='chess'&&current.effect)html+='<p class="outcome">'+esc(current.effect)+'</p>'
   html+='<small>'+(index===-1?'正在回看原局。':index===0?'实战第一步之后为分析推演。':'候选变化仅代表当时分析结果。')+'</small>'
  }
  html+='<div class="row wrap actions">'+button('trial','从此处试走')+(guess?button('myMove','试走我的着法'):'')+'</div>'
 }
 if(feedback)html+='<div class="response">'+esc(feedback)+'</div>'
 q('lesson').innerHTML=html
 if(focused&&mode==='compare'){
  const lesson=q('lesson')
  lesson.querySelector('.dBar').after(lesson.querySelector('.actions'))
 }
 q('trackRecord').textContent=card.rounds?'首次'+(card.first?'独立答对':'未独立答对')+'　·　独立答对 '+card.hits+' / '+card.rounds+'　·　'+dueText(card):'还未尝试。提示和看答案会计入本次记录。'
 q('trackRecord').insertAdjacentHTML('beforeend','<div>'+button('bring','用这个局面摆棋 ↗')+'</div>')
 on('bring',()=>{
  try{
   sessionStorage.setItem('tempo.compose.bring',JSON.stringify({name:'实战训练 · '+name(card.k),flip:!!flip,p:{...frame.state,k:card.k,fen:frame.fen||''}}))
   location.assign('compose.html?rev=zc28&game='+card.k+'&bring=1')
  }catch{notify('暂时无法传递局面，请检查浏览器存储。')}
 })
 on('duel',()=>launch())
 on('pass',()=>answer([-1,-1]))
 on('hint',hint);if(q('hint'))q('hint').disabled=assist
 on('show',reveal);on('skip',()=>{round[card.id]??={first:'skip',last:'skip'};begin(queue,round)});on('retry',reset)
 on('next',()=>queue.length?begin(queue,round):summary())
 on('played',()=>compare(-1))
 on('overlay',()=>{overlay=!overlay;step=overlay?0:1;render()})
 on('return',()=>navigate(frames.length-1))
 on('back',()=>navigate(step-1));on('forward',()=>navigate(step+1))
 if(q('back')){q('back').disabled=!step;q('forward').disabled=step===frames.length-1}
 if(q('return'))q('return').disabled=can
 task.lines.forEach((l,i)=>on('line'+i,()=>compare(i)))
 frames.forEach((f,i)=>on('frame'+i,()=>navigate(i)))
 on('trial',()=>explore(frame));on('myMove',()=>explore(guess.frame))
 on('undo',()=>{if(branch.length>1){branch.pop();step--;selected=null;render()}})
 if(q('undo'))q('undo').disabled=branch.length<=1
 on('endTrial',()=>{feedback='';compare(index,fromStep)})
}
function scoreSheet(rows,passed,first,missed){
 const clean=passed===rows.length
 const codes={skip:'跳过',show:'看过答案',hint:'使用提示',miss:'未命中',error:'未写入'}
 const hero='<div class="labResult'+(clean?' clear':'')+'"><b>'+passed+' / '+rows.length+'</b><div><strong>'+(clean?'全部独立通过':'还有 '+missed.length+' 题可以再试')+'</strong><small>首答通过 '+first+'　·　重练通过 '+(passed-first)+'</small></div></div>'
 const order=Object.keys(round)
 const cards=rows.slice().sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
 const list=cards.slice(0,8).map(c=>{
  const r=round[c.id],ok=r.last==='hit'
  const tag=ok?r.first==='hit'?'首答通过':'重练通过':codes[r.last]||'再试一次'
  return '<div class="scoreItem"><div><b>'+esc(c.theme)+' · 第 '+c.moves.length+' 手</b><small>'+esc(c.title||name(c.k))+(ok?' · '+dueText(c):'')+'</small></div><span class="'+(ok?'pass':'repeat')+'">'+tag+'</span></div>'
 }).join('')
 return hero+'<div class="scoreItems">'+list+'</div>'+(rows.length>8?'<small>仅展示前 8 题，完整成绩见题库。</small>':'')
}
function summary(){
 const fromFocus=focused
 library()
 focused=false
 const rows=deck.filter(c=>round[c.id]),missed=rows.filter(c=>round[c.id].last!=='hit')
 const first=rows.filter(c=>round[c.id].first==='hit'&&round[c.id].last==='hit').length
 const passed=rows.length-missed.length
 if(!rows.length){
  dialog('本轮总结','<p>本组练习记录已移除或暂时无法读取，未统计成绩。</p>')
  return
 }
 const tags=[...new Set(missed.map(c=>c.theme))]
 dialog('本轮总结',scoreSheet(rows,passed,first,missed)+'<div class="recapActions">'+
  (missed.length?'<p>建议继续练习　'+tags.join('、')+'</p>'+button('retryRound','再练剩余 '+missed.length+' 题','primary'):'')+' '+button('backDeck','查看题库')+(fromFocus?' <a href="'+focusLink+'">查看跨局进度 →</a>':'')+'</div>')
 on('retryRound',()=>{q('sheet').close();focused=fromFocus;begin(missed)})
 on('backDeck',()=>q('sheet').close())
}
document.addEventListener('keydown',e=>{
 if(!task||duel||lessons.includes(card)||q('sheet').open||mode==='explore'||e.altKey||e.ctrlKey||e.metaKey)return
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();navigate(step+(e.key==='ArrowLeft'?-1:1))}
})
window.addEventListener('storage',e=>{if(!task&&(!e.key||e.key.startsWith('tempo.lab.')))library()})
window.addEventListener('pagehide',()=>{if(duel){duel.stop(false);duel=null}})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
const initialId=route.searchParams.get('id')
library()
if(initialId){
 const found=deck.find(c=>c.id===initialId)
 let prior
 try{prior=JSON.parse(sessionStorage.getItem(sessionKey()))}catch{}
 const sample=lessons.find(x=>x.id===initialId)
 let data
 try{data=JSON.parse(sessionStorage.getItem('tempo.lab.duel'))}catch{}
 if(!found||found.k!==initial)focused=false
 if(sample)scenario(sample,data?.id===initialId?data:null)
 else if(found&&prior?.id===initialId&&Array.isArray(prior.queue)&&prior.round){
  const map=new Map(deck.map(c=>[c.id,c]))
  begin([found,...prior.queue.map(id=>map.get(id)).filter(Boolean)],prior.round)
 }else if(found)begin([found])
 else notify('该训练题已移除，或保存在另一台设备上。')
 if(found&&task&&data?.id===card.id)launch(data)
}
