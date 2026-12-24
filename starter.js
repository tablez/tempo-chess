import {paint} from './grid.js?rev=zc12'
import {exercise,titles} from './starter-model.js?rev=zc27'

const q=id=>document.getElementById(id)
const keys=Object.keys(titles),name=k=>Tempo.catalog[k][0]
const btn=(id,text,cls='')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>'
const bind=(id,fn)=>{if(q(id))q(id).onclick=fn}
const key=k=>'starter.v1.'+k
const index=n=>Number.isInteger(n)&&n>=0&&n<6
const valid=a=>Array.isArray(a)&&a.length<=6&&a.every(n=>n===0||n===1)
const blank=()=>({lessons:Array(6).fill(0),pos:0,tests:[],attempt:[],weak:[]})
function read(k){
 const p=Tempo.get(key(k),null)
 if(p&&Array.isArray(p.lessons)&&p.lessons.length===6&&p.lessons.every(n=>[0,1,2].includes(n))&&
    index(p.pos)&&Array.isArray(p.tests)&&p.tests.length<=20&&p.tests.every(a=>valid(a)&&a.length===6)&&
    valid(p.attempt)&&p.attempt.length<6&&Array.isArray(p.weak)&&p.weak.every(index))return p
 if(Tempo.raw(key(k))!==null)bad.add(k)
 return blank()
}
const bad=new Set(),bank=Object.fromEntries(keys.map(k=>[k,read(k)]))
const versions=Object.fromEntries(keys.map(k=>[k,Tempo.raw(key(k))]))
const total=k=>bank[k].lessons.filter(n=>n===2).length
const sum=a=>a.reduce((n,x)=>n+x,0)
const best=()=>Math.max(0,...book.tests.map(sum))
let k,book,t,sel,rolled,result,assisted,demo,before,hint,err,second,revisit,move
function save(){
 const warning=q('memory')
 if(bad.has(k))warning.textContent='学习记录格式异常，已保留原文。本页可继续练习。'
 else if(versions[k]!==Tempo.raw(key(k)))warning.textContent='其他页面已更新记录。请刷新载入，本页暂不覆盖。'
 else if(!Tempo.put(key(k),book))warning.textContent='学习记录未能写入本机，本页仍可继续练习。'
 else{versions[k]=Tempo.raw(key(k));warning.textContent=''}
}
function change(game){
 k=game;book=bank[k]
 const u=new URL(location.href)
 u.searchParams.set('game',k)
 history.replaceState(null,'',u)
 document.title=name(k)+'新手教程 · Z·Chess'
 q('back').textContent='‹ '+name(k)+'实战'
 q('back').href='./?play='+k+'#resume=active'
 enter(book.pos,book.lessons[book.pos]===1?1:0)
}
function enter(i,j,review=false,follow=null){
 q('sheet').close()
 if(!follow){
  assisted=false;revisit=review
  if(j<2)book.pos=i
 }
 second=!!follow
 t=exercise(k,i,j,follow)
 sel=result=move=null
 rolled=demo=before=hint=false;err=''
 save();draw()
 window.scrollTo(0,0)
}
function courses(){
 return titles[k].map((v,n)=>{
  const l=book.lessons[n]
  return '<button data-unit="'+n+'" aria-pressed="'+(t.i===n&&t.j<2)+'" class="'+['','half','clear'][l]+'"><span>'+[n+1,'½','✓'][l]+'</span>'+v+'</button>'
 }).join('')
}
function menu(){
 q('subjects').innerHTML=keys.map(game=>'<button id="'+game+'" aria-pressed="'+(k===game)+'">'+name(game)+' <span>'+total(game)+'/6</span></button>').join('')
 for(const game of keys)bind(game,()=>change(game))
 q('list').innerHTML=courses()
 q('track').textContent='独立通过 '+total(k)+' / 6'
 q('best').textContent=book.tests.length?'小考最高 '+best()+' / 6':'换个局面试一试'
 q('exam').textContent=book.attempt.length?'继续小考 · '+(book.attempt.length+1)+'/6':'六题小考'
}
function answer(m,show=false){
 if(result)return
 demo=show;move=m;rolled=true;sel=null;hint=false;err=''
 result=t.judge(m)
 const {ok,again}=result,{i,j}=t
 if(!demo&&!again){
  if(j===2&&!revisit){
   book.attempt.push(+ok)
   if(book.attempt.length===6){
    book.tests.unshift(book.attempt)
    book.tests=book.tests.slice(0,20)
    book.attempt=[]
   }
  }
  if(j===2){
   if(ok&&!assisted)book.weak=book.weak.filter(x=>x!==i)
   if(!ok&&!book.weak.includes(i))book.weak.push(i)
  }else if(ok){
   book.lessons[i]=Math.max(book.lessons[i],j===1&&!assisted?2:1)
   if(j===1&&!assisted)book.pos=book.lessons.findIndex(x=>x<2)
   if(book.pos<0)book.pos=0
  }
  save()
 }
 draw()
}
function pick(d){
 if(result)return
 if(t.die){
  if(!rolled){err='先点右上角的教学骰子。';return panel()}
  const m=t.moves.find(m=>m[0]===d)
  if(m)return answer(m)
 }else if(t.s.b[d]>0){
  sel=sel===d?null:d
  err=sel!==null&&!t.moves.some(m=>m[0]===sel)?'这颗棋子没有合法落点，换一颗红子。':''
  return draw()
 }else{
  const m=t.moves.find(m=>m[0]===sel&&m[1]===d)
  if(m)return answer(m)
 }
 err=t.illegal(sel,d)
 panel()
}
function route(){
 const {w,h,points}=t.g.layout(t.s)
 const path=t.route(move),coords=path.map(i=>points[i].join(',')).join(' ')
 const color=result.ok?'#096145':'#98380e'
 const circles=path.slice(0,-1).map((i,n)=>{
  const [x,y]=points[i]
  return '<circle cx="'+x+'" cy="'+y+'" r="'+(n===0?'.32':'.14')+'" fill="'+(n===0?'none':'#ffe489')+'" stroke="'+color+'" stroke-width=".075"/>'
 }).join('')
 q('board').insertAdjacentHTML('beforeend','<svg class="trail" aria-hidden="true" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><polyline points="'+coords+'" stroke="white" stroke-width=".15" fill="none"/><polyline points="'+coords+'" stroke="'+color+'" stroke-width=".085" fill="none" stroke-dasharray=".16 .09"/>'+circles+'</svg>')
}
function board(){
 const el=q('board'),{s,g,die,moves}=t
 const pos=result&&!before?result.after:s
 const targets=result?[]:die?rolled?moves.map(m=>m[0]):[]:moves.filter(m=>m[0]===sel).map(m=>m[1])
 for(const e of ['down','move','up','cancel','over','leave'])el['onpointer'+e]=null
 paint(el,k,g,pos,{selected:sel,targets,last:before?null:move,tip:hint?[t.answers[0][0]]:null},
  pick,(a,d)=>{if(s.b[a]>0&&a!==d){sel=a;pick(d)}})
 if(result){
  el.classList.add('locked')
  el.querySelectorAll('.spot').forEach(n=>n.disabled=true)
  if(!before)route()
 }
 if(!die)return
 const score=g.landed(pos)
 el.insertAdjacentHTML('beforeend','<div class="flightHUD">'+
  (rolled?'<div class="dieBox rolled">教学骰子<strong>'+die+' 点</strong></div>':btn('boardRoll','教学骰子<br>点我掷骰','dieBox'))+
  '<div class="airScore">已到达<b>红 '+score[0]+' / 4</b><b>蓝 '+score[1]+' / 4</b></div></div>')
 bind('boardRoll',roll)
}
function roll(){rolled=true;err='';draw()}
function draw(){
 const {i,j,die,s,title}=t
 menu()
 const phase=['跟练','独立练习',revisit?'错题重练':'小考'][j]
 q('number').textContent=phase+' · '+(i+1)+' / 6'
 q('title').textContent=title
 q('goal').textContent=t.goal
 q('round').textContent=die?(s.quickLaunch?'轻松起飞':'经典起飞')+' · 固定点数':k==='star'?'红方 → 蓝营':'红方 → 黑方兽穴'
 q('legend').textContent=die?'绿圈可飞 · 飞机角标为编号':k==='star'?'实心点可落 · 直接点最后一跳':'强  '+t.g.ranks.join(' · ')+'  弱'
 board();panel()
}
function panel(){
 const {i,j,die,g,s,moves}=t,exam=j===2&&!revisit
 const planes=die&&rolled?g.choices(s,moves):[]
 let turn=die?(rolled?die+' 点 · 选红机':'请掷教学骰子'):sel===null?'先选红子':'请选择落点'
 let heading=j===0?'本课要点':exam?'只计第一次合法走法':revisit?'再试一次':'试试不看提示'
 let msg=j===0?t.rule:exam?'共 6 题，完成后可重练错题。'+(die?'续掷要两步都选对。':'点选或拖动红子作答。'):j===1?'这次换了位置。使用提示或示范后，需要独立重做才能通过。':'独立做对可从待练列表移除。原小考分数会保留。'
 let actions='',tone=''
 const repeat=()=>enter(i,j,revisit)
 if(!result){
  if(!die&&sel!==null&&g.selection)turn=g.selection(s,sel,moves.filter(m=>m[0]===sel))
  if(second){heading='掷到了 6 · 继续行动';msg=t.goal}
  if(hint){heading='蓝圈标出了起点';msg=t.hint;tone='amber'}
  if(err){heading='这步走不了';msg=err;tone='wrong'}
  if(die)actions+=rolled?planes.map(({a,id})=>btn('plane'+id,s.b[a]>1?'叠机 ×'+s.b[a]:id+' 号机','plane')).join(''):btn('roll','掷教学骰子','primary')
  if(!exam)actions+='<div class="tools">'+btn('hint','提示')+btn('demo','看示范')+(j===1?btn('guide','回到跟练'):'')+'</div>'
 }else{
  const {ok,again,why}=result
  heading=demo?'走法示范':!ok?'走法合法，目标未达成':again?'走对了，再掷一次':assisted?'已在帮助下完成':j===0?'跟练完成':exam?'回答正确':'独立通过'
  msg=why
  turn=(before?'走前局面':demo?'示范路线':ok?'✓ '+(again?'第一步正确':'目标达成'):'还差一点')
  tone=ok?demo||assisted?'amber':'':'wrong'
  const last=i===5
  if(demo)actions+=(again?btn('showNext','看续掷','primary'):'')+btn('repeat','自己试','primary')
  else if(again)actions+=btn('next','续掷 '+(i===1?'再飞':'降落'),'primary')
  else if(exam)actions+=btn('next',last?'查看成绩':'下一题','primary')
  else if(!ok||assisted&&j!==0)actions+=btn('repeat','独立再试','primary')+(!ok?btn('demo','看示范'):'')
  else actions+=btn('next',j===0?'换个局面试试':revisit?(book.weak.length?'下一道错题':'学习记录'):last?(total(k)===6?'查看成果':'回到选课'):'下一课','primary')+btn('repeat','重练')
  actions+=btn('compare',before?'重播走法':'看走前')
 }
 q('turn').textContent=turn
 q('comment').className=tone
 q('comment').innerHTML='<strong>'+heading+'</strong><p>'+msg+'</p>'
 q('actions').innerHTML=actions
 bind('roll',roll)
 for(const {a,id} of planes)bind('plane'+id,()=>pick(a))
 bind('hint',()=>{hint=assisted=true;err='';draw()})
 bind('guide',()=>enter(i,0))
 bind('showNext',()=>{enter(i,j,revisit,result.after);answer(t.answers[0],true)})
 bind('demo',()=>{assisted=true;result=null;before=false;answer(t.answers[0],true)})
 bind('repeat',repeat)
 bind('compare',()=>{before=!before;board();panel()})
 bind('next',()=>{
  if(result.again)return enter(i,j,revisit,result.after)
  if(exam)return i===5?records():enter(i+1,2)
  if(revisit)return book.weak.length?enter(book.weak[0],2,true):records()
  if(j===0)return enter(i,1)
  if(i<5)return enter(i+1,0)
  return total(k)===6?records(true):paths()
 })
}
function sheet(title,html){
 q('sheetTitle').textContent=title
 q('details').innerHTML=html
 q('sheet').showModal();q('sheet').scrollTop=0
}
function paths(){
 sheet(name(k)+' · 选课','<div class="routes">'+courses()+'</div><p class="pathsHint">每课先跟练，再换个局面独立做。½ 表示已跟练，✓ 表示独立通过。点课程可重学。</p><div class="retryRow">'+btn('testNow',q('exam').textContent,'primary')+btn('records','学习记录')+'</div>')
 bind('testNow',startTest);bind('records',()=>records())
}
function records(graduated=false){
 const latest=book.tests[0],count=total(k)
 const isExam=latest&&!graduated,points=isExam?sum(latest):count
 const stars=Array.from({length:20},(_,i)=>'<i style="--x:'+((i%2?75:3)+i*7%22)+'%;--y:'+(i*37%92)+'%"></i>').join('')
 const title=isExam?points===6?'满分通关！':'小考完成':points===6?'六课全部通过！':'独立通过'
 const hero='<div class="score">'+(points===6?stars:'')+'<b>'+points+' / 6</b><strong>'+title+'</strong></div>'
 const rows=titles[k].map((v,n)=>{
  const weak=book.weak.includes(n),pass=book.lessons[n]===2
  return '<div class="resultItem"><b>'+v+'</b><span class="'+(pass?'pass':'')+'">'+['未练','已跟练','通过'][book.lessons[n]]+'</span>'+
   (latest?'<span class="'+(latest[n]?'pass':'')+'">'+(latest[n]?'答对':weak?'答错':'已补练')+'</span>':'')+
   btn('retry'+n,weak?'练错题':'重学')+'</div>'
 }).join('')
 sheet(name(k)+' · 学习记录',hero+'<div class="retryRow">'+(book.weak.length?btn('weak','重练 '+book.weak.length+' 道错题','primary'):'')+
  btn('testNow',book.attempt.length?'继续小考':latest?'再考一次':'六题小考')+'<a href="'+q('back').href+'">回到实战 ↗</a></div>'+
  '<h3>课程与最近小考</h3>'+rows+'<p class="pathsHint">'+(latest?'本机最近 '+book.tests.length+' 次得分（满分 6）<br>'+book.tests.map(sum).join(' · '):'尚未参加小考。小考使用另外六个局面。')+'</p>')
 bind('weak',()=>enter(book.weak[0],2,true))
 bind('testNow',startTest)
 titles[k].forEach((_,n)=>bind('retry'+n,()=>book.weak.includes(n)?enter(n,2,true):enter(n,0)))
}
function startTest(){enter(book.attempt.length,2)}
bind('exam',startTest)
bind('results',()=>records())
bind('paths',paths)
bind('close',()=>q('sheet').close())
bind('rules',()=>sheet(name(k)+' · 规则','<p class="pathsHint">'+t.g.rules+'</p><p class="pathsHint">教程使用教学局面'+(t.die?'和固定教学骰子，实战使用随机点数':'')+'。练习与实战记录分开保存。</p>'))
function choose(e){
 const n=e.target.closest('[data-unit]')?.dataset.unit
 if(n!==undefined)enter(+n,0)
}
q('list').onclick=q('details').onclick=choose
const initial=new URLSearchParams(location.search).get('game')
change(keys.includes(initial)?initial:'flight')
const query=new URL(location.href),unit=query.searchParams.get('unit'),view=query.searchParams.get('view')
if(unit!==null||view){
 query.searchParams.delete('unit')
 query.searchParams.delete('view')
 history.replaceState(null,'',query)
 if(view==='records')records()
 else if(view==='exam')startTest()
 else if(unit!==null&&index(+unit)){
  const n=+unit,review=book.weak.includes(n)
  enter(n,review?2:book.lessons[n]===1?1:0,review)
 }
}
