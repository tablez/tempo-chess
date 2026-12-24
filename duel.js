import {complete} from './duel-lessons.js?rev=zc23'
import {opponent} from './skill-ai.js?rev=zc17'
import {paint} from './grid.js?rev=zc12'
import {simulation,rawStep,limit} from './duel-model.js?rev=zc23'
const levels=['入门','标准','挑战']
const q=id=>document.getElementById(id)
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const clearPointers=el=>{el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null}
const moves=line=>line.slice(1).map(rawStep)
const clamp=(n,line)=>Number.isInteger(n)&&n>=0&&n<line.length?n:line.length-1
export function spar({task,card,paths,resume,demo,dialog,button,esc,entered,exit,custom}){
 const key=custom?.key||'tempo.lab.duel'
 const {k,g}=task,model=simulation(task,card,Chess)
 const {root,side,note}=model
 const ai=opponent(k)
 let line=[root],alt=null,step=0,altStep=0,player=root.state.t,level=1,flip=player<0,coach=true
 let badgeError=false
 let timer,sequence=0,busy='',failure='',tip=null,message='',selected=null,closed=false,volatile=false
 function cancel(){
  sequence++
  clearTimeout(timer)
  if(busy)ai.stop()
  busy='';failure='';selected=null;message='';tip=null
 }
 function stop(erase=true){
  closed=true;cancel();ai.stop()
  if(erase)try{sessionStorage.removeItem(key)}catch{}
  q('studio').classList.remove('dueling')
  q('board').onclick=null;clearPointers(q('board'))
 }
 function persist(){
  try{
   sessionStorage.setItem(key,JSON.stringify({id:card.id,player,level,flip,coach,step,altStep,moves:moves(line),alt:alt&&moves(alt)}))
   volatile=false
  }catch{
   volatile=true
   try{sessionStorage.removeItem(key)}catch{}
  }
 }
 function startup(){
  entered({stop})
  q('studio').classList.add('dueling')
  window.scrollTo(0,0)
  update(true)
 }
 function setup(){
  const sources=paths.map(({name,frames})=>{
   const path=model.restore(frames.map(rawStep)),last=path.at(-1)
   return {path,label:name+(path.length>1?' · '+last.label:''),done:last.end}
  })
  dialog('从这里与 AI 对练',
   '<div class="duelConfig"><label>从哪一步开始<select id="dFrom">'+sources.map((p,i)=>'<option value="'+i+'" '+(p.done?'disabled':'')+'>'+esc(p.label)+(p.done?'（已结束）':'')+'</option>').join('')+'</select></label>'+
   '<label>我的执方<select id="dSide">'+[1,-1].map(t=>'<option value="'+t+'" '+(player===t?'selected':'')+'>'+side(t)+'</option>').join('')+'</select></label>'+
   '<label>AI 强度<select id="dLevel">'+levels.map((v,i)=>'<option value="'+i+'" '+(level===i?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+
   '<p id="dPreview"></p><small>仅在本标签页暂存，退出后清除。对练不计分，也不会更改题库进度或原局。</small>'+
   button('dStart','开始对练 →','primary'))
  const preview=()=>{
   const p=sources[+q('dFrom').value],f=p?.path.at(-1)
   q('dStart').disabled=!p||p.done
   q('dPreview').textContent=!f||p.done?'当前局面已结束，请换一个起点。':'第 '+(card.moves.length+f.depth)+' 手轮到'+side(f.state.t)+'，'+(f.state.t===+q('dSide').value?'由你先走。':'AI 将先走。')
  }
  q('dFrom').onchange=q('dSide').onchange=preview
  preview()
  on('dStart',()=>{
   line=sources[+q('dFrom').value].path;step=line.length-1
   player=+q('dSide').value;flip=player<0;level=+q('dLevel').value
   q('sheet').close()
   startup()
  })
 }
 // A preview never writes to the original card. Alternate histories are restored by replay, not by trusting board snapshots.
 if(resume){
  if(![1,-1].includes(resume.player)||![0,1,2].includes(resume.level))throw Error('对练参数异常')
  line=model.restore(resume.moves);alt=resume.alt?model.restore(resume.alt):null
  step=clamp(resume.step,line);altStep=alt?clamp(resume.altStep,alt):0
  player=resume.player;level=resume.level;flip=!!resume.flip;coach=resume.coach!==false
  startup()
 }else if(demo)startup()
 else setup()

 function update(auto=false){
  persist()
  const f=line[step]
  if(auto&&!f.end&&f.state.t!==player&&step===line.length-1)request('reply')
  else draw()
 }
 function visit(n){
  cancel()
  step=Math.max(0,Math.min(n,line.length-1))
  if(demo&&!step&&player!==root.state.t){player=root.state.t;flip=player<0}
  update()
 }
 function take(next){
  if(demo&&!step&&player===root.state.t&&card.met(next,g))badgeError=!complete(card)
  cancel()
  if(step<line.length-1){
   if(JSON.stringify(line[step+1].move)===JSON.stringify(next.move)){
    step++;update(true);return
   }
   alt=line;altStep=step+1
   line=line.slice(0,step+1)
  }
  line.push(next);step++
  update(true)
 }
 function request(kind){
  cancel()
  const ticket=sequence,f=line[step]
  if(demo&&!step&&kind==='hint'){
   tip=model.play(root,card.moves.at(-1))
   draw();return
  }
  busy=kind
  draw()
  timer=setTimeout(()=>{
   if(closed||ticket!==sequence)return
   ai.choose({fen:f.fen,s:f.state},kind==='hint'?2:level,m=>{
    if(closed||ticket!==sequence)return
    busy=''
    const legal=m&&task.legal(f).find(({move:a})=>a[0]===m[0]&&a[1]===m[1]&&(a[2]||'')===(m[2]||''))
    const next=legal&&model.play(f,legal.raw)
    if(!next){failure=kind;ai.stop();draw();return}
    if(kind==='hint'){tip=next;draw()}
    else take(next)
   })
  },kind==='hint'?60:340)
 }
 function action(id,label,fn,disabled=false,style=''){
  const b=document.createElement('button')
  b.id=id;b.textContent=label;b.className=style;b.disabled=disabled;b.onclick=fn
  return b
 }
 function draw(){
  if(closed)return
  const view=sequence,f=line[step],s=f.state,mine=s.t===player
  const review=step<line.length-1,can=mine&&!busy&&!f.end
  const options=can?task.legal(f):[]
  const human=()=>!closed&&sequence===view&&can
  function pick(from,to){
   if(!human())return
   const group=options.filter(a=>a.move[0]===from&&a.move[1]===to)
   const play=o=>{if(human())take(model.play(f,o.raw))}
   if(group.length===1){play(group[0]);return}
   if(group.length>1){
    dialog('选择升变棋子',group.map(o=>button('dPromote'+o.move[2],({q:'后',r:'车',b:'象',n:'马'})[o.move[2]])).join(' '))
    for(const o of group)on('dPromote'+o.move[2],()=>{q('sheet').close();play(o)})
    return
   }
   if(!g.stones&&s.b[to]*s.t>0){
    selected=selected===to?null:to;message=''
   }else{
    selected=null
    message=k==='go'&&!s.b[to]?'不能自杀或还原之前的盘面。':g.stones?'此处已有棋子。':'该着法不合法，请重新选子。'
   }
   draw()
  }
  const board=q('board')
  clearPointers(board)
  paint(board,k,g,s,{flip,selected,targets:options.filter(o=>o.move[0]===selected).map(o=>o.move[1]),last:f.move,tip:tip?.move,
   area:k==='go'&&s.win!==undefined?g.area(s):null},i=>pick(g.stones?-1:selected,i),pick)
  if(!can)clearPointers(board)
  const met=demo&&step>0&&card.met(line[1],g)
  const status=f.limited?'练习已达上限':f.end?f.win===0?'和棋':f.win===player?'对练获胜':'AI 获胜':busy?busy==='hint'?'寻找建议…':'AI 思考中…':failure==='reply'?'AI 暂不可用':mine?'轮到你走':'轮到 AI'
  q('north').innerHTML='<b id="dStatus">'+status+(f.end?'':' · '+side(s.t))+'</b>'+button('flip','翻转 ⇅')
  on('flip',()=>{flip=!flip;persist();draw()})
  q('south').innerHTML='<small>'+(step?'第 '+(card.moves.length+step-1)+' 手':custom?'自摆起点':'原题 · 第 '+card.moves.length+' 手前')+'</small><b id="dLast">'+esc(step?f.label:'起始局面')+'</b>'
  q('gameLabel').textContent=Tempo.catalog[k][0]+' · AI 对练'
  q('stepLabel').textContent='你执'+side(player)
  q('context').textContent=card.theme+'　·　'+(k==='chess'?'Stockfish 10':'本机 AI')+' · '+levels[level]
  q('lesson').innerHTML='<div class="dBar"><h2>'+ (f.end?'对练结束':review?'回看与改走':'实战对练')+'</h2>'+button('dExit','退出对练 ×')+'</div>'+
   '<div id="dMain"></div><div id="dNotice"></div><div id="dTape"><div id="dSteps"></div><div id="dBrowse"></div></div>'+
   '<div id="dAlt"></div><div id="dPanel"></div><div id="dInsight"></div>'
  on('dExit',()=>{stop();exit()})
  const main=q('dMain')
  if(f.end){
   const heading=q('lesson').querySelector('h2')
   heading.textContent=f.limited?'练习结束':f.win===player?'对练获胜':f.win===0?'和棋':'本局落败'
   heading.className=f.win===player?'duelWon':''
  }else if(demo)q('lesson').querySelector('h2').textContent=card.title
  const undo=()=>{let i=step-1;while(i>0&&line[i].state.t!==player)i--;visit(i)}
  main.append(action('dUndo','退回合',undo,!step))
  if(busy)main.append(action('dStop','停止计算',()=>{cancel();draw()}))
  else if(f.end)main.append(action('dRestart',demo?'再挑战':custom?'回起点':'回原题',()=>visit(0),!step,'primary'))
  else if(!mine)main.append(action('dGo',failure?'重试应手':review?'AI 改走':'AI 续走',()=>request('reply'),false,'primary'))
  else{
   if(k==='go')main.append(action('dPass','停着',()=>pick(-1,-1)))
   main.append(tip?action('dUse','采用',()=>take(tip),false,'primary'):action('dHint',failure?'重试提示':'看提示',()=>request('hint')))
  }
  main.append(action('dSwap','换边',()=>{cancel();player=-player;flip=player<0;update(true)},f.end||demo&&!step))
  const info=q('dNotice')
  if(failure)info.textContent='计算未完成。请重试，或换边接手。'
  else if(message)info.textContent=message
  else if(tip)info.textContent='建议 '+tip.label+'。'+note(tip,player)
  else if(demo&&!step)info.textContent=card.goal
  else if(f.end||coach)info.textContent=note(f,player)
  else if(review)info.textContent='从这里改走，会保留原路线供比较。'
  else info.textContent='已隐藏局面提示，仍可主动求助。'
  info.className=failure||message?'warn':f.end?'settled '+(f.win===player?'wonD':f.win===0||f.limited?'drawD':'lostD'):''
  if(f.end){
   const text=document.createElement('b')
   text.textContent=(step?step+' 手 · '+f.label+'　':'')+(f.limited?'练习结束':f.win===player?'胜局':f.win===0?'和棋':'回看终局')
   info.prepend(text)
  }
  if(demo&&step){
   const goal=document.createElement('div'),text=document.createElement('span')
   goal.id='dGoal';goal.className=met?'done':''
   text.textContent=met?'✓ 目标达成'+(badgeError?' · 未能保存':''):'目标未完成'
   goal.append(text)
   if(!f.end)goal.append(action('dTry','重试',()=>visit(0)))
   goal.append(action('dNew','下一题 →',()=>{stop();exit(true)}))
   info.after(goal)
  }

  const ribbon=q('dSteps'),start=Math.max(0,Math.min(step-2,line.length-5))
  for(let i=start;i<Math.min(line.length,start+5);i++){
   const b=action('dAt'+i,i?line[i].label:custom?'起点':'原题',()=>visit(i),false,i===step?'current':'')
   b.title=i?'第 '+(card.moves.length+i-1)+' 手':custom?'起点':'原题'
   b.setAttribute('aria-current',i===step?'step':'false')
   ribbon.append(b)
  }
  const browse=q('dBrowse')
  browse.append(action('dRoot','起点',()=>visit(0),!step),action('dPrev','‹ 上手',()=>visit(step-1),!step))
  const pos=document.createElement('b')
  pos.id='dCount';pos.textContent=step+' / '+(line.length-1);browse.append(pos)
  browse.append(action('dNext','下手 ›',()=>visit(step+1),!review),action('dEnd','最新',()=>visit(line.length-1),!review))
  if(alt){
   const other=q('dAlt'),p=document.createElement('span')
   p.textContent=model.difference(line,alt)
   other.append(p,action('dCompare','切换路线',()=>{
    cancel()
    const oldLine=line,oldStep=step
    line=alt;step=altStep;alt=oldLine;altStep=oldStep
    update()
   }))
  }
  const panel=q('dPanel')
  panel.innerHTML='<select aria-label="AI 强度" id="dStrength">'+levels.map((v,i)=>'<option value="'+i+'" '+(level===i?'selected':'')+'>AI · '+v+'</option>').join('')+'</select>'
  q('dStrength').onchange=e=>{cancel();level=+e.target.value;update(true)}
  panel.append(action('dCoach',coach?'隐藏讲解':'显示讲解',()=>{coach=!coach;persist();draw()}))
  if(custom){
   const controls=document.createElement('div')
   controls.className='captureTools'
   controls.append(action('dKeep','另存当前局面',()=>custom.keep(f,flip),!!busy),
    action('dEdit','从这步接着摆',()=>{stop();custom.edit(f,flip)},!!busy))
   main.after(controls)
  }else if(coach&&step){
   const compare=q('dInsight'),original=task.played?.frames||task.lines[0].frames
   const label=task.played?'原局':'原手试算'
   const rows=[['本次',line.slice(0,step+1)]]
   if(demo){
    rows.push(['示范',task.lines[1].frames])
    const msg=document.createElement('p')
    msg.textContent=card.feedback;compare.append(msg)
   }else{
    rows.push([label,original],['首选',task.lines[1].frames])
   }
   for(const [title,track] of rows){
    const p=document.createElement('div'),tag=document.createElement('b'),text=document.createElement('span')
    tag.textContent=title
    text.textContent=track.slice(1,5).map(x=>x.label).join(' → ')+(track.length>5?' …':'')
    p.append(tag,text);compare.append(p)
   }
  }
  q('trackRecord').textContent=volatile?'无法暂存。刷新将失去本次对练。':(demo?'目标按第一步判断，达成标记保存在本机。':'')+'刷新可续走，退出清除。改走保留上一条路线。最多 '+limit+' 手，不计分。'
 }
}
