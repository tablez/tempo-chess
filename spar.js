import {games,boardModel,choose,report} from './spar-model.js?rev=zc35'
import {analyst} from './spar-ai.js?rev=zc35'
import {paint} from './grid.js?rev=zc12'
import {rawStep} from './duel-model.js?rev=zc23'
import {same} from './lab-position.js?rev=zc28'
import {collectInto} from './lab-store.js?rev=zc11'
import {esc,name} from './hall-data.js?rev=zc18'

const q=id=>document.getElementById(id)
const btn=(id,text,primary=false,off=false)=>'<button id="'+id+'"'+(primary?' class="primary"':'')+(off?' disabled':'')+'>'+esc(text)+'</button>'
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const url=new URL(location.href),k=url.searchParams.get('game')
const inputKey='tempo.spar.input.'+k,roundKey='tempo.spar.round.'+k
const source=key=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}}
const intl=k==='chess'
const styles={vary:'优先变招',best:'首选应手',random:'随机候选'}
const depths=[3,5,8]
const seed=source(inputKey),prior=source(roundKey)
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x)
const launchId=url.searchParams.get('id')
let model,ai,at,side,count,style,flip,run,selected,phase,busy='',failure='',token=0
const retried=new Map()
let tips=[],hint,results=[],chosen=0,position=0,display,mode,blind=false,attempt,previous,notice='',autosave=true
const frame=()=>run.at(-1)
const reference=()=>model.book
const playerMoves=()=>run.slice(at+1).filter(f=>f.parent.state.t===side)
const total=()=>playerMoves().length
const myTurn=()=>frame().state.t===side&&!frame().end
const complete=()=>frame().end||total()>=count
const startStatus=()=>at?'第 '+at+' 手后':'初始局面'
const ask=(i,actual)=>ai.ask(run,i,actual)
const tipLabel=()=>tips.length?' · 提示 '+tips.length+' 手':''
function stop(){
 token++;ai?.stop();busy='';failure='';hint=null;selected=null
 q('sheet').close();q('archive').replaceChildren()
}
function save(){
 try{
  const moves=run.slice(at+1).map(rawStep)
  sessionStorage.setItem(roundKey,JSON.stringify({id:seed.id,at,side,count,style,flip,moves,tips,finish:phase==='review'}))
 }catch{autosave=false}
}
function validPrior(x){
 return x&&x.id===seed.id&&[1,-1].includes(x.side)&&depths.includes(x.count)&&Object.hasOwn(styles,x.style)&&
 Number.isInteger(x.at)&&x.at>=0&&x.at<model.book.length&&Array.isArray(x.moves)&&Array.isArray(x.tips)
}
function init(){
 if(!games.includes(k)||!validId(launchId)||seed?.id!==launchId||seed.k!==k)throw Error()
 model=boardModel(seed,Chess);ai=analyst(k)
 q('title').textContent=seed.title;q('title').title=seed.title
 q('books').href='branches.html?rev=zc35&game='+k
 q('back').href='lines.html?rev=zc35&game='+k
 if(seed.source==='tree'){
  q('back').href=q('books').href;q('back').textContent='‹ 我的开局树'
  q('books').textContent='开局研究室';q('books').href='lines.html?rev=zc35&game='+k
 }
 at=seed.at;side=seed.side?-1:1;style='vary';count=3
 if(model.book[at].end){at=Math.max(0,at-1);notice='原局已经结束，起点已退到终局前一手。'}
 if(prior?.id===seed.id){
  try{
   if(!validPrior(prior))throw Error()
   const restored=model.replay(prior.at,prior.moves)
   const played=restored.slice(prior.at+1)
   const turns=played.filter(x=>x.parent.state.t===prior.side)
   if(turns.length>prior.count||turns.length===prior.count&&turns.at(-1)!==restored.at(-1))throw Error()
   if(prior.tips.length>8||prior.tips.some(i=>!Number.isInteger(i)||i<=prior.at||restored[i-1]?.state.t!==prior.side))throw Error()
   run=restored;at=prior.at;side=prior.side;style=prior.style;count=prior.count;flip=!!prior.flip;tips=[...new Set(prior.tips)]
   if((prior.finish&&total())||complete())finish()
   else{phase='live';advance()}
   return
  }catch{notice='上次训练进度无法还原。可以从参考棋谱重新开始。'}
 }
 setup()
}
function setup(){
 stop();phase='setup';run=reference().slice(0,at+1);flip=side<0&&!model.g.stones
 tips=[];results=[];blind=false;render()
}
function start(){
 stop();notice='';phase='live';tips=[];results=[];blind=false;attempt=null
 run=reference().slice(0,at+1);save();advance()
 window.scrollTo(0,0)
}
function again(swap){
 previous=run[at+1]&&rawStep(run[at+1])
 if(swap){side=-side;flip=side<0&&!model.g.stones;previous=null}
 start()
}
function push(f){
 if(!f)return
 selected=null;hint=null;run.push(f);notice=''
 save();advance()
}
function advance(){
 if(complete())return finish()
 if(!myTurn())return opponent()
 render()
}
async function opponent(){
 const my=++token,i=frame().depth
 busy='AI 正在应手…';failure='';render()
 try{
  const [analysis]=await Promise.all([ask(i),new Promise(ok=>setTimeout(ok,matchMedia('(prefers-reduced-motion: reduce)').matches?0:360))])
  if(my!==token)return
  const rows=analysis.rows.filter(row=>model.play(frame(),row.path[0]))
  const expected=!model.deviation(run)&&reference()[i+1]
  const pick=choose(rows,style,expected?rawStep(expected):null,i===at?previous:null)
  const next=pick&&model.play(frame(),pick.path[0])
  if(!next)throw Error()
  busy='';push(next)
 }catch{if(my===token){busy='';failure='reply';render()}}
}
async function suggest(){
 const my=++token
 busy='寻找候选…';failure='';render()
 try{
  const data=await ask(frame().depth)
  if(my!==token)return
  const result=model.play(frame(),data.rows[0].path[0])
  if(!result)throw Error()
  if(!tips.includes(result.depth))tips.push(result.depth)
  hint=result;busy='';save();render()
 }catch{if(my===token){failure='hint';busy='';render()}}
}
function undo(){
 const last=playerMoves().at(-1)
 if(!last)return
 stop();run.length=last.depth;tips=tips.filter(x=>x<=run.length)
 notice='已退回你的上一手。';save();advance()
}
function finish(){
 stop();retried.clear();phase='review';results=[];blind=false;attempt=null;notice=''
 save();score()
}
async function score(){
 const my=++token
 failure=''
 try{
  const turns=playerMoves()
  for(let j=results.length;j<turns.length;j++){
   busy='复核我的着法 '+(j+1)+' / '+turns.length;render()
   const f=turns[j],i=f.depth,raw=rawStep(f)
   const pre=await ask(i-1,raw)
   if(my!==token)return
   const post=intl&&!f.end?await ask(i):null
   if(my!==token)return
   results.push(report(model,run,i,pre,post,seed.title))
  }
  busy=''
  if(results.length)view(Math.max(0,results.findIndex(x=>x.mark)),'played',1)
  else render()
 }catch{if(my===token){failure='score';busy='';render()}}
}
function view(index,kind,step=1,answer=null){
 blind=kind==='blind';attempt=answer;selected=null;chosen=index;mode=kind
 const item=results[chosen],origin=run[item.i-1]
 if(kind==='played')display=run.slice(item.i-1)
 else if(kind==='reference')display=reference().slice(item.i-1)
 else if(kind==='blind')display=[origin]
 else if(kind==='try')display=[origin,answer.frame]
 else display=model.trail(origin,item.card.lines[Number(kind)].path)
 position=Math.min(step,display.length-1)
 q('archive').replaceChildren();render()
}
function tryMove(f){
 const item=results[chosen],lines=item.card.lines
 const match=lines.findIndex(x=>same(x.path[0],rawStep(f)))
 const ok=match===0||match>0&&lines[0].value-lines[match].value<=(intl&&Math.abs(lines[0].value)<99000?30:0)
 retried.set(item.i,ok)
 view(chosen,'try',1,{ok,frame:f})
}
function showBoard(f,can){
 const el=q('board'),g=model.g,s=f.state
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 const legal=can?model.legal(f):[]
 const play=o=>{
  if(!can||f!==shown()||busy)return
  const next=model.play(f,o.raw)
  if(next)blind?tryMove(next):push(next)
 }
 function pick(from,to){
  if(!can||busy||q('sheet').open)return
  const group=legal.filter(x=>x.move[0]===from&&x.move[1]===to)
  if(group.length===1)return play(group[0])
  if(group.length>1){
   q('caption').textContent='选择升变棋子'
   q('body').innerHTML='<div class="buttons">'+group.map(o=>btn('promote'+o.move[2],({q:'后',n:'马',r:'车',b:'象'})[o.move[2]])).join('')+'</div>'
   for(const o of group)on('promote'+o.move[2],()=>{q('sheet').close();play(o)})
   q('sheet').showModal();return
  }
  selected=!g.stones&&s.b[to]*s.t>0&&selected!==to?to:null;showBoard(f,can)
 }
 paint(el,k,g,s,{flip,selected,last:f.move,targets:selected===null?[]:legal.filter(x=>x.move[0]===selected).map(x=>x.move[1]),tip:hint?.move,
  area:k==='go'&&s.win!==undefined?g.area(s):null},i=>pick(g.stones?-1:selected,i),pick)
 if(!can)el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 on('pass',()=>pick(-1,-1))
}
function shown(){
 return phase==='review'&&!busy&&!failure&&results.length?display[position]:frame()
}
function drawTrack(){
 const split=model.deviation(run),track=q('track')
 const clickable=phase==='review'&&!busy&&!failure&&results.length&&!blind
 const sequence=phase==='setup'||clickable&&mode==='book'?reference():run
 const active=phase==='setup'?at:clickable?sequence.indexOf(shown()):run.length-1
 track.innerHTML=sequence.map((f,i)=>{
  const tag=phase==='setup'||clickable?'button':'span'
  return '<'+tag+' class="'+(i===active?'selected ':'')+(split&&i===split?'changed':'')+'" data-index="'+i+'">'+(i?i+' '+esc(f.label):'起点')+'</'+tag+'>'
 }).join('')
 if(phase==='setup')for(const b of track.children)b.onclick=()=>adjust(+b.dataset.index)
 if(clickable)for(const b of track.children)b.onclick=()=>browse(mode==='book'?'book':'actual',+b.dataset.index)
 const el=track.querySelector('.selected')
 track.scrollLeft=el?el.offsetLeft-track.firstChild.offsetLeft-track.clientWidth/2+el.clientWidth/2:0
}
function adjust(n){
 const next=reference()[n]
 if(!next||next.end)return
 const letAI=frame().state.t!==side
 at=n;side=letAI?-next.state.t:next.state.t
 notice='';setup()
}
function settings(){
 const max=reference().length-1-Number(reference().at(-1).end)
 const opt=(v,text,current)=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+text+'</option>'
 q('detail').innerHTML='<div class="launchBar"><h2>从哪里接手？</h2>'+btn('start','开始对练 →',true)+'</div><div id="settings">'+
 '<label for="offset">'+startStatus()+' <small>可选 0–'+max+' 手</small></label>'+
 '<div class="adjust">'+btn('earlier','−',false,!at)+'<input type="range" id="offset" min="0" max="'+max+'" value="'+at+'" aria-label="开局起点">'+btn('later','＋',false,at>=max)+'</div>'+
 '<label>我的执方<select id="side">'+[1,-1].map(s=>opt(s,model.side(s)+(frame().state.t===s?' · 我先走':' · AI 先走'),side)).join('')+'</select></label>'+
 '<label>应手方式<select id="style">'+Object.entries(styles).map(([s,v])=>opt(s,v,style)).join('')+'</select></label>'+
 '<label>练习长度<select id="length">'+depths.map(v=>opt(v,'我走 '+v+' 手',count)).join('')+'</select></label>'+
 '</div><p id="strategy"></p><small>接手后双方自由走棋，不计棋力或开局通过数。</small>'
 on('earlier',()=>adjust(at-1));on('later',()=>adjust(at+1))
 q('offset').onchange=e=>adjust(+e.target.value)
 q('side').onchange=e=>{side=+e.target.value;setup()}
 q('length').onchange=e=>{count=+e.target.value}
 const describe=()=>q('strategy').textContent=style==='best'?'AI 每次选择当前搜索的第一候选。':style==='random'?'AI 从最多三个合法候选中随机选一手。':at===max?'这段参考谱已到末尾。AI 会从候选中选招，自由续下。':'遇到参考谱上的局面时，AI 优先从候选中选不同的应手。没有其他候选时会沿谱走。'
 q('style').onchange=e=>{style=e.target.value;describe()};describe()
 on('start',start)
}
function live(){
 const can=myTurn()&&!busy
 q('tool').innerHTML=(k==='go'&&can?btn('pass','停着'):'')+
  btn('hint',hint?'已提示':'提示',false,!can||!!hint)+btn('undo','退回合',false,!total())+
  btn('finish','提前复核',true,!total())+btn('reset','设置')
 const split=model.deviation(run)
 q('detail').innerHTML='<h2>'+(busy||failure?'本机计算':can?'轮到你了':'等待 AI')+'</h2>'+
 '<div id="progress">'+Array.from({length:count},(_,i)=>{
  const move=playerMoves()[i]
  return '<span class="'+(move?tips.includes(move.depth)?'assisted':'played':'')+'"></span>'
 }).join('')+'</div><p>'+styles[style]+' · 你执'+model.side(side)+'，已走 '+total()+' / '+count+' 手'+tipLabel()+'</p>'+
 (hint?'<p class="guide">可考虑 '+esc(hint.label)+'。'+esc(model.note(hint,side))+'</p>':'')+
 (failure?'<p>本机计算中断，请检查是否已更新离线资源。棋谱仍然保留。</p>'+btn('retry','重新计算',true):
 '<p>'+(busy||esc(model.note(frame(),side)))+'</p>')+
 '<small>'+(split?'第 '+split+' 手开始偏离参考谱。偏离本身不计失误。':frame().depth>=reference().length?'已进入参考谱之后的自由对练。':'虚线标记首次变招。')+'</small>'
 on('retry',failure==='hint'?suggest:opponent)
 on('hint',suggest);on('undo',undo);on('finish',finish);on('reset',setup)
}
function browse(kind,step){
 mode=kind;blind=false;attempt=null;selected=null
 display=kind==='book'?reference():run
 position=Math.max(0,Math.min(step,display.length-1))
 q('archive').replaceChildren();render()
}
function showPivot(split){
 const base=split||Math.min(reference().length-1,run.length-1)
 const item=display[position]
 const toggle=(id,txt,active)=>'<button id="'+id+'" aria-pressed="'+active+'">'+txt+'</button>'
 q('detail').innerHTML='<h2>'+(split?'第 '+split+' 手开始不同':'对照参考棋谱')+'</h2>'+
  '<p class="guide">'+(split?'本轮 '+esc(run[split].label)+'，原谱 '+esc(reference()[split].label)+'。先退一手，再切换两条路线观察应对。':'这段练习与参考棋谱的共有部分一致。')+'</p>'+
  '<div class="slot">'+toggle('thisRun','本轮实战',mode==='actual')+toggle('thisBook','参考棋谱',mode==='book')+'</div>'+
  '<div class="lineTools">'+btn('prev','‹ 上一步',false,!position)+'<span>'+position+' / '+(display.length-1)+'</span>'+btn('next','下一步 ›',false,position>=display.length-1)+'</div>'+
  '<p>'+esc(model.note(item,side).replaceAll('原题','起点'))+'</p>'+
  '<div class="buttons">'+btn('toPivot',split?'定位变招':'定位末手')+btn('toResults','返回逐手复核',true)+'</div>'
 on('prev',()=>browse(mode,position-1));on('next',()=>browse(mode,position+1))
 on('thisRun',()=>browse('actual',position));on('thisBook',()=>browse('book',position))
 on('toPivot',()=>browse(mode,base));on('toResults',()=>view(chosen,'played'))
}
function review(){
 const moves=playerMoves()
 q('tool').innerHTML=btn('again','再来一次',true)+btn('swap','换边练')+btn('reset','调起点')
 on('again',()=>again(false));on('swap',()=>again(true));on('reset',setup)
 const detail=q('detail')
 if(busy||failure){
  detail.innerHTML='<h2>'+(failure?'复核暂时中断':busy)+'</h2><p>保留实际着法，逐手核对候选。'+(failure?'可从未完成的位置重试。':'')+'</p>'+
    (failure?btn('retry','继续复核',true):btn('pause','暂停复核'))
  on('retry',score);on('pause',()=>{stop();failure='score';render()})
  return
 }
 const f=frame(),split=model.deviation(run)
 const end=f.end?(f.win===side?'你赢了':!f.win?'和棋':'AI 获胜')+' · '+(f.reason||'终局'):total()<count?'提前复核':'本组完成'
 const deviation=split?'第 '+split+' 手'+(run[split].parent.state.t===side?'你':'AI')+'走 '+run[split].label+'，参考谱为 '+reference()[split].label+'。':run.length>reference().length?'走到参考谱末尾后自由续下。':'已走部分与参考谱一致。'
 if(!moves.length){
  detail.innerHTML='<h2>'+esc(end)+'</h2><p>'+esc(deviation)+'还没轮到你，试试换边或提前几手接管。</p>'
  return
 }
 if(mode==='book'||mode==='actual')return showPivot(split)
 const item=results[chosen],{card,i}=item,actual=run[i]
 const independent=results.filter(x=>x.good&&!tips.includes(x.i)).length
 const marks=results.filter(x=>x.mark).length
 const ref=!split||i<=split?reference()[i]:null
 const passed=results.filter(x=>retried.get(x.i)).length
 const remaining=results.filter(x=>!retried.get(x.i)&&x!==item)
 const next=remaining.find(x=>x.mark&&!retried.has(x.i))||remaining.find(x=>!retried.has(x.i))||remaining[0]
 const stat=x=>retried.has(x.i)?retried.get(x.i)?'重练通过':'可再试':x.mark?'建议重练':tips.includes(x.i)?'有提示':x.good?'命中候选':'可对照'
 const link=(id,text)=>'<button data-line="'+id+'" aria-pressed="'+(mode===id)+'">'+esc(text)+'</button>'
 const buttons='<div id="choices">'+results.map((r,j)=>'<button data-game="'+j+'" aria-pressed="'+(chosen===j)+'" class="'+(r.mark?'worth':'')+'">第 '+r.i+' 手<small>'+stat(r)+'</small></button>').join('')+'</div>'
 const title='<h2>'+esc(end)+'</h2><div class="result">'+[[moves.length,'我的着法'],[independent,'独立命中'],[marks,'建议重练']].map(([v,t])=>'<div><b>'+v+'</b>'+t+'</div>').join('')+'</div>'
 if(blind){
  q('track').replaceChildren()
  detail.innerHTML='<h2>第 '+i+' 手 · 你执'+model.side(side)+'</h2><p>已退到这手之前。自己再走一次，试着找到首选或接近的候选。</p><div class="buttons">'+
   (k==='go'?btn('pass','停着'):'')+btn('show','看建议')+btn('backResult','返回报告')+'</div>'
  on('show',()=>view(chosen,'0'));on('backResult',()=>view(chosen,'played'))
  return
 }
 const comparison=mode==='played'?'本轮实战':mode==='reference'?'参考棋谱':mode==='try'?'重练尝试':['首选','次选','备选'][+mode]
 const text=mode==='played'?card.real.why:mode==='reference'?'教学或原局所走的路线，只用来比较。':mode==='try'?model.note(attempt.frame,side):card.lines[+mode].why
 const best=model.play(run[i-1],card.lines[0].path[0])
 const verdict=attempt?(attempt.ok?'重练命中候选':'重练还可改进')+' · 你走了 '+attempt.frame.label+'。':''
 const follow=attempt&&next?btn('nextDrill','下一题 →',true):''
 const retryStat=retried.size?'<p class="practiceScore">重练通过 '+passed+' / '+results.length+' 手　'+(passed===results.length?'本组已全部通过 ✓':'仅本页记录，不改原成绩')+'</p>':''
 detail.innerHTML=title+retryStat+'<p class="stat">'+esc(deviation)+' 偏离不代表失误。'+tipLabel()+'</p>'+buttons+
 '<div class="buttons">'+btn('blind',attempt?'再试':'遮住答案重练',!follow)+follow+btn('collect',attempt?'收录':'收录到题库')+btn('pivot',attempt?'对照':split?'对照变招':'对照原谱')+'</div>'+
 '<p class="guide">'+esc(verdict)+'第 '+i+' 手走了 <b>'+esc(actual.label)+'</b>，首选 <b>'+esc(best.label)+'</b>。'+(item.mark?'建议从这里重练。':item.good?'你的走法在可接受候选中。':'可对照不同应手。')+'</p>'+
 '<div class="slot">'+link('played','本轮')+(ref?link('reference','原谱'):'')+card.lines.map((x,j)=>link(String(j),['首选','次选','备选'][j])).join('')+(attempt?link('try','尝试'):'')+'</div>'+
 '<div class="lineTools">'+btn('prev','‹ 上一步',false,!position)+'<span>'+position+' / '+(display.length-1)+'</span>'+btn('next','下一步 ›',false,position>=display.length-1)+'</div>'+
 '<p>'+comparison+' · '+esc(display.slice(1).map(x=>x.label).join(' → '))+'</p><p>'+esc(text)+'</p>'+
 '<small>'+esc(card.source)+' · 独立命中排除提示。'+(intl?'首选或分差不超过 0.30 兵的已列候选为命中，杀棋局面要求同分。':'首选或同分候选为命中。')+'本机浅层分析仅供练习。</small>'
 for(const b of q('choices').children)b.onclick=()=>view(+b.dataset.game,'played')
 for(const b of detail.querySelectorAll('[data-line]'))b.onclick=()=>view(chosen,b.dataset.line,1,attempt)
 on('nextDrill',()=>view(results.indexOf(next),'blind',0))
 on('blind',()=>view(chosen,'blind',0))
 on('pivot',()=>browse('actual',split||Math.min(reference().length-1,run.length-1)))
 on('collect',()=>{
  collectInto(q('archive'),[card])
  q('archive').scrollIntoView({block:'nearest'})
 })
 on('prev',()=>{if(position>0){position--;render()}})
 on('next',()=>{if(position<display.length-1){position++;render()}})
}
function render(){
 q('arena').dataset.phase=phase
 q('crumb').textContent=name(k)+'　/　'+(phase==='setup'?'变招设置':phase==='live'?'AI 变招 · 你执'+model.side(side):blind?'独立重练':'练后复核')
 q('tool').replaceChildren()
 q('quick')?.remove()
 drawTrack()
 if(phase==='setup')settings()
 else if(phase==='live')live()
 else review()
 if(phase==='review'&&results.length&&!busy&&!failure){
  const actions=q('detail').querySelector('.buttons')
  if(actions){
   const quick=document.createElement('div')
   quick.id='quick';quick.append(actions)
   if(q('choices'))quick.append(q('choices'))
   if(q('detail').querySelector('.slot'))quick.append(q('detail').querySelector('.slot'))
   if(q('detail').querySelector('.lineTools'))quick.append(q('detail').querySelector('.lineTools'))
   q('detail').before(quick)
   q('detail').after(q('tool'))
   if(q('choices')){
    const row=q('choices').children[chosen]
    q('choices').scrollLeft=row.offsetLeft-q('choices').firstChild.offsetLeft
   }
  }
 }else q('detail').before(q('tool'))
 const f=shown()
 showBoard(f,phase==='live'&&!busy&&myTurn()||blind)
 q('turn').textContent=busy|| (f.end?f.reason||'已结束':model.side(f.state.t)+'走'+(f.check?' · 被将军':''))+(blind?' · 重练':'')
 q('last').textContent=f.depth?'第 '+f.depth+' 手 · '+f.label:'初始局面'
 q('meter').textContent=phase==='setup'?name(k):phase==='live'?'我走 '+total()+' / '+count:blind?'先试一手':results.length+' 手已复核'
 q('feedback').textContent=notice
 q('privacy').textContent=autosave?'本次进度只保留在当前标签页。同一棋种开始新组后替换旧进度。':'标签页存储不可用，离开前请完成本轮。'
}
on('flip',()=>{flip=!flip;if(phase!=='setup')save();render()})
on('close',()=>q('sheet').close())
document.addEventListener('keydown',e=>{
 if(q('sheet').open||e.altKey||e.ctrlKey||e.metaKey||phase!=='review')return
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();q(e.key==='ArrowLeft'?'prev':'next')?.click()}
})
window.addEventListener('pagehide',()=>{token++;ai?.stop()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
try{init()}catch{
 q('field').hidden=true
 q('detail').innerHTML='<h2>请重新选择开局</h2><p>本标签页没有这条路线，或原棋谱无法还原。原实战和训练记录仍保留。</p><a href="lines.html?rev=zc35">打开开局研究室 →</a>'
}
