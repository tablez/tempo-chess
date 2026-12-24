import {setMode,setTurn,setControls} from './review-set.js?rev=zc31'
import {sets,subjects} from './tactic-set.js?rev=zc25'
import {lesson} from './tactic-model.js?rev=zc25'
import {paint} from './grid.js?rev=zc12'

const q=id=>document.getElementById(id)
const btn=(id,title,c='')=>'<button class="'+c+'" id="'+id+'">'+title+'</button>'
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const name=k=>Tempo.catalog[k][0]
const ids=Array.from({length:24},(_,i)=>i)
const game=i=>subjects[Math.floor(i/6)]
const duo=i=>i%2?'B':'A'
const key='tactic.v1',tab='tempo.tactic.turn.'
const flag=i=>book.rows[i]||{}
const passed=i=>flag(i).clean&&!flag(i).review
const count=k=>ids.filter(i=>(!k||game(i)===k)&&passed(i)).length
const weak=()=>ids.filter(i=>flag(i).review)
let book={rows:{}},warning='',tabWarning='',timer
let num,k,card,lab,turn,frame,wrong,escape,used,hint,focus,historyList,flip=false,selected=null,info=''
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
function read(){
 if(warning)return
 const data=Tempo.get(key,null)
 if(Tempo.raw(key)===null){book={rows:{}};return}
 if(object(data)&&object(data.rows)&&ids.includes(data.last)&&Object.entries(data.rows).every(([i,r])=>ids.includes(+i)&&object(r)&&
  ['clean','review'].every(a=>typeof r[a]==='boolean')&&['wins','errors','tips'].every(a=>Number.isSafeInteger(r[a])&&r[a]>=0))){
  book=data;return
 }
 warning='进度格式异常，原数据已保留。本次练习仅在当前页面计数。'
}
function update(event){
 read()
 book.last=num
 const r=book.rows[num]??={clean:false,review:false,wins:0,errors:0,tips:0}
 if(event==='win'){
  r.wins++
  if(!used){r.clean=true;r.review=false}
 }else if(event){r[event]++;r.review=true}
 if(!warning&&!Tempo.put(key,book))warning='未能保存进度。请检查本机存储空间。'
}
function save(){
 try{sessionStorage.setItem(setTurn(tab+num),JSON.stringify({moves:historyList.map(x=>x.m),used,hint}))}
 catch{tabWarning='本次局面无法在刷新后恢复。'}
}
const won=()=>historyList.at(-1)?.won
function advance(row){
 historyList.push(row)
 if(!row.won)turn=lab.stage(row.next,historyList.length)
}
function openLesson(n,resume=true){
 clearTimeout(timer)
 num=n;k=game(n)
 const suffix=setMode(k,'tactic',n)
 lab=lesson(k,(n%6)>>1,n%2,Chess)
 card=lab.card;turn=lab.initial
 hint=0;wrong=null;escape=false;used=false;focus=null;info='';frame=null;selected=null;historyList=[]
 if(resume){
  try{
   const saved=JSON.parse(sessionStorage.getItem(setTurn(tab+n)))
   if(saved&&Array.isArray(saved.moves)&&saved.moves.length<=lab.limit&&typeof saved.used==='boolean'&&[0,1,2].includes(saved.hint)){
    for(const m of saved.moves){
     const row=Array.isArray(m)&&turn.judge(m)
     if(won()||!row||(!row.won&&!row.reply))throw Error()
     advance(row)
    }
    hint=saved.hint;used=saved.used||!!hint
   }
  }catch{turn=lab.initial;historyList=[];info='上次局面无法恢复，已回到本关起点。'}
 }
 update();save()
 history.replaceState(null,'','?rev=zc31&route='+n+suffix)
 q('sheet').close()
 q('basic').href=q('school').href='path.html?rev=zc25&game='+k
 q('title').textContent=card.title
 q('goal').textContent=card.goal
 q('number').textContent='连招实训 · 第 '+(lab.id+1)+' 关'
 render()
 window.scrollTo(0,0)
}
function attempt(row){
 selected=null;hint=0;info=''
 if(row.why){
  used=true;wrong=row;escape=false;update('errors');save();render();return
 }
 advance(row)
 if(row.won)update('win')
 else frame=row
 save();render()
 if(frame)timer=setTimeout(()=>{frame=null;render()},matchMedia('(prefers-reduced-motion: reduce)').matches?300:740)
}
function pick(a,d){
 if(frame||won()||wrong||focus!==null)return
 const {s}=turn,g=lab.g
 const row=turn.judge([g.stones?-1:a,d])
 if(row)return attempt(row)
 if(g.stones)info=s.b[d]?'这里已有棋子，请换个空点。':'这步不合法，检查自杀和重复局面。'
 else if(s.b[d]>0){
  selected=selected===d?null:d
  info=selected!==null&&!turn.moves.some(x=>x.m[0]===d)?'这枚棋子没有合法走法。':''
 }else if(a===null)info='先选己方棋子，再点目标格。'
 else if(k==='xiang'&&s.b[a]===4)info='检查日字方向和马腿。'
 else info='这步不合法，请检查走法和将帅安全。'
 board();comment()
}
function timeline(){
 const frames=[{s:lab.initial.s,label:'起点',text:card.goal}]
 historyList.forEach((row,j)=>{
  frames.push({s:row.after,m:row.m,label:row.label,text:card.notes[j]})
  if(row.reply)frames.push({s:row.next,m:row.reply.m,label:row.reply.label,text:'对手应 '+row.reply.label+'。'+(won()?card.tips[j+1]:card.notes[j])})
 })
 return frames
}
function board(){
 const {g}=lab,frames=timeline(),past=frames[focus]
 const moment=past||(wrong?escape?{s:wrong.escape,m:wrong.example.m}:{s:wrong.after,m:wrong.m}:frame?{s:frame.after,m:frame.m}:frames.at(-1))
 const locked=!!(won()||frame||past||wrong)
 const tip=!locked&&hint===2?turn.guide().m:null
 const targets=selected===null?[]:turn.moves.filter(x=>x.m[0]===selected).map(x=>x.m[1])
 paint(q('board'),k,g,moment.s,{selected,targets,flip,last:moment.m,tip},d=>pick(selected,d),pick)
 q('board').classList.toggle('locked',locked)
 q('turn').textContent=past?'回看 · '+past.label:wrong?(escape?'对手可应 '+wrong.example.label:'尝试 · '+wrong.label):frame?g.names[1]+'应手中…':won()?'目标达成 · '+frames.at(-1).label:g.names[0]+'走 · 第 '+(turn.step+1)+' 步'
 q('legend').textContent=tip?'蓝圈为示范走法':past?'回看不改变进度':wrong?'可退回这一步再试':frame?'已走 '+frame.label:historyList.length?(won()?'本关共 '+(frames.length-1)+' 手':'对手走了 '+frames.at(-1).label):(g.stones?'点击交叉点落子':'点击或拖动棋子')
 q('round').textContent='防守 '+duo(num)+' · '+(used?'练习':'独立挑战')
}
function comment(){
 let title,body,actions='',kind=''
 const restart=btn('restart','从头挑战'),retry=btn('again','重试这步','primary')
 if(focus!==null){
  const f=timeline()
  title='第 '+focus+' 手 · '+f[focus].label
  body=f[focus].text
  actions=(focus?btn('prev','上一手'):'')+(focus<f.length-1?btn('forward','下一手'):'')+btn('resume','回到当前','primary')
 }else if(wrong){
  kind='wrong';title=escape?'对手的应对':'这步没有达到目标'
  body=wrong.why
  actions=retry+(wrong.example?btn('counter',escape?'看我的走法':'看对手应手'):'')+restart
 }else if(frame){
  title='这步成立 · '+frame.label;body=card.notes[historyList.length-1]
  actions=btn('skip','立即应手','primary')
 }else if(won()){
  kind='cert'
  title=used?'练习完成 · 再独立走一遍':count()===24?'全部 24 条防守已独立通过！':passed(num^1)?'两种防守均已掌握':'独立通过 · 防守 '+duo(num)
  const others=weak().filter(i=>i!==num)
  body=card.notes.at(-1)+' '+name(k)+'已掌握 '+count(k)+' / 6。'
  actions=used?btn('restart','独立重练','primary'):count()===24?btn('report','查看成绩','primary'):btn('next',!passed(num^1)?'换种防守':others.length?'重练下一题':'下一关','primary')
  actions+=btn('review','逐手回看')+(used?btn('other','换种防守'):restart)
 }else{
  const prev=historyList.at(-1)
  title=hint===2?'示范 · '+turn.guide().label:hint?'思路提示':prev?'对手应 '+prev.reply.label+'，轮到你了':'看清目标，再走第一步'
  body=info||(hint?card.tips[turn.step]:prev?card.notes[turn.step-1]:'对手会自动应手。连续走对 '+lab.limit+' 步，途中不求助、不走错，即可独立通过。')
  if(hint)kind='amber'
  actions=hint===2?btn('hide','收起示范'):btn('hint',hint?'显示走法':'思路提示','primary')
  actions+=btn('other','换种防守')+restart
 }
 q('comment').className=kind
 q('comment').innerHTML='<strong>'+title+'</strong><p>'+body+'</p>'
 q('actions').innerHTML=actions
 q('memory').textContent=warning||tabWarning
 const fresh=()=>openLesson(num,false)
 on('hint',()=>{if(!hint)update('tips');hint++;used=true;info='';selected=null;save();render()})
 on('hide',()=>{hint=0;info='';save();render()})
 on('again',()=>{wrong=null;escape=false;render()})
 on('counter',()=>{escape=!escape;board();comment()})
 on('skip',()=>{clearTimeout(timer);frame=null;render()})
 on('restart',fresh);on('other',()=>openLesson(num^1))
 on('report',()=>sheet('paths'))
 on('next',()=>{
  const ordered=ids.slice(num+1).concat(ids.slice(0,num))
  const n=!passed(num^1)?num^1:weak()[0]??ordered.find(i=>!passed(i))
  if(n!==undefined)openLesson(n,false);else sheet('paths')
 })
 on('review',()=>look(0));on('prev',()=>look(focus-1));on('forward',()=>look(focus+1));on('resume',()=>look(null))
 setControls(!!won()&&!used)
}
function look(i){
 if(frame)return
 // Viewing a played reply must not reveal hints for an unsolved turn.
 focus=i;selected=null;render()
}
function nav(){
 q('subjects').innerHTML=subjects.map((g,i)=>'<button data-kind="'+i+'" aria-pressed="'+(g===k)+'">'+name(g)+'<span>'+count(g)+'/6</span></button>').join('')
 q('subjects').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
  if(k===subjects[i])return
  openLesson(ids.find(n=>game(n)===subjects[i]&&!passed(n))??i*6)
 })
 q('paths').textContent='选关 '+count()+'/24'
 q('mistakes').textContent='待重练'+(weak().length?' '+weak().length:'')
 q('branches').innerHTML=[num&~1,num|1].map(i=>'<button aria-pressed="'+(num===i)+'" data-n="'+i+'">'+(passed(i)?'✓ ':'')+'防守 '+duo(i)+'</button>').join('')
 q('branches').querySelectorAll('button').forEach(el=>el.onclick=()=>{if(+el.dataset.n!==num)openLesson(+el.dataset.n)})
 const names=lab.id===0&& !lab.g.stones?['双攻','得车']:k==='go'?['追击','打吃','提子']:k==='five'?['冲四','双点','成五']:['逼将','封锁','将死']
 q('ladder').innerHTML=names.slice(-lab.limit).map((x,i)=>'<b class="'+(historyList.length>i?'ok':turn.step===i?'active':'')+'"><em>'+(historyList.length>i?'✓':i+1)+'</em>'+x+'</b>').join('<i></i>')
}
function render(){
 nav();board();comment()
 const f=timeline()
 q('track').textContent=historyList.length+' / '+lab.limit+' 步'
 if(won()&&passed(num)&&passed(num^1)){
  q('track').innerHTML=btn('pair','对照两种防守 ⇄','primary')
  on('pair',compare)
 }
 q('moves').innerHTML=!historyList.length?'<p>走完第一步后，可点棋谱回看。</p>':f.slice(0,frame?-1:undefined).map(({label},i)=>'<button class="'+(i&&i%2===0?'rival':'')+'" aria-pressed="'+(focus===i)+'" '+(frame?'disabled':'')+'>'+label+'</button>').join('')
 q('moves').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>look(i))
}
function compare(){
 const examples=[0,1].map(b=>{
  const trial=lesson(k,lab.id,b,Chess)
  let turn=trial.initial
  const seq=[{s:turn.s,label:'起点'}]
  for(let j=0;j<trial.limit;j++){
   const row=turn.guide()
   seq.push({s:row.after,label:row.label,m:row.m})
   if(row.won)break
   seq.push({s:row.next,label:row.reply.label,m:row.reply.m})
   turn=trial.stage(row.next,j+1)
  }
  return seq
 })
 const fork=examples[0].findIndex((v,i)=>v.label!==examples[1][i].label)
 q('sheetTitle').textContent=card.title+' · 两路对照'
 q('details').innerHTML='<p>教学示范 · 两边从同一局面出发。用下方按钮对照对手的选择和你的下一步。</p><div class="duet">'+
  [0,1].map(b=>'<div><strong>防守 '+duo(b)+'</strong><div inert id="mini'+b+'"></div><b id="move'+b+'"></b></div>').join('')+
  '</div><div id="phases">'+['起点','进攻','应对','结果'].map((label,i)=>btn('phase'+i,label)).join('')+'</div><p id="comparison"></p>'
 const times=[0,fork-1,fork,fork+1]
 function show(j){
  for(let b=0;b<2;b++){
   const f=examples[b][times[j]]
   paint(q('mini'+b),k,lab.g,f.s,{flip,last:f.m,targets:[],selected:null},()=>{},()=>{})
   q('move'+b).textContent=f.label
  }
  times.forEach((_,i)=>q('phase'+i).setAttribute('aria-pressed',i===j))
  const same=examples[0][fork+1].label===examples[1][fork+1].label
  q('comparison').textContent=[card.goal,card.notes[lab.limit-2],
   same?'对手换了应将方向。再看一次，原来的目标还能吃吗？':'两边的最后应手不同。对照棋盘，哪处机会还在？',
   (same?'两种应将都救不了车。':'两种应对的最后一手不同。')+card.notes.at(-1)][j]
 }
 times.forEach((_,i)=>on('phase'+i,()=>show(i)))
 q('sheet').showModal();q('sheet').scrollTop=0;show(2)
}
function sheet(type){
 const rules=type==='rules',pending=type==='mistakes',list=pending?weak():ids
 q('sheetTitle').textContent=rules?'通关规则':pending?'待重练':'连招实训 · 选关'
 const stats=[['独立通过',count()+' / 24'],['待重练',weak().length],['完成次数',ids.reduce((n,i)=>n+(flag(i).wins||0),0)]]
 let html='<div class="totals">'+stats.map(([label,n])=>'<div><b>'+n+'</b>'+label+'</div>').join('')+'</div>'
 if(rules)html+='<p>每关有 A、B 两种指定防守。对手会按教学局面应对，部分变化到第二次应手才不同。只计算你自己的步数。</p><p>走错或查看提示后进入练习，完成后可从头独立重练。换关可保留本标签页的正确步骤。独立走完整条路线后才计入已掌握。</p><p>棋谱回看不会改变棋局。课程进度仅存在当前浏览器，独立于学堂基础课、实战评分和个人题库。围棋为局部题，五子棋按自由规则。</p>'
 else{
  html+=list.length?'<p>每关分别挑战 A、B 两种防守。独立走完，两项都会显示 ✓。</p>':'<p>目前没有待重练的路线。用过提示或走错的路线会收录在这里。</p>'
  for(const [j,g] of subjects.entries()){
   if(!list.some(i=>game(i)===g))continue
   html+='<section class="chapter"><h3>'+name(g)+'<small>'+count(g)+' / 6</small></h3>'
   sets[g].forEach((c,n)=>{
    const a=j*6+n*2
    if(!list.includes(a)&&!list.includes(a+1))return
    html+='<div class="route"><b>'+c.title+'</b>'+[a,a+1].map(i=>{
     const r=flag(i)
     return list.includes(i)?'<button data-id="'+i+'" aria-current="'+(i===num)+'" class="'+(passed(i)?'passed':r.review?'pending':'')+'">'+duo(i)+' · '+(passed(i)?'✓ 通过':r.review?'重练':i===num?'当前':'挑战')+'</button>':'<span></span>'
    }).join('')+'</div>'
   })
   html+='</section>'
  }
 }
 q('details').innerHTML=html
 q('details').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>openLesson(+b.dataset.id,!pending))
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
for(const id of ['paths','mistakes','rules'])on(id,()=>sheet(id))
on('flip',()=>{flip=!flip;board()})
on('close',()=>q('sheet').close())
addEventListener('storage',e=>{if(!e.key||e.key==='tempo.'+key){read();nav();comment()}})
read()
const params=new URLSearchParams(location.search),route=params.get('route'),subject=params.get('game')
openLesson(route!==null&&ids.includes(+route)?+route:subjects.includes(subject)?subjects.indexOf(subject)*6:book.last??0)
