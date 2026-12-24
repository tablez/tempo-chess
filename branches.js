import {paint} from './grid.js?rev=zc12'
import {games,sizes,totals,build,link,deviations} from './branch-tree.js?rev=zc26'
import {collect,maxPly} from './branch-source.js?rev=zc26'

const q=id=>document.getElementById(id)
const btn=(id,text,primary=false,off=false)=>'<button id="'+id+'"'+(primary?' class="primary"':'')+(off?' disabled':'')+'>'+text+'</button>'
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const date=t=>t?new Date(t).toLocaleDateString('zh-CN'):'旧档'
const name=k=>Tempo.catalog[k][0]
const sourceName={play:'普通人机',rated:'棋力评测',free:'同屏',all:'全部人机'}
const pct=(v,n)=>n?Math.round(100*v/n)+'%':'—'
const score=rows=>{const [w,d,l]=totals(rows);return w+' 胜 '+d+' 和 '+l+' 负'}
const result=r=>r.result===1?'胜':r.result===0?'负':'和'
const isBook=r=>!!r?.plans
const routeId=r=>!r?null:isBook(r)?'lesson/'+r.id:r.id?r.source+'/'+r.id:null
const sample=r=>sourceName[r.source]+' · '+date(r.date)+' · '+(r.side===2?team(0):'我方')+result(r)
const title=r=>isBook(r)?r.title:(r.title||sample(r))
const team=i=>tree.g.names[i]
const select=(id,list,v)=>{q(id).innerHTML=list.map(([x,y])=>'<option value="'+x+'">'+y+'</option>').join('');q(id).value=String(v)}
const cacheKey=()=> 'tempo.branches.tab.'+k
const url=new URL(location.href)
let k,n,side,source,data,tree,node,ref,flip,trainer,selected,alert='',worker,serial=0,timeout,tick,extra=false,stale=false
const training=()=>!!trainer
const stages=()=>{const list=[];for(let x=node;x;x=x.parent)list.unshift(x);return list}
const line=()=>ref?.path[node.ply]===node?ref.path[node.ply+1]:null
const offers=()=>tree.ordered(node)
function options(){
 const names=k==='chess'?['白方','黑方']:k==='xiang'?['红方','黑方']:['黑方','白方']
 select('size',sizes[k].map(x=>[x,x+' 路']),n)
 q('size').hidden=sizes[k].length<2
 const rows=data.rows.filter(x=>x.n===n)
 select('side',[...names.map((s,i)=>[i,'执'+s+' · '+rows.filter(r=>r.side===i).length]),[2,'同屏 · '+rows.filter(r=>r.side===2).length]],side)
 select('source',(side===2?['free']:['all','play','rated']).map(s=>[s,sourceName[s]]),source)
 q('source').disabled=side===2
}
function setFilters(remember){
 clearTimeout(tick);trainer=null;extra=false;selected=null;alert='';ref=null
 side=Number(side)
 if(side===2)source='free'
 else if(!['play','rated'].includes(source))source='all'
 options()
 const list=data.rows.filter(r=>r.n===n&&r.side===side&&(source==='all'||r.source===source))
 tree=build(k,n,list,openings,Chess)
 node=tree.root
 flip=side===1&&!tree.g.stones
 if(remember){
  try{
   for(const m of remember.path){
    const next=node.children.get(m)
    if(!next)break
    node=next
   }
   ref=[...tree.courses,...list].find(x=>remember.ref&&routeId(x)===remember.ref)||null
   flip=!!remember.flip
  }catch{node=tree.root}
 }
 render()
}
function save(){
 const current=trainer?trainer.start:node
 const path=[]
 for(let v=current;v.parent;v=v.parent)path.unshift(v.move.join('.'))
 try{sessionStorage.setItem(cacheKey(),JSON.stringify({n,side,source,flip,path,ref:routeId(trainer?trainer.previous:ref)}))}catch{}
}
function load(key){
 clearTimeout(timeout);clearTimeout(tick);worker?.terminate();const token=++serial
 k=key;data=null;trainer=null;stale=false;tree=null;q('sheet').close()
 url.searchParams.set('game',k);history.replaceState(null,'',url)
 q('school').href='lines.html?rev=zc26&game='+k
 q('subjects').innerHTML=games.map(g=>'<button data-game="'+g+'" aria-pressed="'+(k===g)+'">'+name(g)+'</button>').join('')
 for(const b of q('subjects').children)b.onclick=()=>{if(b.dataset.game!==k)load(b.dataset.game)}
 for(const id of ['filters','coach','road'])q(id).hidden=true
 q('hero').innerHTML='正在核对本机棋谱…'
 q('board').parentElement.hidden=true
 const read=s=>Tempo.raw(s)
 const input={k,current:read(k==='chess'?'current':k+'.active'),book:read(k==='chess'?'games':k+'.book'),skill:read('skill.v1.'+k)}
 let settled=false
 function ready(value){
  if(settled||serial!==token)return
  settled=true;clearTimeout(timeout);worker?.terminate();data=value
  let memo
  try{memo=JSON.parse(sessionStorage.getItem(cacheKey()))}catch{}
  if(!memo||!sizes[k].includes(memo.n)||![0,1,2].includes(memo.side)||!Array.isArray(memo.path))memo=null
  const first=data.rows.find(r=>r.side!==2)||data.rows[0]
  n=memo?.n??first?.n??sizes[k][0];side=memo?.side??first?.side??0;source=memo?.source||'all'
  for(const id of ['filters','coach','road'])q(id).hidden=false
  q('board').parentElement.hidden=false
  q('board').removeAttribute('data-pos')
  setFilters(memo)
 }
 function retry(){
  if(settled||token!==serial)return
  clearTimeout(timeout);worker?.terminate()
  q('hero').innerHTML='暂时无法核对本机棋谱。<div class="tool">'+btn('reload','重新加载')+btn('fallback','在本页核对')+'</div>'
  on('reload',()=>load(k))
  on('fallback',()=>{
   q('hero').textContent='正在本页核对…'
   setTimeout(()=>{if(token===serial)try{ready(collect(input,Chess))}catch{retry()}},50)
  })
 }
 try{
  worker=new Worker('branch-worker.js?rev=zc26')
  worker.onmessage=e=>{
   if(serial!==token||settled)return
   if(e.data.result)ready(e.data.result)
   else if(e.data.error)retry()
   else q('hero').textContent='正在核对本机棋谱 · '+e.data.at+' / '+e.data.total
  }
  worker.onerror=e=>{e.preventDefault();retry()}
  timeout=setTimeout(retry,45000);worker.postMessage(input)
 }catch{retry()}
}
function focus(r,pos){
 ref=r;go(r.path[pos])
}
function go(target){
 if(!target)return
 node=target;selected=null;extra=false;alert=''
 q('sheet').close()
 render()
 if(scrollY>q('board').getBoundingClientRect().height*.18)window.scrollTo(0,0)
}
function summary(){
 const list=node.records,[w,d,l]=totals(list),m=list.length
 const who=side===2?'同屏 · '+team(0)+'视角':'我执'+team(side)
 const footer=training()?'退出后恢复刚才的分支':m?'同一开局 · '+score(list):tree.courses.length?'可先跟随教学线练习':'当前尺寸暂无教学路线'
 const recap=!training()&&tree.root.records.length&&tree.courses.length
 q('hero').innerHTML='<div class="spread"><span>'+who+'</span><span>'+name(k)+(sizes[k].length>1?' · '+n+' 路':'')+'</span></div>'+
 (training()?'<h1>'+esc(isBook(ref)?ref.title:'回忆实战走法')+'</h1>':'<div class="numbers"><b>'+m+' <small>局</small></b><strong>'+pct(w,m)+' <small>胜率</small></strong><span>'+node.books.length+' 条教学线</span></div>')+
 '<div class="outcomes" aria-hidden="true">'+(training()?'<i style="width:'+pct(node.ply-trainer.start.ply,ref.moves.length-trainer.start.ply)+'"></i>':[w,d,l].map(x=>'<i style="width:'+(m?x*100/m:0)+'%"></i>').join(''))+'</div>'+
 '<div class="spread caption"><span>'+footer+(m&&m<5&&!training()?' · 样本少':'')+'</span>'+(recap?btn('recap','开局小结 ↗'):'')+'</div>'
 on('recap',()=>report())
}
function report(filter=-1){
 const list=tree.root.records
 const {counts,groups,first}=deviations(list,side)
 const who=c=>side===2?team(c):side===c?'我方':'对手'
 const selected=groups.filter(x=>filter<0||x.color===filter)
 const total=counts[0]+counts[1]
 const player=side===2?team(0)+'视角':'我执'+team(side)
 dialog('开局小结 · '+name(k),'<p>'+player+' · '+sourceName[source]+(sizes[k].length>1?' · '+n+' 路':'')+' · 共 '+list.length+' 局</p>'+
  '<div class="totals">'+[first,1-first,-1].map(c=>'<div><b>'+(c<0?list.length-total:counts[c])+'</b>'+(c<0?'未见分歧':who(c)+'先变招')+'</div>').join('')+'</div>'+
  '<p>按筛选后的全部实战统计。前 '+maxPly+' 手第一次走出已有教学分支时记一次，相同走子顺序合并。教学线结束后继续下不算分歧。次数多不代表走法差。</p>'+
  '<div class="tool">'+[-1,first,1-first].map(c=>btn('who'+(c+1),c<0?'全部分歧':who(c)+'先变招',c===filter)).join('')+'</div><div id="deviations"></div>')
 for(const c of [-1,0,1])on('who'+(c+1),()=>report(c))
 if(!selected.length){q('deviations').innerHTML='<p>没有符合条件的分歧，可继续探索教学线。</p>';return}
 function append(base){
  const slice=selected.slice(base,base+20)
  q('deviations').insertAdjacentHTML('beforeend',slice.map(({played,rows,color},j)=>{
   const i=j+base,ref=rows[0],a=played.parent
   const alternatives=[...a.children.values()].filter(x=>x.books.length).map(x=>x.label)
   return '<article><div class="spread"><b>第 '+played.ply+' 手 · '+who(color)+'走 '+played.label+'</b><span>'+rows.length+' 局</span></div>'+
    '<p>'+(a.ply?ref.path.slice(1,a.ply+1).map(v=>v.label).join(' → ')+' → ':'')+'<b>'+played.label+'</b></p>'+
    '<p>教学可走 '+alternatives.join('、')+'<br>'+player+' · '+score(rows)+(rows.length<5?' · 样本少':'')+'</p>'+
    '<div class="tool">'+btn('locate'+i,'定位分歧',true)+btn('list'+i,'查看对局')+btn('rehearse'+i,'选线重练')+'</div></article>'
  }).join(''))
  slice.forEach(({rows,played},j)=>{
   const r=rows[0],i=base+j
   on('locate'+i,()=>focus(r,r.split))
   on('list'+i,()=>{go(played.parent);openGames(rows)})
   on('rehearse'+i,()=>{focus(r,r.split);books(true)})
  })
  const next=base+slice.length
  if(next<selected.length){
   q('deviations').insertAdjacentHTML('beforeend',btn('moreReports','更多分歧'))
   on('moreReports',()=>{q('moreReports').remove();append(next)})
  }
 }
 append(0)
}
function showTargets(list){
 const seen=new Set()
 list.slice(0,6).forEach((child,i)=>{
  const d=child.move[1]
  if(d<0||seen.has(d))return
  seen.add(d)
  const b=q('board').querySelector('[data-i="'+d+'"]')
  const label=document.createElement('span')
  label.textContent=i+1;label.className='choiceMark '+(child===line()?'highlight':child.records.length?'real':'book')
  label.setAttribute('aria-hidden','true')
  b.append(label)
 })
}
function board(){
 const f=tree.board(node),g=tree.g,el=q('board'),next=line(),lock=trainer&&(trainer.busy||trainer.done)
 const hint=trainer?.help||trainer?.miss
 const moves=training()?tree.allowed(f):offers().map(v=>v.move)
 const targets=selected===null?[]:moves.filter(x=>x[0]===selected).map(x=>x[1])
 el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 paint(el,k,g,f.s,{flip,last:node.move,targets,selected,tip:hint?next?.move:null},d=>pick(selected,d),pick)
 if(!training()&&selected===null)showTargets(offers())
 if(lock)el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 el.classList.toggle('locked',!!lock)
 q('turn').textContent=trainer?.done?'本线完成':trainer?.busy?'对方应手中…':team(node.ply%2)+(training()?' · 你走':'走')+(node.ply?' · '+node.label:' · 起点')
 q('index').textContent='第 '+node.ply+' 手'+(training()?' / '+ref.moves.length:'')
 q('legend').textContent=training()?(hint?'蓝圈为下一手':trainer.done?'回到分支继续探索':'你执'+team(trainer.color)):selected!==null?'选择标记的目标':offers().length?'数字对应候选分支':'此处没有后续记录'
}
function pick(a,d){
 if(trainer?.busy||trainer?.done||q('sheet').open)return
 const f=tree.board(node),stones=tree.g.stones
 const moves=training()?tree.allowed(f):offers().map(x=>x.move)
 let matches=moves.filter(m=>m[1]===d&&(stones||m[0]===a))
 if(training()&&d===-1&&k==='go')matches=[[-1,-1]]
 if(!training()&&a===null&&matches.length===0){
  const to=moves.filter(m=>m[1]===d)
  if(to.length===1)matches=to
 }
 if(matches.length>1){
  dialog('选择走法',matches.map((m,i)=>btn('choice'+i,m[2]?({n:'升马',b:'升象',q:'升后',r:'升车'})[m[2]]:node.children.get(m.join('.')).label)).join(' '))
  matches.forEach((m,i)=>on('choice'+i,()=>{q('sheet').close();submit(m)}))
  return
 }
 if(matches.length)return submit(matches[0])
 if(!stones&&f.s.b[d]===f.s.t*Math.abs(f.s.b[d])&&f.s.b[d]){
  selected=selected===d?null:d
  alert=selected!==null&&!moves.some(m=>m[0]===d)?(training()?'这枚棋子没有合法走法。':'该子没有已记录的下一手。'):''
 }else alert=training()?'这里不能走，检查走法或换一个位置。':'此处没有已收录的后续。试试带编号的走法。'
 board();message()
}
function submit(m){
 if(!trainer)return go(node.children.get(m.join('.')))
 selected=null;alert=''
 if(m.join('.')!==line().move.join('.')){
  trainer.assisted=true;trainer.miss=true;render();return
 }
 step()
}
function dialog(title,html){
 q('sheetTitle').textContent=title;q('details').innerHTML=html
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
function openGames(list=node.records){
 const recent=list.slice(0,40)
 dialog('经过这里的实战 · '+list.length+' 局','<p>点「找分歧」回到原局首次走出教学路线之前。教学库只收录部分走法，分歧不代表失误。</p><div id="records"></div>')
 function append(rows,base){
  q('records').insertAdjacentHTML('beforeend',rows.map((r,j)=>{
   const i=base+j
   return '<article><div class="spread"><b>'+esc(title(r))+'</b><span>'+r.length+' 手</span></div><p>'+(r.title?sample(r)+' · ':'')+
   (r.split!==null?'第 '+(r.split+1)+' 手出现分歧':r.shared?'与教学相同 '+r.shared+' 手':'该尺寸没有教学线')+(r.resign?' · 认输':'')+'</p><div class="tool">'+
   btn('watch'+i,'沿原局走')+(r.split!==null?btn('fork'+i,'找分歧',true):'')+(link(k,r)?'<a href="'+link(k,r)+'">整局复盘 ↗</a>':'')+'</div></article>'
  }).join(''))
  rows.forEach((r,j)=>{
   on('watch'+(base+j),()=>focus(r,node.ply))
   on('fork'+(base+j),()=>focus(r,r.split))
  })
  if(base+rows.length<list.length){
   const next=base+rows.length
   q('records').insertAdjacentHTML('beforeend',btn('moreGames','再看 40 局'))
   on('moreGames',()=>{q('moreGames').remove();append(list.slice(next,next+40),next)})
  }
 }
 append(recent,0)
}
async function spar(r){
 const moves=stages().slice(1).map(v=>v.move)
 const source=r?.path[node.ply]===node?r:null
 const sequence=source?source.moves.slice(0,maxPly).map(x=>x[0]):moves
 try{
  const {launch}=await import('./spar-entry.js?rev=zc35')
  launch({k,n,at:moves.length,line:sequence,title:source?title(source):'我的开局树 · 当前分支',source:'tree',side:1-moves.length%2})
 }catch{q('sheet').close();q('notice').textContent='请允许标签页存储，或更新离线包后再试。'}
}
function books(drill=false){
 const list=node.books.filter(r=>r.moves.length>node.ply)
 const records=node.records.filter(r=>r.moves.length>node.ply)
 const references=drill?[...list,...records]:list
 const detail=drill?'从当前局面开始。对手按选定路线自动应手。教学线练下一步，原局线只练回忆，不计棋力。':'选一条教学线，棋盘会保留当前进度。也可进入研究室看双方计划。'
 dialog(drill?'从这里练 · 选路线':'对照教学', '<p>'+detail+'</p><div id="sessions"></div>')
 function more(base){
  const section=references.slice(base,base+24)
  q('sessions').insertAdjacentHTML('beforeend',section.map((r,j)=>{
   const i=j+base,book=isBook(r),left=r.moves.length-node.ply
   return '<article><span>'+(book?r.group:'实战 · '+sample(r))+'</span><h3>'+esc(title(r))+'</h3>'+
    '<p>'+(book?r.focus:'回忆原局走法，保留最近的实战记录。')+' 余 '+left+' 手</p>'+
    '<div class="tool">'+(drill?[node.ply%2,1-node.ply%2].slice(0,Math.min(left,2)).map((c,x)=>btn('drill'+i+'s'+c,'执'+team(c),!x)).join('')+btn('spar'+i,'AI 变招'):btn('compare'+i,'对照此线',true)+courseLink(r))+'</div></article>'
  }).join(''))
  section.forEach((r,j)=>{
   const i=j+base
   on('compare'+i,()=>focus(r,node.ply))
   on('spar'+i,()=>spar(r))
   for(const c of [0,1])on('drill'+i+'s'+c,()=>start(r,c))
  })
  const next=base+section.length
  if(next<references.length){
   q('sessions').insertAdjacentHTML('beforeend',btn('moreLines','更多路线'))
   on('moreLines',()=>{q('moreLines').remove();more(next)})
  }
 }
 more(0)
}
function courseLink(r){
 return '<a href="lines.html?rev=zc26&game='+k+'&line='+encodeURIComponent(r.id)+'&ply='+node.ply+'">研究室看谱 ↗</a>'
}
function start(r,color){
 clearTimeout(tick)
 const previous=trainer?trainer.previous:ref,origin=trainer?.start||node
 trainer={color,start:origin,previous,assisted:false,mine:0}
 ref=r;node=origin;q('sheet').close();selected=null;alert=''
 schedule()
 window.scrollTo(0,0)
}
function schedule(){
 trainer.done=!line()
 trainer.busy=!trainer.done&&node.ply%2!==trainer.color
 render()
 if(trainer.busy)tick=setTimeout(step,matchMedia('(prefers-reduced-motion: reduce)').matches?260:640)
}
function step(){
 if(!trainer||!line())return
 clearTimeout(tick)
 if(!trainer.busy)trainer.mine++
 node=line();trainer.miss=false;trainer.help=false;alert=''
 schedule()
}
function leave(){
 clearTimeout(tick)
 const {start,previous}=trainer
 ref=previous;trainer=null;go(start)
}
function trail(){
 q('trail').hidden=training()
 if(training())return
 const seq=stages()
 q('trail').innerHTML=seq.map((v,i)=>'<button id="ply'+i+'" aria-current="'+(v===node)+'">'+(i?i+'. ':'')+v.label+'</button>').join('')
 seq.forEach((v,i)=>on('ply'+i,()=>go(v)))
 q('trail').scrollLeft=q('trail').scrollWidth
}
function practicePanel(){
 const t=trainer,book=isBook(ref)
 let text=t.busy?'对方会沿选定路线应手。':book?ref.plans[t.color]:'回忆当时的实战走法。这里对照的是原局，不判断优劣。'
 if(t.done)text='你下了 '+t.mine+' 步。'+(t.assisted?'本轮有提示或改走，可以独立再来一次。':'全程独立还原了这段棋谱。')
 else if(t.miss)text='你的走法合法，和'+(book?'教学线':'原局')+'不同。目标是 '+line().label+'，请在原处再试。'
 else if(t.help)text='下一手 '+line().label+'。'+text
 q('focus').innerHTML=''
 q('rows').innerHTML='<div class="drill"><strong>'+(t.done?t.assisted?'练习完成':'独立完成 ✓':t.busy?'对手应手中':'你执'+team(t.color))+'</strong><p>'+text+'</p></div>'
 let actions=t.done?btn('repeat','再练一次',true):t.busy?btn('skip','立即应手'):btn('hint',t.help?'收起提示':'提示走法',true)+(k==='go'?btn('pass','停着'):'')
 q('actions').innerHTML=actions+btn('stop','退出练习')
 on('hint',()=>{t.assisted=true;t.help=!t.help;t.miss=false;alert='';render()})
 on('skip',step);on('repeat',()=>start(ref,t.color));on('pass',()=>pick(-1,-1));on('stop',leave)
 q('road').innerHTML='<b>练习棋谱</b><p>'+stages().slice(t.start.ply+1).map(v=>v.ply+'. '+v.label).join('　')+'</p><small>仅在本页练习，刷新或退出返回练习前的分支。原局和分数保持不变。</small>'
}
function message(){
 q('notice').textContent=alert||(trainer?.miss?'这步合法，与所选路线不同。请试试 '+line().label+'。':trainer?.done?trainer.assisted?'练习完成 · 可以再试一次':'独立完成 ✓ · 共走 '+trainer.mine+' 步':'')
 q('comment').textContent=stale?'本机记录有变，点下方「重新核对」更新。':''
}
function browse(){
 const list=offers(),next=line(),related=node.records,split=ref?.split===node.ply&&!!next
 const focusHere=ref?.path[node.ply]===node
 const drillable=list.length>0
 q('actions').innerHTML=btn('root','起点',false,!node.ply)+btn('prev','退一手',false,!node.ply)+
 (next?btn('follow',isBook(ref)?'跟教学':'跟原局',true):btn('matches','看实战',false,!related.length))+
 btn('train','从这里练',!next,!drillable)+btn('spar','AI 变招',!drillable)
 on('spar',()=>spar(ref||node.books.find(r=>r.moves.length>node.ply)||node.records[0]))
 on('root',()=>go(tree.root));on('prev',()=>go(node.parent));on('follow',()=>go(next))
 on('matches',()=>openGames());on('train',()=>books(true))
 const focusBox=q('focus')
 const recent=related.find(r=>r.split!==null&&r.split>=node.ply)
 if(ref){
  const book=isBook(ref)
  const msg=!focusHere?'已试走其他分支。可退回对照点。':split?'原局从这一手走向其他分支，可对照下方教学走法。':next?(book?ref.plans[node.ply%2]:'金色标出原局下一手。'):(book?'已读完这条教学线。':ref.length>maxPly?'开局已展示 '+maxPly+' 手，可继续看整盘。':'已到原局末尾。')
  focusBox.innerHTML='<div class="spread"><b>'+(split?'分歧点 · ':book?'教学 · ':'原局 · ')+esc(title(ref))+'</b>'+btn('clear','结束对照')+'</div><p>'+msg+'</p><div class="tool">'+
   (!focusHere?btn('restore','回到对照点'):!book&&ref.split!==null&&!split?btn('jump','找分歧'):'')+
   (book?courseLink(ref):link(k,ref)?'<a href="'+link(k,ref)+'">整局复盘 ↗</a>':'')+'</div>'
  on('clear',()=>{ref=null;render()})
  on('jump',()=>focus(ref,ref.split))
  on('restore',()=>{const path=stages();focus(ref,ref.path.filter((x,i)=>x===path[i]).at(-1).ply)})
 }else if(recent){
  focusBox.innerHTML='<div class="spread"><b>最近分歧 · 第 '+(recent.split+1)+' 手</b>'+btn('recent','找分歧 ›')+'</div><p>'+sample(recent)+' · 实战走了 '+recent.path[recent.split+1].label+'</p>'
  on('recent',()=>focus(recent,recent.split))
 }else if(!related.length){
  focusBox.innerHTML='<b>'+(node.ply?'这条分支还没有实战':'暂无符合条件的已结束对局')+'</b><p>'+(list.length?'可先沿教学路线探索，或切换执色和来源。':'请切换棋盘大小或去下一局。')+'</p>'
 }else focusBox.innerHTML=''
 const played=list.reduce((s,v)=>s+v.records.length,0)
 q('rows').innerHTML='<div class="spread"><b>下一手 · '+team(node.ply%2)+'</b><span>'+played+' 局有后续</span></div>'+
  list.slice(0,extra?list.length:5).map((v,i)=>{
   const m=v.records.length,l=v.books.length
   return '<button data-branch="'+i+'" class="line '+(v===next?'gold':m?'real':'book')+'"><i>'+(i+1)+'</i><strong>'+v.label+'</strong><span>'+(m?m+' 局 · '+pct(m,played):'仅教学')+'</span><small>'+(m?score(v.records):v.books[0].title)+'</small><em>'+(l?'教学 '+l:'')+'</em><u style="width:'+(played?100*m/played:0)+'%"></u></button>'
  }).join('')+(list.length>5?btn('more',extra?'收起':'其余 '+(list.length-5)+' 个分支 ↓'):'')+
  (!list.length?'<p>'+(node.ply>=maxPly?'已到开局统计上限。':'这里的棋谱已经结束。')+' 回到上一步可以换一条分支。</p>':'')
 q('rows').querySelectorAll('[data-branch]').forEach((b,i)=>b.onclick=()=>go(list[i]))
 on('more',()=>{extra=!extra;browse()})
 const {bad,duplicates,unfinished}=data.stats
 const detail=[bad?'跳过异常 '+bad+' 份':'',duplicates?'合并重复 '+duplicates+' 份':'',unfinished?'未结束 '+unfinished+' 局':''].filter(Boolean).join(' · ')
 q('road').innerHTML='<div class="tool">'+btn('games','实战 '+related.length,false,!related.length)+btn('lessons','对照教学',false,!list.some(v=>v.books.length))+btn('refresh','重新核对')+'</div>'+
  '<p>绿色为实战，蓝色为教学专有。比例按此处有下一手的实战计算。'+(detail?'<br>本棋种 · '+detail:'')+'</p>'+
  '<div class="spread"><a href="skill.html?rev=zc22&game='+k+'">棋力评测 ↗</a><a href="./?play='+k+'">去实战 ↗</a></div>'
 on('games',()=>openGames());on('lessons',()=>books());on('refresh',()=>load(k))
}
function render(){
 if(!tree)return
 for(const id of ['size','side','source'])q(id).disabled=training()||id==='source'&&side===2
 summary();trail();board();message()
 if(training())practicePanel();else browse()
 save()
}
q('size').onchange=()=>{
 n=+q('size').value
 side=data.rows.find(r=>r.n===n&&r.side!==2)?.side??data.rows.find(r=>r.n===n)?.side??0
 source='all';setFilters()
}
q('side').onchange=()=>{side=+q('side').value;setFilters()}
q('source').onchange=()=>{source=q('source').value;setFilters()}
on('flip',()=>{flip=!flip;board();save()})
on('close',()=>q('sheet').close())
on('about',()=>dialog('统计口径','<h3>只读本机已结束的棋局</h3><p>选择棋种、尺寸和执色。普通人机与评测可合并或分开。胜率是所选执色胜局占比，和棋单列。同屏局单独按先手视角展示。待数子、未完局、课程、无效棋谱不计，同一来源相同编号只取一次。认输算结果，不计为一步。</p><h3>逐手匹配，最多 '+maxPly+' 手</h3><p>仅合并完全相同的走子顺序。停着算一步，不合并转置、旋转或镜像。教学只匹配相同棋盘尺寸。每步的占比以走到这里还有下一手的实战为分母。</p><h3>分歧不代表失误</h3><p>还有可走的教学分支时，原局首次走出这些分支就是分歧。教学库并不包含全部好棋。胜率会受样本数与对手实力影响。当前分支仅在此标签页暂存。</p>'))
window.addEventListener('storage',e=>{
 if(!e.key||['tempo.skill.v1.'+k,...(k==='chess'?['tempo.current','tempo.games']:['tempo.'+k+'.book','tempo.'+k+'.active'])].includes(e.key)){
  stale=true;message()
 }
})
window.addEventListener('keydown',e=>{
 if(training()||q('sheet').open||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||!node)return
 if(e.key==='ArrowLeft'){e.preventDefault();go(node.parent)}
 if(e.key==='ArrowRight'){e.preventDefault();go(line()||offers()[0])}
})
const asked=url.searchParams.get('game')
load(games.includes(asked)?asked:'chess')
