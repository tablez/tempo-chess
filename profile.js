import {planPanel} from './review-set.js?rev=zc31'
import {summary} from './profile-learning.js?rev=zc31'
import {games,ordinary,assessments,sign,color} from './records.js?rev=zc18'
import {esc,name,fmt} from './hall-data.js?rev=zc18'
import {picture} from './hall-art.js?rev=zc11'
import {journal} from './path-store.js?rev=zc12'
import {syllabus} from './path-data.js?rev=zc12'
import {notebook} from './lines-store.js?rev=zc13'
import {library} from './lines-data.js?rev=zc13'
import {due,readCards} from './lab-store.js?rev=zc11'

const q=id=>document.getElementById(id),url=new URL(location.href)
const sections={all:'全部',skill:'棋力评测',match:'普通对局',pending:'待复盘'}
const filters=['全部','学堂','开局','实战','限手','连招']
const liveKey=url.searchParams.get('game'),favorite=Tempo.get('choices',{})?.main
let k=[liveKey,favorite].find(x=>games.includes(x))||'chess',tab='all',filter=0,limit=10,more=4
let records,queue
const skill=g=>'skill.html?rev=zc22&game='+g
const path=g=>'path.html?rev=zc30&game='+g
const study=g=>'lines.html?rev=zc26&game='+g
const lab=g=>'lab.html?rev=zc11&game='+g
const link=(href,title,cl='')=>'<a class="'+cl+'" href="'+href+'">'+title+'</a>'
const recordLink=r=>skill(r.k)+(r.active?'&resume=1':'&record='+r.id)
const pct=(a,b)=>Math.round(100*a/b)
const theme=Tempo.get('hallTheme','white')
const colors={linen:['#f7f2e7','#fffaf0','#423527','#845029'],pine:['#122824','#1c3732','#e3f1eb','#a2e1bf'],night:['#141e31','#202e44','#e8efff','#a7cbff'],custom:Tempo.get('roomStyle',{})?.palette}
const palette=colors[theme]
if(Array.isArray(palette)&&palette.length===4&&palette.every(x=>/^#[0-9a-f]{6}$/i.test(x))){
 const d=document.documentElement.style
 const light=c=>c.slice(1).match(/../g).reduce((a,x,i)=>a+parseInt(x,16)*[.3,.59,.11][i],0)>148
 palette.forEach((v,i)=>d.setProperty('--'+['bg','panel','text','accent'][i],v))
 d.colorScheme=light(palette[0])?'light':'dark'
 d.setProperty('--ink',light(palette[3])?'#132e29':'white')
}
function message(text){
 q('alert').hidden=!text;q('alert').textContent=text
}
function chart(rows){
 if(!rows.length)return '<div class="emptyChart"><i>'+picture(k)+'</i><div><b>先和 AI 下一盘</b><p>第一局结束后显示棋力变化。<br>前五局用来确定你的起点。</p></div></div>'
 const recent=rows.slice(-12),base=recent[0].score-recent[0].change
 const values=[base,...recent.map(r=>r.score)]
 const points=values.map((v,i)=>[6+88*i/recent.length,92-.84*v])
 return '<div class="chart" style="--tap:'+88/recent.length+'%"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#94e6c9" stop-opacity=".4"/><stop offset="1" stop-color="#94e6c9" stop-opacity="0"/></linearGradient></defs>'+
 '<path d="M6 8H94M6 50H94M6 92H94" stroke="#c5ffef55" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><path d="M6 98L'+points.join(' L')+'V98Z" fill="url(#wash)"/>'+
 '<polyline points="'+points.join(' ')+'" fill="none" stroke="#94e6c9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>'+
 points.map(([x,y],i)=>{
  const style=' style="left:'+x+'%;top:'+y+'%"'
  if(!i)return '<i'+style+'></i>'
  const r=recent[i-1],info='第 '+(rows.length-recent.length+i)+' 局 · '+r.result
  return '<a href="'+recordLink(r)+'" class="point" aria-label="'+info+'" title="'+info+'"'+style+'></a>'
 }).join('')+'<small>近 '+recent.length+' 局 · 点击圆点看分析</small></div>'
}
function hero(list){
 const rows=list.filter(r=>r.done),latest=rows.at(-1),active=list.find(r=>r.active)
 const wins=rows.filter(r=>r.value===1).length,draws=rows.filter(r=>r.value===.5).length
 return '<section class="meter"><div class="score"><b>'+name(k)+' · 棋力指数</b>'+
 '<div><strong>'+(latest?.score??'—')+'</strong>'+(latest?'<span>上局 '+sign(latest.change)+'</span>':'<span>尚未评测</span>')+'</div>'+
 '<p>'+rows.length+' 局　'+wins+' 胜　'+draws+' 和　'+(rows.length-wins-draws)+' 负</p>'+
 link(active?recordLink(active):skill(k),active?'继续评测 →':latest?'再测一局 →':'开始评测 →','go')+'</div>'+chart(rows)+'</section>'
}
function goal(title,n,total,unit,href,detail){
 return '<a class="goal" href="'+href+'"><div class="spread"><b>'+title+' ↗</b><span>'+n+' / '+total+' '+unit+'</span></div>'+
 '<div class="track"><i style="width:'+pct(n,total)+'%"></i></div><small>'+detail+'</small></a>'
}
function weekly(tests,matches){
 const start=new Date()
 start.setHours(0,0,0,0);start.setDate(start.getDate()-6)
 const now=Date.now()
 const finished=r=>r.done&&r.t>=+start&&r.t<=now
 const recent=tests.filter(finished)
 const total=matches.filter(finished).length+recent.length
 const pending=matches.find(r=>r.done&&!r.reviewed&&(r.active||r.id))
 const last=tests.at(-1)
 if(!total&&!last&&!queue.length&&!pending)return ''
 const change=recent.reduce((sum,r)=>sum+r.change,0)
 const result=recent.length?' · 评测 '+recent.length+' 局 · 指数变化 '+sign(change):''
 let next
 if(last?.active)next=link(recordLink(last),'接着下完评测')
 else if(queue.length)next=link(queue[0].href,'重练「'+esc(queue[0].title)+'」')
 else if(last?.value===0)next=link(recordLink(last),'分析最近的负局')
 else if(pending)next=link('./?play='+k+'&rev=zc17#review='+(pending.active?'active':pending.id),'复盘一局实战')
 else next=link(study(k),'继续练开局')
 return '<section class="weekly spread"><div>'+(total?'<b>近 7 天</b> 完成 '+total+' 局'+result:'<b>下一步</b>')+'</div>'+next+'</section>'
}
function paintQueue(){
 const items=queue.filter(x=>!filter||x.type===filter)
 q('queueCount').textContent=queue.length
 q('chips').innerHTML=filters.map((f,i)=>'<button data-filter="'+i+'" aria-pressed="'+(i===filter)+'">'+f+'</button>').join('')
 q('todo').innerHTML=items.slice(0,more).map(x=>link(x.href,'<small>'+filters[x.type]+' · '+esc(x.detail)+'</small><b>'+esc(x.title)+'<span>重练 →</span></b>','task')).join('')||
  '<div class="clear"><b>'+(filter?'该分类没有待练项目':'今天没有待重练的内容')+'</b><p>学堂、开局、闯关的薄弱项和到期的实战题都会在这里显示。</p></div>'
 if(items.length>more){
  q('todo').insertAdjacentHTML('beforeend','<button id="moreTasks">再显示 '+Math.min(8,items.length-more)+' 项</button>')
  q('moreTasks').onclick=()=>{more+=8;paintQueue()}
 }
}
function actions(r){
 if(r.skill)return link(recordLink(r),r.active?'继续评测':r.reviewed?'✓ 赛后分析':'赛后分析',r.active?'solid':r.reviewed?'visit seen':'visit')
 const base='./?play='+r.k+'&rev=zc20a#',id=r.active?'active':r.id
 if(!id)return link(base+'library=none','查看战绩')
 const resume=!r.done?link(base+'resume='+id,r.active?'继续':'续下','solid'):''
 return resume+['replay','review'].map((action,i)=>{
  const seen=i?r.reviewed:r.replayed
  return link(base+action+'='+id,(seen?'✓ ':'')+(i?'复盘':'回放'),'visit'+(seen?' seen':''))
 }).join('')
}
function paintRecords(){
 const term=q('search').value.trim().toLowerCase()
 const items=records.filter(r=>(tab==='all'||tab==='skill'&&r.skill||tab==='match'&&!r.skill||tab==='pending'&&(!r.skill||r.done)&&!r.reviewed)&&
  [r.title,r.detail,r.result,fmt(r.t)].join(' ').toLowerCase().includes(term))
 q('recordCount').textContent=items.length
 q('tabs').innerHTML=Object.entries(sections).map(([id,title])=>'<button data-tab="'+id+'" aria-pressed="'+(id===tab)+'">'+title+'</button>').join('')
 q('rows').innerHTML=items.slice(0,limit).map(r=>'<article><div><b>'+esc(r.title||r.mode)+'</b><strong class="'+(r.skill?'rated':'')+'">'+esc(r.result)+'</strong>'+
  '<small>'+esc(r.detail)+'　'+fmt(r.t)+'</small></div><div class="actions">'+actions(r)+'</div></article>').join('')||
  '<div class="clear"><b>'+(records.length?'没有符合条件的对局':'还没有'+name(k)+'对局')+'</b><p>'+(records.length?'可以清空搜索或切换筛选。':'完成评测或在普通对局中走棋后，可以从这里继续、回放和复盘。')+'</p>'+link('./?play='+k,'打开'+name(k)+' ↗')+'</div>'
 if(items.length>limit){
  q('rows').insertAdjacentHTML('beforeend','<button id="older">再显示 '+Math.min(20,items.length-limit)+' 局</button>')
  q('older').onclick=()=>{limit+=20;paintRecords()}
 }
}
function render(){
 const casual=q('casual')?.open
 const learning=summary(k)
 const books=Object.fromEntries(games.map(g=>[g,assessments(g)]))
 const school=journal(),lines=notebook(library(openings))
 const {cards,invalid}=readCards(),mine=cards.filter(c=>c.k===k)
 const tests=books[k]||[],matches=ordinary(k).sort((a,b)=>b.t-a.t)
 const errors=games.filter(g=>!books[g]).map(g=>name(g)+'评测')
 errors.push(...learning.errors)
 if(school.warning)errors.push('学堂')
 if(lines.warning)errors.push('开局')
 if(invalid.length)errors.push('实战题')
 const warning=errors.length?'<p class="warning">'+errors.join('、')+'有异常数据，已保留本机记录。</p>':''
 const routes=[...lines.ids].filter(([,v])=>v.k===k)
 const studied=routes.reduce((n,[id])=>n+Number(lines.passed(id,0))+Number(lines.passed(id,1)),0)
 const passed=mine.filter(c=>c.cleared).length
 const dueCards=mine.filter(c=>due(c))
 const retry=school.review().filter(([g])=>g===k)
 const weak=lines.review().filter(x=>x.k===k)
 queue=[
  ...learning.todo,
  ...retry.map(([,i,j])=>({type:1,title:syllabus[k][i][0],detail:j===2?'独立题':'变式题',href:path(k)+'&step='+(i*4+j)+'&retry=1'})),
  ...weak.map(r=>({type:2,title:lines.ids.get(r.id).section.rows.find(x=>x.id===r.id).title,detail:color(k,r.side)+(r.miss?' · 偏离 '+r.miss+' 次':'')+(r.hint?' · 提示 '+r.hint+' 次':''),href:study(k)+'&retry='+r.id+'&side='+r.side})),
  ...dueCards.map(c=>({type:3,title:c.theme,detail:'第 '+c.moves.length+' 手 · '+(c.rounds?'已到期':'新题'),href:lab(k)+'&id='+c.id}))
 ]
 records=matches.concat(tests).sort((a,b)=>b.t-a.t)
 const text=q('search')?.value||''
 q('games').innerHTML=games.map(g=>{
  const list=books[g],last=list?.filter(r=>r.done).at(-1)
  return '<button data-game="'+g+'" aria-pressed="'+(g===k)+'">'+picture(g)+'<span><b>'+name(g)+'</b><small>'+(list?.some(r=>r.active)?'评测待续':last?last.score+' 分':list?'待评测':'读取异常')+'</small></span></button>'
 }).join('')
 q('main').innerHTML=warning+'<div class="overview">'+hero(tests)+'<section class="goals box">'+
 goal('四棋学堂',school.total(k),4,'章',path(k),'每章独立通过两道测试题')+
 goal('开局研究室',studied,routes.length*2,'项',study(k),'同一条路线按执色分别统计')+
 '<a class="lab spread" href="branches.html?rev=zc26&game='+k+'"><b>我的开局树 ↗</b><span>看实战分支与胜率</span></a>'+
 '<a class="lab spread" href="focus.html?rev=zc34&game='+k+'"><b>跨局重练 ↗</b><span>从复盘报告选题</span></a>'+
 '<a class="lab spread" href="'+lab(k)+'"><b>实战训练 ↗</b><span>已攻克 '+passed+' / '+mine.length+' 题</span></a></section></div>'+
  weekly(tests,matches)+learning.html+'<div class="columns"><aside class="box"><h2>待重练 <span id="queueCount"></span></h2><div id="chips"></div><div id="todo"></div></aside>'+
 '<section class="box archive"><div class="spread"><h2>对局记录 <span id="recordCount"></span></h2><input id="search" type="search" placeholder="搜索名称、日期或难度" aria-label="搜索对局"></div><div id="tabs"></div><div id="rows"></div></section></div>'
 planPanel(k,learning.todo)
 if(casual)q('casual').open=true
 q('search').value=text
 q('search').oninput=()=>{limit=10;paintRecords()}
 q('chips').onclick=e=>{if(e.target.dataset.filter){filter=+e.target.dataset.filter;more=4;paintQueue()}}
 q('tabs').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;limit=10;paintRecords()}}
 paintQueue();paintRecords()
}
q('games').onclick=e=>{
 const g=e.target.closest('[data-game]')?.dataset.game
 if(!g||k===g)return
 k=g;tab='all';filter=0;limit=10;more=4;q('search').value=''
 url.searchParams.set('game',k);history.replaceState(null,'',url);render()
 q('games').querySelector('[aria-pressed=true]').focus({preventScroll:true})
}
async function transfer(file){
 try{
  const {show}=await import('./profile-transfer.js?rev=zc31')
  await show(file,text=>{render();message(text)})
 }catch(e){message(e.message)}
}
q('backup').onclick=()=>transfer()
q('restore').onclick=()=>q('upload').click()
q('upload').onchange=e=>{
 const file=e.target.files[0];e.target.value=''
 if(file)transfer(file)
}
window.addEventListener('pageshow',e=>{if(e.persisted)render()})
window.addEventListener('storage',()=>{if(!q('transfer').open)render()})
q('transfer').onclose=render
render()
