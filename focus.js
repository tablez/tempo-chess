import {games,readCards,collect,due,guides} from './lab-store.js?rev=zc11'
import {trainingReport,indexGames} from './review-cache.js?rev=zc34'
import {groupReports,materialize,plan} from './focus-model.js?rev=zc34'
import {esc,isId,name} from './hall-data.js?rev=zc18'

const q=id=>document.getElementById(id),url=new URL(location.href)
const k=[url.searchParams.get('game'),Tempo.get('choices',{})?.main].find(x=>games.includes(x))||'chess'
const chess=k==='chess',sides=chess?['白方','黑方']:k==='xiang'?['红方','黑方']:['黑方','白方']
const scopes={mine:'人机 · 只看我的手',both:'同屏 · 双方',0:'同屏 · '+sides[0],1:'同屏 · '+sides[1]}
let scope=url.searchParams.get('scope')
if(!Object.hasOwn(scopes,scope))scope='mine'
const lab='lab.html?rev=zc34&game='+k,base='./?play='+k
const play=(r,i)=>base+'#review='+(r.active?'active':r.id)+(i?'@'+i:'')
const sessionKey=()=> 'tempo.focus.round.'+k+'.'+scope
const sessionLink=id=>lab+'&focus='+scope+'&id='+id
const date=x=>Number.isFinite(+new Date(x))?new Date(x).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}):''
const storageKey=chess?'games':k+'.book'
function records(){
 const raw=JSON.parse(localStorage.getItem('tempo.'+storageKey)||'[]')
 if(!Array.isArray(raw))throw Error('存档异常')
 const current=Tempo.get(chess?'current':k+'.active')
 const list=[],seen=new Set()
 for(const game of [current,...raw]){
  if(!isId(game?.id)||seen.has(game.id)||!Array.isArray(game.moves)||!game.moves.length||game.moves.length>(chess?600:1200))continue
  if(!['play','free'].includes(game.mode))continue
  if(chess?!['w','b'].includes(game.color):game.game!==k||![1,-1].includes(game.side))continue
  seen.add(game.id)
  list.push({...game,title:typeof game.title==='string'?game.title.slice(0,64):'',active:game===current})
 }
 return list
}
q('subjects').innerHTML=games.map(g=>'<button data-k="'+g+'" aria-pressed="'+(k===g)+'">'+name(g)+'</button>').join('')
q('subjects').onclick=e=>{const g=e.target.dataset.k;if(g&&g!==k)location.assign('focus.html?rev=zc34&game='+g+'&scope='+scope)}
q('who').innerHTML=['mine','both','0','1'].map(s=>'<option value="'+s+'">'+scopes[s]+'</option>').join('')
q('who').value=scope
q('who').onchange=()=>{
 scope=q('who').value
 url.searchParams.set('scope',scope);history.replaceState(null,'',url)
 load()
}
q('deck').href=lab
q('profile').href='profile.html?rev=zc34&game='+k
q('book').href=base+'#library=none'
q('refresh').onclick=()=>load()
let serial=0,stats,theme='',rows=[],chosen=new Set(),limit=10,loaded
const waiting=x=>!x.stored||due(x.stored)
function resume(cards){
 q('resume').replaceChildren()
 try{
  const s=JSON.parse(sessionStorage.getItem(sessionKey()))
  if(!isId(s?.id)||!Array.isArray(s.queue)||!cards.some(c=>c.id===s.id))return
  const count=s.queue.filter(id=>cards.some(c=>c.id===id)).length+1
  q('resume').innerHTML='<a href="'+sessionLink(s.id)+'">继续上次盲练 · 含当前题还剩 '+count+' 题 →</a><small>开始新组会替换本标签页的这组进度</small>'
 }catch{}
}
function empty(title,text,link,label){
 q('overview').innerHTML='<div class="empty"><h2>'+title+'</h2><p>'+text+'</p><a href="'+link+'">'+label+' →</a></div>'
}
function summarize(reports){
 const {list,themes,checked,raw,skipped}=stats
 const lead=themes[0],distinct=new Set(reports.map(r=>JSON.stringify([r.n,r.moves]))).size
 const recovered=list.filter(x=>x.stored?.streak).length
 const headline=lead?lead.name+' · '+lead.count+' 个局面':'暂无符合标准的转折'
 const label=distinct<2?'样本有限，先练这一份棋谱':lead?.games>1?'在 '+lead.games+' 盘中出现':'本次可练主题'
 q('overview').innerHTML='<div class="hero"><div><small>'+name(k)+'　/　'+label+'</small><h2>'+headline+'</h2><p>'+checked+' 手可比较，'+raw+' 处转折，合并 '+(raw-list.length)+' 处重复'+(skipped?'，未计 '+skipped+' 手':'')+'。</p></div><div class="stats">'+
 [[reports.length,'报告'],[list.length,'独立局面'],[recovered,'独立通过']].map(([v,t])=>'<span><b>'+v+'</b>'+t+'</span>').join('')+'</div></div>'
 if(!list.length){
  q('notice').textContent=checked?'可以打开原报告手动收录想练的步骤，或再分析一盘。':'该执方暂无有效评分，请继续分析或在引擎就绪后复核。'
  q('reports').open=true
  return
 }
 document.querySelector('.columns').hidden=false
 q('pending').checked=list.some(waiting)
 selectTheme('')
}
function selectTheme(t){
 theme=t
 const {list,themes}=stats
 const tabs=[{name:'',count:list.length,todo:list.filter(waiting).length},...themes]
 q('topics').innerHTML=tabs.map(({name,count,todo,games})=>'<button data-topic="'+name+'" aria-pressed="'+(theme===name)+'"><b>'+(name||'全部主题')+' · '+count+'</b><small>'+(games?games+' 盘 · ':'')+'待练 '+todo+' 题</small><i><em style="width:'+Math.round(100*count/list.length)+'%"></em></i></button>').join('')
 q('guide').textContent=guides[t]||'优先练上次没有独立通过的题，再穿插不同棋局的新题。已通过的题会按复习日期重新排入。'
 recommend()
}
q('topics').onclick=e=>{const el=e.target.closest('button');if(el)selectTheme(el.dataset.topic)}
function recommend(){
 rows=plan(stats.list.filter(x=>(!theme||x.theme===theme)&&(!q('pending').checked||waiting(x))))
 chosen=new Set(rows.slice(0,5));limit=10
 draw()
}
function counter(){
 q('count').textContent='已选 '+chosen.size+' / 8'
 q('start').disabled=!chosen.size
 q('start').textContent=chosen.size?'盲练 '+chosen.size+' 题 →':'开始盲练'
 q('choose').disabled=!rows.length
}
function draw(){
 q('heading').textContent=(theme||'全部主题')+' · '+rows.length+' 题'
 q('error').textContent=''
 q('items').innerHTML=rows.slice(0,limit).map((x,i)=>{
  const {report:r,stored:c}=x
  const stage=!c?.rounds?'未练':!c.streak?'待攻克':due(c)?'到期复习':'已通过'
  const title=r.title||name(k)
  return '<div class="rowItem"><label><input type="checkbox" data-row="'+i+'" '+(chosen.has(x)?'checked':'')+'><span><b>'+x.theme+'　·　第 '+x.i+' 手</b><small>'+sides[x.side]+' · '+stage+' · '+esc(title)+' '+date(r.date)+(x.sources.size>1?' · '+x.sources.size+' 盘出现':'')+'</small></span></label><a href="'+play(r,x.i)+'">原局 ↗</a></div>'
 }).join('')||'<p>这个主题没有待练题，取消「只看待练」可以再次挑战已通过的题。</p>'
 q('more').hidden=limit>=rows.length
 counter()
}
q('items').onchange=e=>{
 const box=e.target,x=rows[+box.dataset.row]
 q('error').textContent=''
 if(box.checked&&chosen.size>=8){box.checked=false;q('error').textContent='每组最多 8 题，请先取消一题。';return}
 if(box.checked)chosen.add(x);else chosen.delete(x)
 counter()
}
q('more').onclick=()=>{limit+=20;draw()}
q('choose').onclick=recommend
q('pending').onchange=recommend
q('start').onclick=()=>{
 if(!chosen.size||chosen.size>8)return
 try{
  const active=records()
  if(loaded!==snapshot(active))throw Error('其他页面已改变战绩，请重新读取。')
  const selected=rows.filter(x=>chosen.has(x))
  const drafts=selected.map(materialize)
  const {created,existing}=collect(drafts)
  const all=[...created,...existing]
  const ids=drafts.map(d=>all.find(c=>c.n===d.n&&JSON.stringify(c.moves)===JSON.stringify(d.moves)).id)
  try{sessionStorage.setItem(sessionKey(),JSON.stringify({id:ids[0],queue:ids.slice(1),round:{}}))}
  catch{throw Error('题目已收录，无法保存本组进度。请从我的题库单独开始。')}
  location.assign(sessionLink(ids[0]))
 }catch(e){q('error').textContent=e.message||'无法组题，请重试。'}
}
function snapshot(list){
 return JSON.stringify(list.map(x=>[x.id,x.mode,x.color||x.side,x.n,x.moves,x.provisional,x.dead]))
}
async function load(){
 const id=++serial
 q('loading').hidden=false;q('loading').textContent='正在核对本机报告…'
 q('overview').hidden=q('reports').hidden=document.querySelector('.columns').hidden=true
 q('reports').open=false
 q('notice').textContent='';q('resume').replaceChildren()
 try{
  const cards=readCards().cards.filter(c=>c.k===k)
  resume(cards)
  const all=records();loaded=snapshot(all)
  const subset=all.filter(x=>x.mode===(scope==='mine'?'play':'free'))
  if(!subset.length){
   const other=scope==='mine'?'both':'mine'
   empty('没有这个模式的对局','先下一盘'+name(k)+'，从战绩进入复盘'+(chess?'并等待引擎分析。':'，点「整盘分析」。'),all.length?'focus.html?game='+k+'&scope='+other:base,all.length?'切换到'+scopes[other]:'开始一局')
   return
  }
  const headers=await indexGames(k,subset)
  if(id!==serial)return
  const pairs=subset.map((game,i)=>({game,h:headers[i]})).sort((a,b)=>(b.h?.when||0)-(a.h?.when||0))
  const recent=pairs.filter(x=>x.h).slice(0,12),reports=[],failed=[]
  for(const {game,h} of recent){
   q('loading').textContent='正在核对棋谱和候选走法　'+(reports.length+failed.length+1)+' / '+recent.length
   try{
    const data=await trainingReport(k,game)
    if(!data?.items)throw Error()
    const earlier=reports.find(r=>r.n===(chess?8:game.n)&&JSON.stringify(r.moves)===JSON.stringify(data.moves))
    reports.push({...data,k,sequence:earlier?.sequence||game.id,id:game.id,n:chess?8:game.n,active:game.active,side:chess?Number(game.color==='b'):Number(game.side===-1),title:game.title,date:game.date})
   }catch{failed.push(game.id)}
   if(id!==serial)return
  }
  q('reports').hidden=false
  q('reports').querySelector('summary').textContent='报告来源与补算　'+reports.length+' 份已读取 / '+subset.length+' 盘'
  const source=(list)=>list.map(({game:g,h})=>{
   const detail=failed.includes(g.id)?'核对失败':!h?'尚未分析':!reports.some(x=>x.id===g.id)?'本次未选':h.count+' / '+(g.moves.length+Number(chess))+(chess?' 局面':' 手')
   return '<div class="source"><span>'+esc(g.title||name(k))+' · '+date(g.date)+' · '+detail+'</span><a href="'+play(g)+'">打开复盘 ↗</a></div>'
  }).join('')
  q('sources').innerHTML=source(pairs.slice(0,20))+(pairs.length>20?'<a href="'+q('book').href+'">查看全部战绩 →</a>':'')
  if(!reports.length){
   q('reports').open=true
   empty(failed.length?'报告未能通过核对':'还没有本机分析',chess?'打开复盘，等到显示「已保存到本机」后再回来。':'打开复盘，点「整盘分析」，等到显示「已保存到本机」后再回来。',play(pairs[0].game),'打开一盘复盘')
   return
  }
  stats=groupReports(reports,cards,scope)
  summarize(reports)
  if(failed.length)q('notice').textContent+=' 已跳过 '+failed.length+' 份无法读取的报告，请在原局复核。'
 }catch{
  if(id===serial)empty('本机报告暂不可用','请检查站点存储权限，或更新离线包后重新读取。原棋谱不会被覆盖。',lab,'打开已有题库')
 }finally{if(id===serial){q('loading').hidden=true;q('overview').hidden=false}}
}
window.addEventListener('pageshow',e=>{if(e.persisted)load()})
load()
