import {learnPlan} from './learning-pack.js?rev=zc31'
import {cards,kinds} from './sprint-deck.js?rev=zc30'
import {sets} from './tactic-set.js?rev=zc25'
import {name} from './hall-data.js?rev=zc18'
const starterKinds=['flight','star','jungle']
const statuses=['未开始','已跟练','独立通过','待重练']
const status=(r,tactic)=>r?.review?3:r?.clean?2:(tactic?r?.wins:r?.help)?1:0
const mark=(state,label,href,text)=>'<a class="tile state'+state+'" href="'+href+'" aria-label="'+label+' · '+statuses[state]+'" title="'+label+' · '+statuses[state]+'">'+text+'</a>'
const strip=(heading,items,id,go)=>{
 const mastered=items.filter(x=>x.state===2||x.passed).length
 const first=items.find(x=>x.state===3)||items.find(x=>x.state!==2)||items[0]
 return '<div class="journey"><div class="spread"><b>'+heading+'</b><small>独立 '+mastered+' / '+items.length+'</small></div>'+
  '<div class="tiles" id="'+id+'">'+items.map(x=>mark(x.state,x.title,x.href,x.chip)).join('')+'</div>'+
  '<a class="suggest" href="'+first.href+'">'+(first.state===3?'重练':first.state===2?'再练':go)+' · '+first.title+' ↗</a></div>'
}
function sideCourse(game,get){
 const data=get('starter-'+game)
 const {lessons,weak,tests,attempt}=data||{lessons:[0,0,0,0,0,0],weak:[],tests:[],attempt:[]}
 const href='starter.html?rev=zc31&game='+game
 const best=Math.max(0,...tests.map(a=>a.reduce((s,v)=>s+v,0)))
 const items=lessons.map((n,i)=>({state:weak.includes(i)?3:n,passed:n===2,href:href+'&unit='+i,title:'第 '+(i+1)+' 课',chip:i+1}))
 return '<div class="miniCourse">'+strip(name(game),items,'course-'+game,'练习')+
  '<div class="spread"><a href="'+href+'&view=exam">'+(attempt.length?'续考 '+(attempt.length+1)+'/6':'六题小考')+'</a>'+
  '<a href="'+href+'&view=records">'+(tests.length?'最高 '+best+' / 6':'学习记录')+' ↗</a></div></div>'
}
export function summary(k){
 const errors=[],offset=kinds.indexOf(k)
 function get(id){
  try{return learnPlan(id).local}
  catch{errors.push(id.startsWith('starter-')?name(id.split('-')[1])+'教程':id.startsWith('compose-')?'自摆局面':id==='sprint'?'限手挑战':'连招实训')}
 }
 const sprint=get('sprint')?.rows||{},tactic=get('tactic')?.rows||{},book=get('compose-'+k)
 const stages=cards.flatMap((c,i)=>c.k===k?[{mode:'sprint',n:i,title:c.title,chip:c.index+1,state:status(sprint[i]),passed:!!sprint[i]?.clean,
  href:'sprint.html?rev=zc31&stage='+i,detail:c.limit+' 步内达标',type:4}]:[])
 const routes=sets[k].flatMap((c,j)=>[0,1].map(t=>{
  const i=offset*6+2*j+t,chip=(j+1)+(t?'B':'A')
  return {mode:'tactic',n:i,title:c.title+' '+chip,state:status(tactic[i],true),chip,href:'tactic.html?rev=zc31&route='+i,detail:'防守 '+(t?'B':'A'),type:5}
 }))
 const todo=stages.concat(routes).filter(v=>v.state===3)
 const saved=book?.items.length||0,editor='compose.html?rev=zc31&game='+k
 const extra=starterKinds.map(g=>sideCourse(g,get)).join('')

 const html='<section class="learning box"><div class="spread learnTitle"><h2>训练地图</h2><div class="key">'+
  ['待练','跟练','通过','重练'].map((t,i)=>'<span><i class="state'+i+'"></i>'+t+'</span>').join('')+'</div></div>'+
  '<div class="learnGrid">'+strip('限手挑战',stages,'sprints','挑战')+strip('连招实训',routes,'tactics','练习')+
  '<div class="shelf"><div class="spread"><b>自摆局面</b><small>'+saved+' 个收藏</small></div>'+
  '<a class="suggest" href="'+editor+'&shelf=1">'+(saved?'查看收藏 ↗':'打开局面库 ↗')+'</a>'+
  '<a class="draft" href="'+editor+'">'+(book?'继续摆局 · '+book.draft.p.b.filter(Boolean).length+' 子':'从棋盘开始')+' ↗</a></div></div>'+
  '<div id="trainingSet" hidden></div><details id="casual"><summary>休闲棋新手教程 <span>飞行棋、跳棋、斗兽棋</span></summary><div class="learnGrid">'+extra+'</div></details></section>'
 return {errors,html,todo}
}
