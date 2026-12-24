import {library,contrasts} from './lines-data.js?rev=zc13'
import {model,same} from './lines-model.js?rev=zc13'
import {notebook} from './lines-store.js?rev=zc13'
import {paint} from './grid.js?rev=zc12'

const groups=library(openings),db=notebook(groups),keys=Object.keys(groups)
const cache=new Map()
const q=id=>document.getElementById(id),name=k=>Tempo.catalog[k][0]
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const btn=(id,text,c='',disabled=false)=>'<button id="'+id+'" class="'+c+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
const tag=(s,c='')=>'<span class="'+c+'">'+s+'</span>'
const palette=['#176cc3','#b74814','#8043ac','#0e7066','#ac2e70','#594839']
const url=new URL(location.href)
let game,t,r,ply,mode,side,helped,flip=false,selected=null,note='',hint=false,timer,worker,deadline,preview,autoplay=false
const main=()=>r.nodes[ply]
const current=()=>preview?.frames[preview.at]||main()
const practice=()=>mode!=='read'
const done=()=>ply===r.length
const moving=()=>practice()&&!done()&&ply%2!==side
const sides=k=>k==='chess'?['白方','黑方']:k==='xiang'?['红方','黑方']:['黑方','白方']
const team=s=>t.g.names[s]
const sideNow=()=>current().s.t===1?0:1
const state=()=>({id:r.id,side,mode,ply,helped})
function make(k,section){
 if(!cache.has(section))cache.set(section,model(k,section,Chess))
 return cache.get(section)
}
function save(action){
 db.save(game,state(),action)
 q('memory').textContent=db.warning
}
function cancel(){
 clearTimeout(timer);clearTimeout(deadline)
 worker?.terminate();worker=null
 selected=null;note='';hint=false;preview=null
}
function open(k,session){
 cancel();autoplay=false;q('sheet').close()
 const v=session||db.last(k)||{id:groups[k][0].rows[0].id,mode:'read',side:0,ply:0}
 game=k;t=make(k,db.ids.get(v.id).section)
 r=t.find(v.id);mode=v.mode;side=v.side;helped=!!v.helped;ply=v.ply
 flip=practice()&&!t.g.stones&&side===1
 url.searchParams.set('game',k)
 history.replaceState(null,'',url)
 q('board').removeAttribute('data-pos')
 save();render();window.scrollTo(0,0)
}
function read(id=r.id,pos=0){
 const k=db.ids.get(id).k
 open(k,{id,mode:'read',side:0,ply:pos})
}
function train(kind,color,id=r.id){
 open(db.ids.get(id).k,{id,mode:kind,side:color,ply:0})
}
function newRound(kind,color){
 train(kind,color,kind==='mix'?db.draw(t.root.rows,color):r.id)
}
function advance(next){
 const id=next.rows.includes(r.id)?r.id:practice()?db.draw(next.rows,side):next.rows[0]
 cancel()
 r=t.find(id);ply=next.ply
 if(done())autoplay=false
 save(done()&&practice()&&!helped?'passed':null)
 render()
}
function jump(n){
 cancel();autoplay=false;ply=n;save();render()
}
function attempt(m){
 selected=null;note=''
 if(preview){
  const f=t.play(current(),m)
  if(f){preview.frames.splice(preview.at+1,Infinity,f);preview.at++;render()}
  return
 }
 const a=main().edges.find(v=>same(m,v.move))
 if(a&&(mode!=='fixed'||a===r.nodes[ply+1]))return advance(a)
 const result=t.play(main(),m)
 if(!result)return
 autoplay=false;clearTimeout(timer)
 if(practice()){helped=true;save('miss')}
 preview={frames:[main(),result],at:1,alternate:a?.rows[0],source:'',busy:false}
 render()
 if(!result.end)calculate()
}
function calculate(){
 const session=preview,f=current()
 if(!session||session.busy||f.end)return
 const offset=session.at
 session.busy=true;session.source='正在计算应对…'
 comment();actions()
 function finish(data={}){
  if(preview!==session)return
  worker?.terminate();worker=null;clearTimeout(deadline)
  session.busy=false
  const trial=[]
  for(const m of (data.pv||[]).slice(0,16-offset)){
   const next=t.play(trial.at(-1)||f,m)
   if(!next)break
   trial.push(next)
  }
  if(!trial.length){
   session.source='暂时没有试算结果，可在棋盘上手动推演。'
   return render()
  }
  session.source=data.source+' · 仅供参考'
  session.frames.splice(offset+1,Infinity,...trial)
  session.at=offset+1
  render()
 }
 try{
  worker=new Worker('./lines-reply.js?rev=zc13')
  worker.onmessage=e=>finish(e.data)
  worker.onerror=e=>{e.preventDefault();finish()}
  deadline=setTimeout(()=>finish(),5000)
  worker.postMessage({k:game,s:f.s,fen:f.fen})
 }catch{finish()}
}
function pick(a,d){
 if(q('sheet').open||moving()||preview?.busy||autoplay||current().end)return
 if(done()&&!preview)return
 const f=current(),s=f.s
 if(preview&&preview.at>=16){note='已推演 16 手，可以退回前面试其他走法。';return comment()}
 const moves=t.allowed(f).filter(m=>m[1]===d&&(t.g.stones||m[0]===a))
 if(moves.length===1)return attempt(moves[0])
 if(moves.length>1){
  dialog('选择升变棋子',moves.map(m=>btn('promote'+m[2],({q:'后',n:'马',r:'车',b:'象'})[m[2]])).join(' '))
  moves.forEach(m=>on('promote'+m[2],()=>{q('sheet').close();attempt(m)}))
  return
 }
 if(t.g.stones)note=s.b[d]?'这里已有棋子，请选择空点。':'这一步不符合落子规则。'
 else if(s.b[d]*s.t>0){
  selected=selected===d?null:d;note=selected!==null&&!t.allowed(f).some(m=>m[0]===d)?'这枚棋子没有合法落点。':''
 }else if(a===null)note='先选择己方棋子。'
 else note=t.g.explain?.(s,a,d)||'不能这样走，请检查移动规则与将军状态。'
 board();comment()
}
function arrows(el,targets){
 const pos=i=>{const st=el.querySelector('[data-i="'+i+'"]').style;return [parseFloat(st.left),parseFloat(st.top)]}
 let body=''
 targets.forEach(({move:[a,d]},j)=>{
  const [x,y]=pos(d),color=palette[j]
  if(a>=0){
   const [u,v]=pos(a),len=Math.hypot(x-u,y-v),dx=(x-u)/len,dy=(y-v)/len
   const tx=x-dx*2.7,ty=y-dy*2.7
   body+='<path stroke="'+color+'" d="M'+(u+dx*2.5)+' '+(v+dy*2.5)+' L'+tx+' '+ty+' m'+(-1.6*dx-1.6*dy)+' '+(-1.6*dy+1.6*dx)+' L'+tx+' '+ty+' l'+(-1.6*dx+1.6*dy)+' '+(-1.6*dy-1.6*dx)+'"/>'
  }
  const size=Math.min(3,45/t.n)
  body+='<circle cx="'+x+'" cy="'+y+'" r="'+size+'" stroke="white" stroke-width=".3" fill="'+color+'"/><text x="'+x+'" y="'+(y+size*.5)+'" font-size="'+(1.48*size)+'" fill="white" stroke="none" text-anchor="middle" font-weight="bold">'+(j+1)+'</text>'
 })
 el.insertAdjacentHTML('beforeend','<svg class="lessonArrow" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+body+'</svg>')
}
function offered(){
 if(preview||moving()||done())return []
 return !practice()?main().edges:hint?[r.nodes[ply+1]]:[]
}
function board(){
 const f=current(),el=q('board'),g=t.g
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 paint(el,game,g,f.s,{
  flip,selected,last:f.move,targets:selected===null?[]:t.allowed(f).filter(m=>m[0]===selected).map(m=>m[1])
 },d=>pick(selected,d),(a,d)=>{if(f.s.b[a]*f.s.t>0)pick(a,d)})
 const visible=offered()
 if(visible.length)arrows(el,visible)
 const locked=moving()||autoplay||preview?.busy||f.end||done()&&!preview
 el.classList.toggle('locked',!!locked)
 if(locked)el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 q('turn').textContent=(f.end||team(sideNow())+'走')+'　·　'+(preview?'试走':practice()?'你执'+team(side):name(game))
 q('legend').textContent=visible.length?'数字对应候选走法':f.end?'变化结束':done()&&!preview?'本线结束':g.stones?'点击交叉点落子':'点选或拖动棋子'
 q('index').textContent=preview?'试走 '+preview.at+' 手':'已走 '+ply+' 手'+(practice()&&!done()?'':' / '+r.length)
}
function header(){
 q('personal').href='branches.html?rev=zc26&game='+game
 q('subjects').innerHTML=keys.map(k=>'<button data-subject="'+k+'" aria-pressed="'+(k===game)+'">'+name(k)+'</button>').join('')
 for(const b of q('subjects').children)b.onclick=()=>{if(game!==b.dataset.subject)open(b.dataset.subject)}
 q('number').textContent=t.group.name
 q('title').textContent=mode==='mix'&&!done()?'随机应变':r.title
 const items=[['read','看分支'],['fixed','指定线'],['mix','随机应变'],['spar','AI 变招']]
 q('phases').innerHTML=items.map(([id,text])=>'<button id="'+id+'" aria-pressed="'+(mode===id)+'">'+text+'</button>').join('')
 on('spar',async()=>{
  autoplay=false;clearTimeout(timer)
  const seed={k:game,n:t.n,line:r.nodes.slice(1).map(f=>f.move),at:ply,title:r.title,source:'lines',side:practice()?side:1-ply%2}
  try{const {launch}=await import('./spar-entry.js?rev=zc35');launch(seed)}
  catch{q('memory').textContent='请允许标签页存储，或更新离线包后再试。';schedule()}
 })
 on('read',()=>{if(practice())read(r.id,ply)})
 on('fixed',()=>choose('fixed'));on('mix',()=>choose('mix'))
 q('goal').textContent=preview?'从这里试走双方，返回后原进度不变。':!practice()?t.group.focus:done()?helped?'完成跟练，再独立走一次。':'整条线路已独立完成。':mode==='mix'?'任选本组收录的走法。对手会从相容的线路中应变。':'独立走完这条线路。对方会按谱应手。'
 const count=db.review().length
 q('mistakes').textContent='待重练'+(count?' '+count:'')
}
function timeline(){
 const el=q('timeline')
 el.hidden=practice()&&!done()
 if(el.hidden){el.replaceChildren();return}
 el.innerHTML=r.nodes.map((v,a)=>'<button data-ply="'+a+'" aria-current="'+(ply===a)+'" class="'+(v.edges.length>1?'fork':'')+'">'+(a?a+' '+v.label:'初始')+'</button>').join('')
 for(const b of el.children)b.onclick=()=>practice()?read(r.id,+b.dataset.ply):jump(+b.dataset.ply)
 const center=el.children[ply]
 el.scrollLeft=center.offsetLeft+center.offsetWidth/2-el.clientWidth/2
}
function choices(){
 const edges=offered(),el=q('choices')
 el.hidden=!edges.length
 el.innerHTML=edges.map((v,n)=>{
  const path=v.rows.includes(r.id)?r:t.find(v.rows[0])
  const title=v.rows.length===1?path.title:v.rows.length+' 条线路'
  return '<button data-edge="'+n+'" style="--edge:'+palette[n]+'" aria-pressed="'+(path===r)+'"><i>'+(n+1)+'</i><b>'+v.label+'</b><small>'+title+'</small></button>'
 }).join('')
 for(const b of el.children)b.onclick=()=>{autoplay=false;advance(edges[+b.dataset.edge])}
}
function comment(){
 let title='',body='',detail='',c=''
 const f=current()
 if(preview){
  title=preview.alternate?'另一条收录线路':'谱外试走'
  c='amber'
  body=preview.alternate?'这步可以转入「'+t.find(preview.alternate).title+'」，与指定练习不同。':'这步合法，当前开局组没有收录。可以计算应对或直接试走。'
  if(preview.at)body+=' 第 '+preview.at+' 手 · '+f.description
  detail=preview.source
 }else if(done()){
  title=practice()?helped?'已走完 · 待独立重练':'独立通过 ✓':'读谱完成'
  body=r.title+'。'+(main().description||'')
  detail=practice()?team(side)+'的要点 · '+r.plans[side]:'下方可比较两方计划，或进入指定线训练。'
 }else if(practice()){
  title=moving()?'对方正在应手…':hint?'按标记走一步':'轮到你了'
  body=hint?r.plans[side]:ply?team(1-ply%2)+' · '+main().description:'从初始局面出发，先走第一手。'
  detail=helped?'本轮已使用提示或偏离指定走法，独立重练可移出待办。':'无提示走完一条线，就能点亮对应执色。'
 }else{
  const next=r.nodes[ply+1]
  title=main().edges.length>1?'这里有 '+main().edges.length+' 种选择':'下一手 · '+next.label
  body=ply?team(1-ply%2)+' · '+main().description:'点数字候选，或直接在棋盘上走。选择其他走法可以进入试算。'
  detail=contrasts[t.routes[0].id+' '+r.nodes.slice(1,ply+1).map(x=>x.token).join(' ')]||('本线'+team(ply%2)+'的计划 · '+r.plans[ply%2])
 }
 q('comment').className=c
 q('comment').innerHTML='<strong>'+title+'</strong><p>'+(note||body)+'</p>'+tag(detail)
}
function actions(){
 const a=q('actions')
 if(preview){
  const busy=preview.busy
  a.innerHTML=btn('leave','返回原位','primary')+btn('prev','退一步','',busy||preview.at<=1)+btn('next','进一步','',busy||preview.at===preview.frames.length-1)+
    (preview.at<16&&!current().end?btn('calc',busy?'试算中':'算应对','',busy):'')+(preview.alternate?btn('switch','转入该线'):'')
  on('leave',()=>{cancel();render()})
  on('prev',()=>{preview.at--;selected=null;note='';render()})
  on('next',()=>{preview.at++;selected=null;note='';render()})
  on('calc',()=>{note='';calculate();actions()})
  on('switch',()=>read(preview.alternate,ply+1))
 }else if(done()){
  a.innerHTML=btn('repeat',practice()?helped?'独立重练':'再练本线':'练这条线','primary')+btn('other',practice()?'换边练':'再读一遍')+btn('overview','看分支图')
  on('repeat',()=>practice()?train('fixed',side):choose('fixed'))
  on('other',()=>practice()?train('fixed',1-side):read())
 }else if(practice()){
  a.innerHTML=btn('hint',hint?'已提示':'给提示','',moving()||hint)+btn('restart','重新开始')+btn('other','换边练')
  on('hint',()=>{hint=helped=true;save('hint');render()})
  on('restart',()=>newRound(mode,side));on('other',()=>train(mode,1-side))
 }else{
  const split=r.forks.find(p=>p>ply)??r.forks[0]
  a.innerHTML=btn('prev','‹ 上一步','',!ply)+btn('next','下一步 ›','primary')+btn('fork',split>ply?'到岔口':'回岔口','',ply===split)+btn('auto',autoplay?'暂停':'连播')
  on('prev',()=>jump(ply-1));on('next',()=>{autoplay=false;advance(r.nodes[ply+1])})
  on('fork',()=>jump(split))
  on('auto',()=>{autoplay=!autoplay;selected=null;render()})
 }
 on('overview',tree)
}
function road(){
 let body=''
 if(!practice()||done()){
  body='<div class="spread"><b>双方计划</b>'+btn('tree','分支图 ↗')+'</div>'+r.plans.map((text,s)=>'<p><b>'+team(s)+'</b>'+text+'</p>').join('')
 }else body='<b>练习进度</b><p>'+t.routes.filter(x=>db.passed(x.id,side)).length+' / '+t.routes.length+' 条已独立通过 · '+team(side)+'</p>'
 q('road').innerHTML=body+'<div class="links"><a href="path.html?rev=zc13&game='+game+'">四棋学堂 ↗</a><a href="daily.html?game='+game+'">每日题 ↗</a><a href="./?play='+game+'#resume=active">回到实战 ↗</a></div>'
 on('tree',tree)
}
function schedule(){
 clearTimeout(timer)
 if(q('sheet').open||preview||done())return
 if(moving()||autoplay)timer=setTimeout(()=>advance(r.nodes[ply+1]),autoplay?1350:560)
}
function render(){
 header();board();timeline();choices();actions();comment();road();schedule()
}
function dialog(title,html){
 clearTimeout(timer)
 q('sheetTitle').textContent=title;q('details').innerHTML=html
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
function choose(kind){
 dialog(kind==='mix'?'随机应变':'指定线对练','<p>'+(kind==='mix'?t.group.name+' · '+t.routes.length+' 条线路。对手从与你的走法相符的线路中随机应手，优先待重练和没练过的线路。':r.title+' · 双方按这一条路线练习。偏离后可以查看另一条线或试算后果。')+'</p><div class="row">'+btn('first','执'+team(0),'primary')+btn('second','执'+team(1))+'</div><p>会从初始局面开始，进度只保存在当前浏览器，不改变实战。</p>')
 on('first',()=>newRound(kind,0));on('second',()=>newRound(kind,1))
}
function tree(){
 const forkNodes=[]
 function walk(v){
  if(v.edges.length>1)forkNodes.push(v)
  v.edges.forEach(walk)
 }
 walk(t.root)
 dialog(t.group.name+' · 分支图','<p>每一行是一种可能的接法。点击走法进入下一局面，点手数回到选择之前。</p>'+forkNodes.map((f,n)=>'<section class="junction">'+btn('split'+n,(f.ply?'第 '+f.ply+' 手 '+f.label:'初始局面')+'之后 · '+team(f.ply%2)+'走')+f.edges.map((v,a)=>'<button id="edge'+n+'x'+a+'"><b>'+v.label+'</b><span>'+v.rows.map(id=>t.find(id).title).join('、')+'</span></button>').join('')+'</section>').join(''))
 forkNodes.forEach((f,n)=>{
  on('split'+n,()=>read(f.rows.includes(r.id)?r.id:f.rows[0],f.ply))
  f.edges.forEach((v,a)=>on('edge'+n+'x'+a,()=>read(v.rows[0],v.ply)))
 })
}
function libraryMenu(){
 const solved=groups[game].flatMap(x=>x.rows).flatMap(x=>[0,1].map(s=>db.passed(x.id,s)))
 dialog(name(game)+' · 开局库','<p>已独立完成 '+solved.filter(Boolean).length+' / '+solved.length+' 个执色。点名称从头读谱，点执色直接对练。</p>'+
  groups[game].map(section=>'<section class="shelf"><b>'+section.name+'</b>'+section.rows.map(x=>'<div>'+btn('line'+x.id,x.title,x.id===r.id?'active':'')+[0,1].map(s=>btn('side'+x.id+s,(db.passed(x.id,s)?'✓ ':db.row(x.id,s).pending?'↻ ':'')+team(s),db.passed(x.id,s)?'passed':db.row(x.id,s).pending?'pending':'')).join('')+'</div>').join('')+'</section>').join(''))
 for(const section of groups[game])for(const x of section.rows){
  on('line'+x.id,()=>read(x.id))
  for(const s of [0,1])on('side'+x.id+s,()=>train('fixed',s,x.id))
 }
}
function mistakes(){
 const list=db.review()
 dialog('待重练 · '+list.length+' 项',list.length?'<p>点击「看岔口」跳到上次卡住的局面。用原执色无提示走完全线，即可移出。</p>'+list.map(({k,id,side,focus,miss,hint},a)=>{
  const row=db.ids.get(id).section.rows.find(x=>x.id===id)
  return '<section class="retry"><b>'+row.title+'</b><small>'+name(k)+' · '+sides(k)[side]+'　偏离 '+(miss||0)+' 次　提示 '+(hint||0)+' 次</small>'+btn('focus'+a,'看岔口')+btn('retry'+a,'重练','primary')+'</section>'
 }).join(''):'<p>目前没有待重练的开局。对练中使用提示或偏离练习线路时，会按路线和执色分别记录。</p>')
 list.forEach(({id,side,focus},a)=>{
  on('focus'+a,()=>read(id,Math.min(focus||0,db.ids.get(id).length-1)))
  on('retry'+a,()=>train('fixed',side,id))
 })
}
on('close',()=>q('sheet').close());q('sheet').onclose=schedule
on('paths',libraryMenu);on('units',libraryMenu);on('mistakes',mistakes)
on('flip',()=>{flip=!flip;board()})
document.addEventListener('keydown',e=>{
 if(q('sheet').open||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='Escape'&&preview)return q('leave').click()
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();q(e.key==='ArrowLeft'?'prev':'next')?.click()}
})
window.addEventListener('storage',e=>{
 if(e.key&&e.key!=='tempo.lines.v1')return
 db.refresh();header();road()
 if(q('sheet').open){
  if(q('sheetTitle').textContent.startsWith('待重练'))mistakes()
  else if(q('sheetTitle').textContent.endsWith('开局库'))libraryMenu()
 }
})
const wanted=url.searchParams.get('game')
const line=url.searchParams.get('line'),position=Number(url.searchParams.get('ply'))
url.searchParams.delete('line');url.searchParams.delete('ply')
const retry=url.searchParams.get('retry'),color=url.searchParams.get('side')
url.searchParams.delete('retry');url.searchParams.delete('side')
if(db.ids.get(retry)?.k===wanted&&['0','1'].includes(color))train('fixed',+color,retry)
else if(db.ids.get(line)?.k===wanted&&Number.isInteger(position)&&position>=0&&position<=db.ids.get(line).length)read(line,position)
else open(keys.includes(wanted)?wanted:db.game)
