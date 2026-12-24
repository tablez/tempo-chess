import {paint} from './grid.js?rev=zc12'
import {createBank,subjects} from './daily-tasks.js?rev=zc12'

const q=id=>document.getElementById(id)
const bank=createBank(critical,Chess,openings)
const name=k=>Tempo.catalog[k][0]
const route=new URL(location.href)
const titleNames=['国际象棋','中国象棋','围棋','五子棋']
const today=dayKey(new Date()),historyKey='training.days'
function dayKey(d){
 const digits=x=>String(x).padStart(2,'0')
 return d.getFullYear()+'-'+digits(d.getMonth()+1)+'-'+digits(d.getDate())
}
function prior(i){
 const d=new Date(today+'T12:00:00')
 d.setDate(d.getDate()-i)
 return dayKey(d)
}
function load(){
 const x=Tempo.get(historyKey,{})
 return x&&typeof x==='object'&&!Array.isArray(x)?x:{}
}
let days=load(),day=today,k,task,choice,flip,tip,feedback,stage,used,lines,step,line,reviewMode
const read=(d=day,t=k)=>days[d]?.[t]||{}
const done=(d=today)=>subjects.filter(t=>read(d,t).won).length
const remaining=()=>subjects.find(t=>!read(today,t).won)
const entries=()=>Object.keys(days).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today).sort().reverse().flatMap(d=>subjects.filter(t=>days[d]?.[t]?.id!=null).map(t=>({d,t,r:read(d,t)})))
const missed=()=>entries().filter(({r})=>r.review)
const button=(id,text,cls='')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>'
const on=(id,handler)=>{const el=q(id);if(el)el.onclick=handler}
const first=route.searchParams.get('game')
const local=Tempo.get('roomStyle',{}).palette
if(Array.isArray(local)&&local.length===4&&local.every(c=>/^#[0-9a-f]{6}$/i.test(c))){
 local.forEach((c,i)=>document.documentElement.style.setProperty('--'+['bg','panel','text','accent'][i],c))
 const light=c=>c.slice(1).match(/../g).reduce((v,x,i)=>v+parseInt(x,16)*[.3,.59,.11][i],0)>148
 document.documentElement.style.colorScheme=light(local[0])?'light':'dark'
 document.documentElement.style.setProperty('--ink',light(local[3])?'#102624':'white')
}
function update(fn){
 const latest=load()
 const record={...read(),...latest[day]?.[k],id:task.id}
 fn(record)
 const all={...days,...latest}
 all[day]={...all[day],[k]:record}
 days=all
 if(!Tempo.put(historyKey,all))q('local').textContent='存储空间不足，本次练习只在当前页面保留。'
}
function start(t,d=today,retry=false){
 k=t;day=d
 task=bank.exercise(t,d,read().id)
 reviewMode=retry;used=false;choice=null;flip=!task.g.stones&&task.state.t<0
 stage='solve';tip=0;feedback='';line=step=0;lines=null
 const r=read()
 if(!retry&&r.won)finish(r.move||task.answer,false)
 if(!retry&&!r.won)used=!!r.review
 route.searchParams.set('game',t)
 if(d===today)route.searchParams.delete('day')
 else route.searchParams.set('day',d)
 history.replaceState(null,'',route)
 q('sheet').close()
 q('board').removeAttribute('data-pos')
 draw()
}
function finish(a,save=true,show=false){
 if(!task.moves.some(m=>String(m)===String(a))||!task.correct(a))a=task.answer
 if(save)update(r=>{
  if(!r.won)r.first=!used&&!r.review
  r.won=true;r.move=a
  r.review=used
 })
 stage=show?'demo':'done'
 lines=task.lines||[task.solution(a)];line=0;step=1;choice=null
 feedback=task.explain(a)
}
function needPractice(field){
 used=true
 update(r=>{r.review=true;r[field]=(Number(r[field])||0)+1})
}
function tryMove(m){
 if(stage!=='solve')return
 choice=null
 if(task.correct(m))finish(m)
 else{
  needPractice('misses')
  feedback=task.feedback(m)
 }
 draw()
}
function pick(i){
 if(stage!=='solve')return
 const {state,g,moves}=task
 const m=moves.find(([a,d])=>d===i&&(g.stones||a===choice))
 if(m)return tryMove(m)
 if(g.stones)feedback=state.b[i]?'这里已有棋子。':'这个位置不能落子。'
 else if(state.b[i]*state.t>0){
  choice=choice===i?null:i
  feedback=choice!==null&&!moves.some(m=>m[0]===i)?'这枚棋子暂时不能动。':''
 }else feedback=choice===null?'请先选一枚己方棋子。':'这枚棋子不能走到这里。'
 draw()
}
function board(){
 const frame=lines?.[line][step]||{state:task.state}
 const mark=!lines&&tip===2?task.answer.slice(0,1):null
 const el=q('board')
 if(task.g.stones)el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
 paint(q('board'),k,task.g,frame.state,{
  flip,tip:mark,selected:choice,last:frame.move,
  targets:task.moves.filter(m=>m[0]===choice).map(m=>m[1])
 },pick,(a,d)=>{
  const move=task.moves.find(m=>m[0]===a&&m[1]===d)
  if(move)tryMove(move)
 })
 if(frame.move?.[0]>=0){
  const [[x,y],[u,v]]=frame.move.map(i=>{
   const style=el.querySelector('[data-i="'+i+'"]').style
   return [parseFloat(style.left),parseFloat(style.top)]
  })
  const len=Math.hypot(u-x,v-y),dx=(u-x)/len,dy=(v-y)/len
  const arrow=1.8,tipX=u-dx*3.5,tipY=v-dy*3.5
  el.insertAdjacentHTML('beforeend','<svg viewBox="0 0 100 100" aria-hidden="true" class="lessonArrow" preserveAspectRatio="none"><path d="M'+x+' '+y+' L'+tipX+' '+tipY+' m'+(-dx*arrow-dy*arrow)+' '+(-dy*arrow+dx*arrow)+' L'+tipX+' '+tipY+' l'+(-dx*arrow+dy*arrow)+' '+(-dy*arrow-dx*arrow)+'"/></svg>')
 }
 const side=task.g.names[task.state.t===1?0:1]
 q('north').innerHTML='<b>'+name(k)+'　·　'+side+'先行</b>'+button('flip','翻转 ⇅')
 on('flip',()=>{flip=!flip;board()})
 q('south').innerHTML='<small>'+task.source+'</small><b>'+(lines?(step?frame.label:'初始局面'):task.g.stones?'点交叉点落子':'点选或拖动棋子')+'</b>'
}
function progress(){
 q('date').textContent=day===today?'今日训练　'+today.slice(5).replace('-',' / '):day+'　历史重练'
 q('score').textContent='今日 '+done()+' / 4'
 q('subjects').innerHTML=subjects.map((t,i)=>'<button data-subject="'+t+'" aria-pressed="'+(t===k&&day===today)+'"><span>'+(read(today,t).won?'✓':'0'+(i+1))+'</span>'+titleNames[i]+'</button>').join('')
 q('subjects').querySelectorAll('button').forEach(b=>b.onclick=()=>start(b.dataset.subject))
 q('mistakes').textContent='错题本'+(missed().length?' '+missed().length:'')
 const daysOfWeek=Array.from({length:7},(_,i)=>prior(6-i))
 let streak=0,i=done()===4?0:1
 while(done(prior(i++))===4)streak++
 const total=daysOfWeek.reduce((n,d)=>n+done(d),0)
 q('week').innerHTML='<div class="spread"><b>最近 7 天</b><small>完成 '+total+' 题　·　连续全通 '+streak+' 天</small></div><div class="calendar">'+daysOfWeek.map(d=>'<button data-day="'+d+'" aria-label="'+d+' 完成 '+done(d)+' 题">'+
 '<span>'+Array.from({length:4},(_,j)=>'<i class="'+(done(d)>j?'filled':'')+'"></i>').join('')+'</span>'+(d===today?'今天':Number(d.slice(-2))+' 日')+'</button>').join('')+'</div>'
 q('week').querySelectorAll('button').forEach(b=>b.onclick=()=>showDay(b.dataset.day))
}
function draw(){
 progress();board()
 const r=read(),solving=stage==='solve'
 const msg=feedback||(tip?task.tips[tip-1]:'')
 const badge=solving?(reviewMode?'独立重练':'关键一步'):stage==='demo'?'答案示范':r.review?'已完成 · 建议重练':r.first?'首次独立答对':'重练通过'
 let html='<div class="kicker">'+badge+'</div><h2>'+task.title+'</h2>'
 html+='<p>'+task.prompt+'</p>'
 if(msg)html+='<div class="response '+(solving&&feedback?'retry':'')+'">'+msg+'</div>'
 if(solving){
  html+='<div class="row wrap actions">'+(tip<2?button('guide',tip?'进一步提示':'给我提示'):'')+button('show','看答案')+button('skip','换一题')+'</div>'
 }else{
  if(lines.length>1)html+='<div class="row wrap compare">'+lines.map((l,j)=>button('candidate'+j,['首选','次选','备选'][j]+' '+l[1].label,line===j?'current':'')).join('')+'</div><small class="lineScore">'+task.compare(line)+'</small>'
  const path=lines[line]
  html+='<div class="row wrap playback">'+(path.length>2?'<div class="track">'+path.map((f,j)=>button('frame'+j,f.label||'原题',j===step?'current':'')).join('')+'</div>':'')+
   button('back',path.length===2?'看原题':'‹ 上一步')+'<span class="stepCount">'+step+' / '+(path.length-1)+'</span>'+button('forward',path.length===2?'看答案':'下一步 ›')+'</div>'
  if(done()===4&&day===today)html+='<div class="dayDone"><b>今日四棋已完成</b><span>首次独立答对 '+subjects.filter(t=>read(today,t).first).length+' / 4</span></div>'
  html+='<div class="row wrap actions">'+button('retry',stage==='demo'||r.review?'独立重练':'再来一次',stage==='demo'||r.review?'primary':'')+
   (reviewMode&&missed().some(x=>x.d!==day||x.t!==k)?button('nextMistake','继续错题'):'')+(remaining()&&stage!=='demo'?button('next','下一题 →','primary'):button('recap',stage==='demo'?'返回今日训练':'查看今日成绩'))+'</div>'
 }
 q('lesson').innerHTML=html
 on('guide',()=>{needPractice('hints');tip++;feedback='';draw()})
 on('show',()=>{needPractice('shows');finish(task.answer,false,true);draw()})
 on('skip',()=>{const rest=subjects.slice(subjects.indexOf(k)+1).concat(subjects.slice(0,subjects.indexOf(k)));start(rest.find(t=>!read(today,t).won)||rest[0])})
 on('retry',()=>start(k,day,true))
 on('next',()=>start(remaining()||subjects[0]))
 on('nextMistake',()=>{const a=missed().find(x=>x.d!==day||x.t!==k)||missed()[0];if(a)start(a.t,a.d,true)})
 on('recap',()=>stage==='demo'?start(remaining()||k):showDay(today))
 if(lines){
  lines.forEach((l,i)=>on('candidate'+i,()=>{line=i;step=1;draw()}))
  lines[line].forEach((f,i)=>on('frame'+i,()=>{step=i;draw()}))
  on('back',()=>{step--;draw()});on('forward',()=>{step++;draw()})
  q('back').disabled=!step;q('forward').disabled=step===lines[line].length-1
 }
}
function dialog(title,html){
 q('sheetTitle').textContent=title;q('details').innerHTML=html
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
function list(title,items,head=''){
 dialog(title,head+(items.length?items.map(({d,t,r},i)=>'<div class="exercise"><div><b>'+name(t)+'</b>　'+(d===today?'今天':d)+'<small>'+(r.won?r.first?'首次独立答对':r.review?'已完成 · 待重练':'重练通过':'未完成')+'　失误 '+(Number(r.misses)||0)+'　提示 '+(Number(r.hints)||0)+'</small></div>'+button('practice'+i,r.won||r.review?'重练':'开始')+'</div>').join(''):'<p>暂无错题。答错、使用提示或查看答案后，题目会自动收进这里。</p>'))
 items.forEach(({d,t},i)=>on('practice'+i,()=>start(t,d,true)))
}
function showDay(d){
 if(d!==today&&!subjects.some(t=>read(d,t).id!=null))return dialog(d+' 训练记录','<p>这天没有练习记录。</p>')
 list(d===today?'今日成绩':d+' 训练记录',subjects.filter(t=>d===today||read(d,t).id!=null).map(t=>({t,d,r:read(d,t)})),'<p>完成 '+done(d)+' / 4　·　首次独立答对 '+subjects.filter(t=>read(d,t).first).length+' 题</p>')
}
on('mistakes',()=>list('错题本',missed(),'<p>不看提示独立答对，题目就会移出错题本。首次成绩保留。</p>'))
on('report',()=>{
 const items=entries().filter(x=>x.d>=prior(6))
 const stats=subjects.map(t=>{
  const attempts=items.filter(x=>x.t===t),n=attempts.filter(x=>x.r.first).length
  const left=attempts.filter(x=>x.r.review)
  return '<div class="exercise"><div><b>'+name(t)+'</b><small>首次独立答对 '+n+' / '+attempts.length+'　待重练 '+left.length+' 题</small></div>'+button('focus'+t,left.length?'重练':'今日题')+'</div>'
 }).join('')
 dialog('近 7 天训练周报','<p>每天四道题。未用提示、未看答案且首次答对，才算首次独立答对。数字按尝试过的题目统计。</p>'+stats)
 subjects.forEach(t=>on('focus'+t,()=>{const a=items.find(x=>x.t===t&&x.r.review);start(t,a?.d||today,!!a)}))
})
on('close',()=>q('sheet').close())
document.addEventListener('keydown',e=>{
 if(q('sheet').open)return
 if(e.key==='Escape'){choice=null;board()}
 if(lines&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();q(e.key==='ArrowLeft'?'back':'forward').click()}
})
window.addEventListener('storage',e=>{if(e.key==='tempo.'+historyKey){days=load();progress()}})
function checkDate(){
 if(dayKey(new Date())===today||q('fresh'))return
 q('local').innerHTML='新一天的题目已更新。'+button('fresh','开始今日训练')
 on('fresh',()=>location.replace('daily.html'))
}
document.addEventListener('visibilitychange',checkDate)
setInterval(checkDate,60000)
const wanted=route.searchParams.get('day')
const initial=subjects.includes(first)?first:remaining()||subjects[0]
start(initial,wanted&&/^\d{4}-\d\d-\d\d$/.test(wanted)&&read(wanted,initial).id!=null?wanted:today)
