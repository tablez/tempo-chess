import {grids,topics,lesson,grade,openRound} from './sudoku-drill.js?rev=zc38'
import sdk from './sudoku.js?rev=zc38'
import {coord,peers} from './logic-hints.js?rev=zc38'
const q=id=>document.getElementById(id)
const text=(id,v)=>q(id).textContent=v
const bind=(id,f)=>{if(q(id))q(id).onclick=f}
const btn=(id,title,cls='')=>'<button id="'+id+'" class="'+cls+'">'+title+'</button>'
const url=new URL(location.href)
const prefix='tempo.sudokuStudy.v1.',lastKey=prefix+'last'
const ids=grids.map((_,i)=>i)
const valid=i=>Number.isInteger(i)&&i>=0&&i<ids.length
const fresh=()=>({stage:0,picks:[],misses:0,help:false,ok:false,record:0,attempts:0})
let zoom=false,inspect=-1,id,game,row,review=-1,focus=0,feedback='',wrong=[],cue=false,raw,readOnly=false
const notify=message=>{q('warning').hidden=!message;text('warning',message)}
function theme(){
 try{
  const read=k=>JSON.parse(localStorage.getItem('tempo.'+k))
  const c=read('roomStyle')?.palette||read('settings')?.colors?.slice(0,4)
  if(!Array.isArray(c)||c.length!==4||!c.every(x=>/^#[0-9a-f]{6}$/i.test(x)))return
  const root=document.documentElement.style
  const light=x=>x.slice(1).match(/../g).reduce((v,s,i)=>v+parseInt(s,16)*[.3,.59,.11][i],0)>148
  c.forEach((x,i)=>root.setProperty('--'+['bg','panel','text','accent'][i],x))
  root.setProperty('--ink',light(c[3])?'#162b23':'white')
  root.colorScheme=light(c[0])?'light':'dark'
 }catch{}
}
function save(){
 if(readOnly)return
 try{
  const key=prefix+id
  if(localStorage.getItem(key)!==raw){
   enter(id);notify('另一页更新了本题，已载入最新进度。');return
  }
  const data=JSON.stringify(row)
  localStorage.setItem(key,data);raw=data;notify('')
 }catch{notify('本机暂时无法保存。可以继续练习，离开后本次进度可能丢失。')}
}
function status(i){
 let r
 try{r=i===id?row:JSON.parse(localStorage.getItem(prefix+i))}catch{return 'unknown'}
 if(!r)return ''
 if(r.record===1||r.misses||r.help)return 'again'
 if(r.record===2)return 'master'
 return r.stage||r.picks?.length?'pending':''
}
const completed=()=>row.ok&&row.stage===game.tasks.length-1
const index=()=>review>=0?review:row.stage
const task=()=>game.tasks[index()]
function clear(){zoom=false;inspect=-1;feedback='';wrong=[];cue=false;focus=0}
function enter(next,fromStorage=false){
 if(!valid(next))next=0
 id=next;game=lesson(id);review=-1;clear();readOnly=false;raw=null;row=fresh();notify('')
 try{
  raw=localStorage.getItem(prefix+id)
  if(raw!==null){
   const s=JSON.parse(raw),t=game.tasks[s.stage]
   if(!Number.isInteger(s.stage)||!t||![0,1,2].includes(s.record)||typeof s.ok!=='boolean'||typeof s.help!=='boolean'||
    ![s.misses,s.attempts].every(v=>Number.isSafeInteger(v)&&v>=0)||!Array.isArray(s.picks)||
    s.picks.length>(['place','digit'].includes(t.kind)?1:9)||new Set(s.picks).size!==s.picks.length||s.picks.some(i=>!Number.isInteger(i)||
     (t.kind==='digit'?i<1||i>9:!t.zone.includes(i)||game.b[i]))||
    s.ok&&!grade(game,s.stage,s.picks).correct)throw Error()
   row=s
  }
 }catch{readOnly=true;notify('本题记录无法读取，已保留旧数据。可以临时练习或换题。')}
 if(!fromStorage)try{localStorage.setItem(lastKey,String(id))}catch{}
 url.searchParams.set('q',id+1);history.replaceState(null,'',url)
 paint()
}
function changed(){save();paint()}
function choose(value){
 if(row.ok||review>=0)return
 const t=task()
 if(t.kind==='digit'){
  row.picks=row.picks.includes(value)?[]:[value]
 }else{
  if(game.b[value]){
   focus=focus===game.b[value]?0:game.b[value];paint();return
  }
  if(!t.zone.includes(value)){feedback='请在本步标出的范围内作答。';paint();return}
  if(row.picks.includes(value))row.picks=row.picks.filter(i=>i!==value)
  else if(t.kind==='place')row.picks=[value]
  else row.picks.push(value)
 }
 wrong=[];feedback='';cue=false;focus=0;changed()
}
function check(){
 if(row.ok||review>=0)return
 const result=grade(game,row.stage,row.picks)
 feedback=result.message;wrong=result.wrong||[]
 if(result.miss)row.misses++
 if(result.correct){
  row.ok=true;cue=false;focus=0;zoom=false
  if(completed()){row.record=row.misses||row.help?1:2;row.attempts++}
 }
 changed()
}
function reset(){
 const {record,attempts}=row
 row={...fresh(),record:row.misses||row.help?1:record,attempts}
 review=-1;clear();changed()
}
function showHint(){
 const t=task()
 if(cue){row.picks=t.answer.slice();feedback='已示范这一步，点确认查看依据。';cue=false}
 else{cue=true;feedback=t.hint}
 row.help=true;zoom=false;wrong=[];focus=0;changed()
}
function renderBoard(t,ok){
 const explain=ok||cue
 const digit=focus||(t.kind==='digit'?(ok?t.answer[0]:row.picks[0]):(explain||t.kind==='place')&&t.values.length===1?t.values[0]:0)
 const notes=t.kind==='digit'&&!ok&&!cue?game.b.map(()=>[]):t.kind==='place'&&!ok&&!cue&&!index()?game.b.map(()=>[]):t.notes
 const s={b:game.b.slice(),fixed:game.b.map(Boolean),notes}
 if(ok&&index()===game.tasks.length-1)s.b[game.i]=game.digit
 q('grid').innerHTML=sdk.view(s,{digit}).html
 const nodes=q('grid').children
 const canZoom=t.zone.length===9&&(t.kind!=='place'||ok||cue||index()>0)
 q('magnify').hidden=!canZoom
 const enlarged=canZoom&&zoom
 q('magnify').setAttribute('aria-pressed',String(enlarged))
 text('magnify',enlarged?'看全盘':'放大')
 q('grid').parentElement.classList.toggle('zoom',enlarged)
 if(enlarged){
  for(const tile of nodes)if(!t.zone.includes(+tile.dataset.i))tile.hidden=true
  for(const i of t.zone)nodes[i].dataset.coord=coord(i)
 }
 function mark(cells,kind){for(const i of cells)nodes[i]?.classList.add(kind)}
 const selected=t.kind==='digit'?[]:ok?t.answer:row.picks
 mark(t.zone,'scope')
 mark(t.source,'basis')
 if(ok&&t.proof)mark(t.proof,'evidence')
 if(ok)mark(t.kind==='digit'?[game.i]:t.answer,'accepted')
 else{
  mark(selected,'picked')
  mark(t.kind==='digit'?peers[game.i].filter(j=>game.b[j]===wrong[0]):wrong,'mistake')
 }
 if(ok&&inspect>=0){
  mark([inspect],'inspected')
  const target=t.kind==='digit'?game.digit:t.values[0]
  mark(peers[inspect].filter(j=>game.b[j]===target),'witness')
 }
 const chosen=inspect>=0?inspect:selected.at(-1)??t.source[0]
 document.querySelectorAll('.numberAxis span').forEach((el,i)=>el.classList.toggle('active',chosen!==undefined&&(i<9?i===chosen%9:i-9===Math.floor(chosen/9))))
 for(const i of t.zone){
  if(s.b[i])continue
  const tile=nodes[i]
  tile.setAttribute('aria-pressed',String(selected.includes(i)))
  if(notes[i].length)tile.setAttribute('aria-label',coord(i)+' 候选 '+notes[i].join('、'))
  for(const d of t.values)if(notes[i].includes(d)){
   if(ok&&t.kind==='exclude'&&t.answer.includes(i))tile.querySelectorAll('i')[d-1].classList.add('cut')
   else if(explain&&t.values.length>1)tile.querySelectorAll('i')[d-1].classList.add('hit')
  }
 }
}
function explainCell(t,i){
 const pos=coord(i),digits=t.kind==='digit'?[game.digit]:t.values
 if(game.b[i])return pos+' 已有 '+game.b[i]+'。已高亮全盘同数。'
 if(t.kind==='exclude'&&t.answer.includes(i))return pos+' 原有候选 '+t.notes[i].join('、')+'，排除后还剩 '+t.notes[i].filter(v=>!digits.includes(v)).join('、')+'。'
 if(t.kind==='digit'?game.i===i:t.answer.includes(i))return t.detail
 const hits=peers[i].filter(j=>game.b[j]===digits[0])
 if(hits.length&&digits.length===1)return pos+' 不能填 '+digits[0]+'，因为 '+hits.map(coord).join('、')+' 已有这个数。'
 return pos+' 本步开始时的候选为 '+t.notes[i].join('、')+'。'
}
function paint(){
 const t=task(),ok=review>=0||row.ok,done=completed(),stage=index(),final=stage===game.tasks.length-1
 const list=ids.map(status),achieved=list.filter(x=>x==='master').length
 text('headingCount','独立完成 '+achieved+' / 60')
 text('weak','重练 '+list.filter(x=>x==='again').length)
 q('topic').value=Math.floor(id/10)
 text('position',(id%10+1)+' / 10')
 q('bar').innerHTML=list.slice(id-id%10,id-id%10+10).map((s,i)=>'<i class="'+s+(i===id%10?' current':'')+'"></i>').join('')
 renderBoard(t,ok)
 const title=done&&final?(row.record===2?'✓ 独立完成':'✓ 练习完成'):ok?'✓ '+t.title:t.title
 const count=game.tasks.length>1?'第 '+(stage+1)+' / '+game.tasks.length+' 步':t.kind==='digit'?'选数字':'点空格'
 q('question').innerHTML='<div><b>'+title+'</b><small>'+count+'</small></div><p>'+(ok?t.detail:t.ask)+'</p>'
 q('digits').hidden=ok||t.kind!=='digit'
 q('digits').innerHTML=q('digits').hidden?'':Array.from({length:9},(_,i)=>'<button data-number="'+(i+1)+'" aria-pressed="'+row.picks.includes(i+1)+'">'+(i+1)+'</button>').join('')
 if(wrong.length&&t.kind==='digit')q('digits').querySelector('[aria-pressed=true]')?.classList.add('mistake')
 q('actions').innerHTML=review>=0?btn('reviewDone','回到当前')+btn('reviewNext','下一步','primary'):
  done?btn('play','继续整盘')+btn('next','下一题','primary'):
  ok?btn('continue','继续推理 →','primary'):
  btn('help',cue?'看示范':'提示')+btn('resetPick','清空')+btn('check','确认'+(row.picks.length&&t.kind!=='digit'?' · '+row.picks.length:' '),'primary')
 const intro=zoom&&!ok?'仅显示本步范围内的 9 格，按坐标排列。':ok&&inspect>=0?explainCell(t,inspect):review>=0?'回看推理，点格子查看本步依据。':done?'继续整盘会保留原局，练习题从刚填的一步开始，计一次提示。':ok?'点任意格查看依据，再继续推理。':t.kind==='digit'?'点数字高亮同数，再点一次撤回。':t.kind==='place'?'点空格选择，再点一次撤回。':'可多选，点第二次撤回。'
 text('feedback',feedback&&!ok?feedback:intro)
 q('feedback').className=wrong.length?'bad':ok?'good':''
 q('subactions').innerHTML=(stage>0?btn('reviewPrev','回看上一步'):'')+(done||row.misses||row.help?btn('again','重练本题'):'')+'<small>'+(row.help?'已用提示':'未用提示')+' · 答错 '+row.misses+' 次</small>'
 text('guide',done?(row.record===2?'本次未用提示，一次答对了所有步骤。':'已加入重练。下次不看提示、全部一次答对，就能移出。'):'按 Enter 确认，数字键选数。点已知数可对照同数。')
 bind('check',check);bind('help',showHint)
 bind('resetPick',()=>{row.picks=[];clear();changed()})
 bind('continue',()=>{row.ok=false;row.stage++;row.picks=[];clear();changed()})
 bind('again',reset)
 bind('next',()=>enter((id+1)%60))
 bind('play',()=>{
  try{openRound(id);location.assign('./?play=sudoku&v=zc38')}
  catch(e){notify('无法进入整盘，原局已保留。'+(e.message.includes('空间')?'请检查本机空间。':'请先检查进度中心。'))}
 })
 bind('reviewPrev',()=>{review=stage-1;clear();paint()})
 bind('reviewDone',()=>{review=-1;clear();paint()})
 bind('reviewNext',()=>{review=stage+1===row.stage?-1:stage+1;clear();paint()})
}
function atlas(weak){
 const list=ids.map(status),total=list.filter(s=>s==='again').length
 text('mapTitle',weak?'需要重练':'全部题目')
 text('summary',weak?(total?'重新独立通过以下 '+total+' 题。':'还没有需要重练的题目。'):list.filter(s=>s==='master').length+' 题独立完成 · '+total+' 题需要重练')
 q('tiles').innerHTML=topics.map((name,j)=>{
  const cells=ids.slice(j*10,j*10+10).filter(i=>!weak||list[i]==='again')
  if(!cells.length)return ''
  return '<div><b>'+name+'</b><small>'+(weak?cells.length+' 题待练':cells.filter(i=>list[i]==='master').length+' / 10')+'</small></div><section>'+cells.map(i=>'<button data-q="'+i+'" class="'+list[i]+'" aria-label="'+name+' 第 '+(i%10+1)+' 题">'+(i%10+1)+'</button>').join('')+'</section>'
 }).join('')
 q('atlas').showModal();q('atlas').scrollTop=0
}
theme()
q('topic').innerHTML=topics.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')
for(const [axis,chars] of [['columns','123456789'],['rows','ABCDEFGHI']])q(axis).innerHTML=Array.from(chars,v=>'<span>'+v+'</span>').join('')
bind('magnify',()=>{zoom=!zoom;paint()})
bind('previous',()=>enter((id+59)%60));bind('skip',()=>enter((id+1)%60))
q('topic').onchange=e=>enter(10*Number(e.target.value))
bind('browse',()=>atlas(false));bind('weak',()=>atlas(true));bind('closeMap',()=>q('atlas').close())
q('tiles').onclick=e=>{const b=e.target.closest('[data-q]');if(b){q('atlas').close();enter(+b.dataset.q)}}
q('digits').onclick=e=>{const b=e.target.closest('[data-number]');if(b)choose(+b.dataset.number)}
q('grid').onclick=e=>{
 const cell=e.target.closest('[data-i]')
 if(!cell)return
 const i=Number(cell.dataset.i)
 if(review>=0||row.ok){
  inspect=inspect===i?-1:i;focus=game.b[inspect]||0;paint();return
 }
 if(task().kind==='digit'){if(game.b[i]){focus=focus===game.b[i]?0:game.b[i];paint()}return}
 choose(i)
}
document.addEventListener('keydown',e=>{
 if(q('atlas').open||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return
 if(e.key==='Enter'&&!e.repeat&&!e.target.closest('button')){e.preventDefault();(q('check')||q('continue'))?.click()}
 if(/^[1-9]$/.test(e.key)&&!row.ok&&review<0&&task().kind==='digit')choose(+e.key)
})
window.addEventListener('storage',e=>{if(e.key===prefix+id||!e.key)enter(id,true)})
window.addEventListener('pageshow',e=>{if(e.persisted)enter(id,true)})
let start
try{start=Number(localStorage.getItem(lastKey))}catch{}
enter(url.searchParams.has('q')?Number(url.searchParams.get('q'))-1:start)
q('work').hidden=false;q('loading').hidden=true
