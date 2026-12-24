import {reviewed,arena,levels,strengths,progress,expected,validBook,sizes,markReviewed} from './skill-model.js?rev=zc17'
import {opponent} from './skill-ai.js?rev=zc14'
import {paint} from './grid.js?rev=zc12'

const q=id=>document.getElementById(id)
const games=Object.keys(sizes),url=new URL(location.href)
const btn=(id,title,cls='',disabled=false)=>'<button id="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+title+'</button>'
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const name=g=>Tempo.catalog[g][0],key=g=>'skill.v1.'+g
const sign=v=>v>0?'+'+v:String(v),outcome=v=>v===1?'胜':v===0?'负':'和'
const percent=x=>Math.round(x*100)+'%'
const format=time=>new Date(time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
let k,t,bot,book,raw,rows,level,side,flip,frames,at,selected,playing,failed,issue,notice,review,variation,analysis,timeout,started
const last=()=>frames.at(-1)
const active=()=>book.active
const turn=()=>last().s.t===1?0:1
const who=s=>t.g.names[s]
const score=()=>rows.at(-1)?.score??50
const shown=()=>variation?.show?variation.frames[variation.show-1]:frames[at]
const mine=()=>playing&&turn()===active()?.side&&!failed&&!issue
const recommended=()=>score()<38?0:score()<63?1:2
function stopAnalysis(){
 analysis?.terminate();analysis=null;clearTimeout(timeout);variation=null
}
let clinic={}
function stop(){
 clinic={}
 bot?.stop();stopAnalysis()
 selected=null;notice='';failed=false;playing=false;review=null;started=false
}
function open(g,resume=false){
 stop();q('sheet').close()
 k=g;t=arena(g,Chess);bot=opponent(g)
 url.searchParams.set('game',g);history.replaceState(null,'',url)
 raw=Tempo.raw(key(k))
 book=raw===null?{revision:0,history:[],active:null}:Tempo.get(key(k),null)
 issue=''
 if(!validBook(book)){
  issue='原评测记录格式异常，已保留原数据。请选择其他棋种。'
  book={revision:0,history:[],active:null}
 }
 rows=progress(book.history)
 side=active()?.side??(rows.length?1-rows.at(-1).r.side:0)
 level=active()?.level??recommended()
 flip=!!side&&!t.g.stones
 frames=[t.root]
 if(active()){
  try{
   frames=t.restore(active())
   if(last().end)throw Error()
  }catch{issue='上次评测棋谱无法还原，已保留原记录。';frames=[t.root]}
 }
 at=frames.length-1;playing=resume&&!!active()&&!issue
 render()
 if(playing)think()
}
function persist(next){
 if(Tempo.raw(key(k))!==raw){
  issue='这一局已在另一个页面更新，请载入最新进度。'
  playing=false;bot.stop();render();return false
 }
 next.revision=book.revision+1
 if(!validBook(next)||!Tempo.put(key(k),next)){
  issue='浏览器无法保存，已保留上次成功记录。检查存储后可重新载入。'
  playing=false;bot.stop();render();return false
 }
 raw=Tempo.raw(key(k));book=next;rows=progress(book.history)
 return true
}
function start(){
 window.scrollTo(0,0)
 if(active())return open(k,true)
 const record={id:crypto.randomUUID(),moves:[],level,side,date:Date.now()}
 if(!persist({...book,active:record}))return
 selected=null;notice='';playing=true
 frames=[t.root];at=0;render();think()
}
function think(){
 if(!playing||mine()||failed||started||issue)return
 const f=last(),id=active().id
 started=true
 bot.choose(f,level,move=>{
  if(!playing||last()!==f||id!==active()?.id)return
  started=false
  if(!move||!commit(move)){
   failed=true;notice='对手暂时无法计算，已保留棋谱。可重试或稍后回来。';render()
  }
 })
}
function commit(move){
 if(!playing||issue)return false
 const f=t.next(last(),move)
 if(!f)return false
 const r={...active(),moves:active().moves.concat([move])}
 const limit=r.moves.length>= (k==='chess'?600:900)
 selected=null;notice=''
 if(f.end||limit){
  frames.push(f);at++
  finish(r,t.result(f,side)??.5,f.end?'end':'limit')
  return true
 }
 if(!persist({...book,active:r}))return true
 frames.push(f);at++;render();think()
 return true
}
function finish(r,result,reason){
 q('sheet').close()
 const final={...r,result,reason,date:Date.now()}
 if(!persist({...book,history:book.history.concat(final),active:null}))return
 stop();review=rows.at(-1);at=r.moves.length;render()
}
function resign(){
 const early=active().moves.length<=side
 dialog(early?'取消本次评测？':'认输并结算？','<p>'+(early?'你还没有走棋，取消不会计分。':'这盘将计为负局并写入评测记录，无法撤回。')+'</p><div class="row">'+btn('continue','继续比赛')+btn('confirm',early?'取消本局':'确认认输','primary')+'</div>')
 on('continue',()=>q('sheet').close())
 on('confirm',()=>{
  q('sheet').close()
  if(!playing||!active())return
  if(early){if(persist({...book,active:null}))open(k)}
  else finish(active(),0,'resign')
 })
}
function pick(a,d){
 if(!mine()||q('sheet').open)return
 const f=last(),s=f.s
 const candidates=t.allowed(f).filter(m=>m[1]===d&&(t.g.stones||a===m[0]))
 if(candidates.length===1)return commit(candidates[0])
 if(candidates.length>1){
  dialog('升变',candidates.map(m=>btn('as'+m[2],({q:'后',r:'车',b:'象',n:'马'})[m[2]])).join(' '))
  candidates.forEach(m=>on('as'+m[2],()=>{q('sheet').close();commit(m)}))
  return
 }
 if(!t.g.stones&&s.b[d]*s.t>0){
  selected=selected===d?null:d
  notice=selected!==null&&!t.allowed(f).some(m=>m[0]===d)?'这枚棋子没有合法走法。':''
 }else notice=t.g.stones?(s.b[d]?'该点已有棋子。':'此处不能落子。'):a===null?'先选择自己的棋子。':'这步不合法，请确认行棋规则和将军状态。'
 board();controls()
}
function board(){
 const f=shown(),el=q('board'),g=t.g
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 paint(el,k,g,f.s,{flip,selected,last:f.move,targets:selected===null?[]:t.allowed(f).filter(m=>m[0]===selected).map(m=>m[1])},d=>pick(selected,d),(a,d)=>{if(f.s.b[a]*f.s.t>0)pick(a,d)})
 if(!mine())el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 el.classList.toggle('locked',!mine())
 q('turn').textContent=review?(variation?.show?'试算走法':'回看棋谱'):playing?(failed?'等待重试':mine()?'轮到你了':'AI 思考中…'):active()?'评测暂停':name(k)
 q('legend').textContent=review?(f.label||'初始局面'):'我执'+who(side)
 q('index').textContent=review?at+' / '+(frames.length-1)+' 手':(k==='go'?t.g.status(f.s)+'　':'')+'第 '+at+' 手'
}
function card(){
 const now=review||rows.at(-1),total=rows.length
 const w=rows.filter(x=>x.r.result===1).length,d=rows.filter(x=>x.r.result===.5).length
 const head=review?name(k)+' · 本局结算':name(k)+' · 棋力指数'
 const rating=now?now.score:'—'
 const delta=now?'<span class="delta">'+sign(now.change)+'</span>':''
 const detail=review?who(review.r.side)+' · '+levels[review.r.level]+' AI · '+outcome(review.r.result)+'局':total?total+' 局　'+w+' 胜 '+d+' 和 '+(total-w-d)+' 负':'尚未定级　·　首局后出分'
 const stage=review?rows.indexOf(review)+1:total
 q('card').innerHTML='<div><small>'+head+'</small><h1>'+rating+delta+'</h1><b>'+detail+'</b></div><div class="gauge" style="--score:'+(now?rating:0)+'%"><div>'+(stage<5?'定位<br>'+stage+' / 5':'已评测<br>'+stage+' 局')+'</div></div>'
}
const explain='独立评测不提供提示和悔棋。可离开续玩，未结束不计分。'
const rules=()=>k==='go'?'9 路围棋，连续两手停着后按盘面直接数子，白贴 7.5 目。请先提净死子。':k==='five'?'15 路自由五子棋，先连成五子或以上获胜。':k==='xiang'?'中国象棋，按站内规则判将死、困毙和重复局面。':'国际象棋，使用本地 Stockfish 10，对手强度按档位调整。'
function controls(){
 const el=q('coach')
 if(issue){
  el.innerHTML='<p class="warning">'+issue+'</p>'+btn('refresh','载入最新进度')
  return on('refresh',()=>open(k))
 }
 if(review)return replay()
 if(!playing){
  const setup=active()?'<h2>'+who(side)+' · 对阵'+levels[level]+' AI</h2><p>本局已走 '+at+' 手。可以从当前局面继续。</p>':
   '<h2>选择对手</h2><div class="row pickLevel">'+levels.map((l,n)=>btn('level'+n,l,n===level?'chosen':'')).join('')+'</div><div class="row pickSide">'+[0,1].map(n=>btn('side'+n,'执'+who(n),side===n?'chosen':'')).join('')+'</div>'
  const factor=rows.length<5?24:rows.length<15?14:9
  const amount=result=>sign(Math.min(100-score(),Math.max(-score(),Math.round(factor*(result-expected(score(),level))))))
  el.innerHTML=setup+'<div class="forecast">预计变化　胜 '+amount(1)+'　和 '+amount(.5)+'　负 '+amount(0)+'</div>'+btn('startGame',active()?'继续评测 →':'开始人机评测 →','primary')+'<p>'+explain+'</p><small>'+rules()+'</small>'
  on('startGame',start)
  levels.forEach((_,i)=>on('level'+i,()=>{level=i;controls()}))
  for(const i of [0,1])on('side'+i,()=>{side=i;flip=!!i&&!t.g.stones;controls();board()})
  return
 }
 const own=mine(),s=last().s
 const status=failed?'计算中断':own?who(side)+'走棋':'等待 AI 应手'
 const text=notice||(own?(k==='go'&&s.pass?'对手刚停一手。再次停着将立即数子。':t.g.stones?'点击空交叉点落子。':'点击己方棋子，再选落点。'):explain)
 el.innerHTML='<div class="spread"><h2>'+status+'</h2><small>'+levels[level]+' AI</small></div><p>'+text+'</p><div class="row wrap">'+(failed?btn('retry','重试计算','primary'):'')+(k==='go'&&own?btn('pass','停一手'):'')+btn('pause','保存退出')+btn('resign',active().moves.length<=side?'取消本局':'认输')+'</div><div class="moveList">'+frames.slice(-10).map((f,i)=>f.label?tag((frames.indexOf(f))+' '+f.label):'').join('')+'</div><small>'+rules()+'</small>'
 on('pause',()=>open(k));on('resign',resign)
 on('retry',()=>{failed=false;notice='';render();think()})
 on('pass',()=>commit([-1,-1]))
}
function tag(s){return '<span>'+s+'</span>'}
function replay(){
 const {r,score:value,before,p,factor}=review
 const result=r.reason==='resign'?'我方认输':r.reason==='limit'?'达到手数上限，和棋':last().end
 const delta=value-before
 const first=at===0,lastStep=at===frames.length-1
 const recap='<b>'+result+'</b><p>预期得分 '+percent(p)+'，实际 '+percent(r.result)+'，本局系数 '+factor+'。从 '+before+' 分调整到 '+value+' 分（'+sign(delta)+'）。</p>'
 const show=variation?.show||0
 const detail=variation?'<div class="compare"><p>'+variation.text+'</p>'+(variation.frames.length?'<div class="row wrap">'+btn('real','实战 '+frames[at].label,show?'':'chosen')+variation.frames.map((v,i)=>btn('try'+i,(i?'应手 ':'建议 ')+v.label,show===i+1?'chosen':'')).join('')+'</div>':'')+'</div>':''
 q('coach').innerHTML='<div class="row navMoves">'+btn('begin','开局','',first)+btn('prev','上一步','',first)+btn('next','下一步','',lastStep)+btn('end','终局','',lastStep)+'</div><input id="seek" type="range" min="0" max="'+r.moves.length+'" value="'+at+'" aria-label="棋谱步数"><div class="row wrap">'+btn('studyReport','诊断与重练','primary')+btn('analyze','分析这步','',first||!!analysis)+btn('again',active()?'返回当前局':'再来一局')+'</div>'+detail+'<div class="recapText">'+recap+'</div>'
 on('studyReport',studyReport)
 on('again',()=>open(k));on('begin',()=>seek(0));on('end',()=>seek(r.moves.length));on('prev',()=>seek(at-1));on('next',()=>seek(at+1));on('analyze',analyze)
 q('seek').onchange=e=>seek(+e.target.value)
 if(variation){
  const select=i=>{variation.show=i;board();controls()}
  on('real',()=>select(0))
  variation.frames.forEach((f,i)=>on('try'+i,()=>select(i+1)))
 }
}
function seek(n){
 if(n<0||n>=frames.length)return
 stopAnalysis();at=n;board();controls()
}
async function studyReport(){
 if(!review||playing||issue)return
 if(analysis){stopAnalysis();controls()}
 const row=review,modal=q('sheet')
 const current=clinic
 const token=current.token=Symbol()
 const valid=()=>modal.open&&review===row&&current===clinic&&token===current.token
 dialog(name(k)+' · 评测诊断','<p>正在准备本机分析…</p>')
 try{
  const {diagnose}=await import('./diagnosis.js?rev=zc32')
  if(!valid())return
  diagnose({k,position:at,r:row.r,g:t.g,frames,cache:current,modal,mark:()=>markReviewed(k,row.r),
   jump:j=>{
    if(!valid())return
    modal.close();seek(j);window.scrollTo(0,0)
    if(current.current.notes.get(j)?.card)analyze()
   }
  })
 }catch{
  if(valid())q('details').innerHTML='<p>暂时无法加载诊断。请检查离线文件或联网刷新，评测记录已保留。</p>'
 }
}
function analyze(){
 stopAnalysis()
 variation={text:'正在本机试算…',frames:[],show:0}
 const original=frames[at-1]
 function answer(data={}){
  analysis?.terminate();analysis=null;clearTimeout(timeout)
  const trial=[]
  for(const move of (data.pv||[]).slice(0,2)){
   const frame=t.next(trial.at(-1)||original,move)
   if(!frame)break
   trial.push(frame)
  }
  const match=trial[0]?.label===frames[at].label
  if(trial.length&&review)markReviewed(k,review.r)
  variation={frames:trial,show:0,text:trial.length?(data.source.includes('评测诊断')?'':'快速试算 · ')+data.source+'。'+(match?'本手与首选一致。':'可以比较 '+trial[0].label+'。')+'试算不影响评测分。':'本机暂时无法给出建议，可以重试。'}
  controls()
 }
 const note=clinic.current?.notes.get(at)
 if(note?.card)return answer({source:'评测诊断 · '+note.card.source,pv:note.trial})
 if(note?.skip){
  variation={text:note.skip,frames:[],show:0};controls();return
 }
 try{
  const w=analysis=new Worker('./lines-reply.js?rev=zc13')
  w.onmessage=e=>{if(w===analysis)answer(e.data)}
  w.onerror=e=>{e.preventDefault();if(w===analysis)answer()}
  timeout=setTimeout(()=>answer(),6000)
  w.postMessage({k,s:original.s,fen:original.fen})
  controls()
 }catch{answer()}
}
// Point to concrete events in the actual game. A capture is not necessarily a mistake.
function moments(){
 const {r}=review
 const points=[]
 for(let j=r.side+1;j<frames.length;j+=2){
  const mine=frames[j],reply=frames[j+1]
  let title,text,weight=1
  if(reply?.end&&r.result===0){
   title='对手结束了比赛';weight=10
   text=k==='go'?'双方停着后直接数子。检查最后一次停着时，是否仍有未提净的死子或空点可争。':k==='five'?'对手下一手在 '+reply.label+' 成五。回到这一步，检查还有没有自己的胜点或可封堵的缺口。':'对手随后走出 '+reply.label+'。比较另一个应对，检查能否解除威胁。'
  }else if(mine.end&&r.result===1){
   title='你的制胜手';weight=10;text='这手结束了比赛。回看上一手，看看对方留下了什么机会。'
  }else if(k==='go'){
   const taken=reply?reply.s.taken[1-r.side]-mine.s.taken[1-r.side]:0
   if(taken){title='对手提子';text='对手在 '+reply.label+' 提掉了 '+taken+' 子。先数气，看看能否长出、连接或提子解围。';weight=5+taken}
   else if(mine.move[1]>=0&&t.g.chain(mine.s,mine.move[1]).libs.size===1){
    title='落子后只剩一口气';text='检查这块棋能否做活，或弃子能换到什么。';weight=4
   }
  }else if(k==='five'&&mine.description.includes('对方可在')){
   title='出现直接胜点';text=mine.description+' 尝试比较防守和反击的先后。';weight=6
  }else if(['chess','xiang'].includes(k)&&reply){
   const lost=mine.s.b[reply.move[1]]
   if(lost){
    title=mine.move[1]===reply.move[1]?'刚走的子被吃':'对手吃子';weight=4
    text='对手应 '+reply.label+'。看这次交换有无补偿，比较其他候选。'
   }else if(k==='chess'?reply.label.includes('+'):t.g.check(reply.s.b,reply.s.t)){
    title='对手将军';text='下一手 '+reply.label+' 将军。回看王或将帅周围的保护。';weight=3
   }
  }
  if(!title&&j===r.side+1){title='开局第一手';text='比较首选和实战，想想这一步为后续留下了哪些选择。'}
  if(title)points.push({j,title,text,weight})
 }
 return points.sort((a,b)=>b.weight-a.weight||a.j-b.j).slice(0,3).sort((a,b)=>a.j-b.j)
}
function graph(){
 const recent=rows.slice(-12),n=recent.length
 const pts=[recent[0]?.before??50,...recent.map(x=>x.score)].map((v,i)=>[10+300*i/Math.max(1,n),85-v*.75])
 const display='<svg viewBox="0 0 320 96" role="img" aria-label="最近 '+n+' 局棋力趋势"><path d="M10 47.5 H310" stroke="#98b9bd" stroke-dasharray="4 5"/><polyline fill="none" stroke="currentColor" stroke-width="3.3" stroke-linejoin="round" points="'+pts.map(x=>x.join(',')).join(' ')+'"/>'+pts.map(([x,y],i)=>'<circle fill="var(--panel)" stroke="currentColor" stroke-width="2.5" cx="'+x+'" cy="'+y+'" r="4"><title>'+([recent[0]?.before,...recent.map(x=>x.score)][i])+' 分</title></circle>').join('')+'</svg>'
 const caption=rows.length?'建议下局挑战'+levels[recommended()]+'档。'+(rows.length<5?'前 5 局为定位阶段，样本较少。':'可轮换执色，检验两边表现。'):'每种棋独立计分。先与标准 AI 下完一局，即可查看成绩、变化和逐步复盘。'
 q('road').innerHTML='<div class="spread"><b>'+(n?'最近 '+n+' 局趋势':'你的第一场评测')+'</b>'+btn('records','记录 ›')+'</div>'+(n?display:'')+'<p>'+caption+'</p><div class="links"><a href="path.html?rev=zc13&game='+k+'">四棋学堂</a><a href="lines.html?rev=zc13&game='+k+'">开局研究室</a><a href="daily.html?game='+k+'">每日四棋</a></div>'
 on('records',records)
 if(review){
  const picks=moments()
  q('road').insertAdjacentHTML('afterbegin','<section class="moments"><b>实战观察 · 点选分析</b>'+picks.map(p=>'<button id="moment'+p.j+'"><b>第 '+p.j+' 手　'+p.title+' ›</b><span>'+p.text+'</span></button>').join('')+'</section>')
  for(const p of picks)on('moment'+p.j,()=>{seek(p.j);analyze();window.scrollTo(0,0)})
 }
}
function render(){
 q('subjects').innerHTML=games.map(g=>'<button data-game="'+g+'" aria-pressed="'+(k===g)+'">'+name(g)+'</button>').join('')
 for(const b of q('subjects').children)b.onclick=()=>{if(k!==b.dataset.game)open(b.dataset.game)}
 card();board();controls();graph()
}
function dialog(title,body){
 q('sheetTitle').textContent=title;q('details').innerHTML=body
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
function records(){
 const recent=rows.slice().reverse(),seen=reviewed(k)
 const group=levels.map((l,i)=>{
  const list=rows.filter(x=>x.r.level===i)
  return '<span>'+l+'<b>'+(list.length?list.filter(x=>x.r.result===1).length+' 胜 / '+list.length+' 局':'未挑战')+'</b></span>'
 }).join('')
 dialog(name(k)+' · 评测记录','<div class="totals">'+group+'</div>'+(active()?'<p>当前评测已自动保存。'+btn('restore','返回当前局')+'</p>':'')+(rows.length?recent.map(({r,score,change},i)=>'<div class="exercise"><div><b>'+outcome(r.result)+' · '+levels[r.level]+' · '+who(r.side)+'</b><small>'+format(r.date)+'　'+r.moves.length+' 手</small></div><b>'+score+' 分 '+sign(change)+'</b>'+btn('record'+i,seen.has(r.id)?'已复盘':'复盘',seen.has(r.id)?'readRecord':'openRecord')+'</div>').join(''):'<p>还没有评测记录。普通练习对局不参与评分。</p>'))
 on('restore',()=>open(k,true))
 recent.forEach((row,i)=>on('record'+i,()=>showRecord(row)))
}
function showRecord(row){
  if(!row)return dialog('记录不存在','<p>请返回成长档案刷新后重试。</p>')
  let history
  try{history=t.restore(row.r)}catch{return dialog('棋谱异常','<p>无法还原这盘棋，原数据已保留。</p>')}
  markReviewed(k,row.r)
  stop();q('sheet').close()
  frames=history;review=row;side=row.r.side;level=row.r.level;flip=!!side&&!t.g.stones;at=frames.length-1
  render()
}
on('paths',records);on('close',()=>q('sheet').close());on('flip',()=>{flip=!flip;board()})
on('mistakes',()=>dialog('棋力指数怎么算？','<p>本站的 0–100 分练习指数，仅用于对比自己在同一棋种下的表现。没有与正式等级分或其他玩家校准。每种棋从 50 分起算，首盘结束后显示。</p><p>按对局结果计分。胜得 1，和得 0.5，负得 0。入门、标准、挑战三档的参考分为 30、50、70。挑战更强对手时，胜局加分更多，败局扣分更少。</p><p>预期得分 = 1 ÷ (1 + 10 的 ((对手参考分 − 当前分) ÷ 40) 次方)。变化 = 系数 × (实际得分 − 预期得分)，取整后限制在 0–100 分。前 5 局系数 24，第 6 至 15 局为 14，之后为 9。</p><p>不计普通对局、未完局或未出手取消的对局。走棋后认输计负。国际象棋最多 600 手，其余最多 900 手，达到上限未分胜负计和。'+rules()+'</p><p>对局与战绩保存在当前浏览器。清理网站数据将丢失这些记录。</p>'))
window.addEventListener('storage',e=>{if((!e.key||e.key==='tempo.'+key(k))&&Tempo.raw(key(k))!==raw)open(k)})
window.addEventListener('pageshow',e=>{if(e.persisted&&Tempo.raw(key(k))!==raw)open(k)})
document.addEventListener('keydown',e=>{
 if(!review||q('sheet').open||e.target.tagName==='INPUT')return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(at+(e.key==='ArrowLeft'?-1:1))}
})
const wanted=url.searchParams.get('game')
const requested=url.searchParams.get('record'),resume=url.searchParams.get('resume')==='1'
url.searchParams.delete('record');url.searchParams.delete('resume')
open(games.includes(wanted)?wanted:games.find(g=>Tempo.get('skill.v1.'+g,{})?.active)||'chess',resume&&!requested)
if(requested)showRecord(rows.find(x=>x.r.id===requested))
