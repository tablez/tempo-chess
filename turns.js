import {paint} from './grid.js?rev=zc19'
import {trainer} from './turns-model.js?rev=zc19'
import {collect} from './lab-store.js?rev=zc11'
import {same} from './lab-position.js?rev=zc19'

// The preview is drawn from the board's actual points, including flipped and rectangular boards.
function markReply(board,move){
 const point=i=>{
  const dot=board.querySelector('[data-i="'+i+'"]')
  return [parseFloat(dot.style.left),parseFloat(dot.style.top)]
 }
 const [x,y]=point(move[1]),size=100/Number(board.style.getPropertyValue('--units'))
 let shape=''
 if(move[0]<0){
  shape='<circle cx="'+x+'" cy="'+y+'" r="'+size*.33+'"/><circle cx="'+x+'" cy="'+y+'" r="'+size*.055+'"/>'
 }else{
  const [a,b]=point(move[0]),angle=Math.atan2(y-b,x-a)*180/Math.PI
  const len=Math.hypot(y-b,x-a),p=len-size*.11
  shape='<path transform="translate('+a+' '+b+') rotate('+angle+')" d="M'+size*.2+' 0H'+p+'m-'+size*.25+' -'+size*.2+'L'+p+' 0l-'+size*.25+' '+size*.2+'"/>'
 }
 board.insertAdjacentHTML('beforeend','<svg class="replyMark" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" stroke-width="'+size*.115+'">'+shape+'</svg>')
}

export function mount(d,report,modal){
 const host=document.createElement('div')
 host.id='turnHost'
 if(d.practice)host.dataset.rated='true'
 const root=host.attachShadow({mode:'open'})
 const title=modal.querySelector('#dialogTitle,#heading,#sheetTitle'),previous=title.textContent
 const graded=d.practice,back=graded?'返回诊断':'返回战报'
 title.textContent=Tempo.catalog[d.k][0]+' · 关键手重练'
 modal.setAttribute('aria-label',title.textContent)
 report.after(host)
 const q=id=>root.getElementById(id)
 let engine,session,index=0,item,selected,options,answered,choice,frame,lines,timer,solving,flip
 let stopped=false,first=[],saved=new Map(),predict=false,pending,guesses=new Map(),mark=true
 function halt(){clearInterval(timer);timer=null}
 function leave(){
  if(stopped)return
  stopped=true;halt();engine?.stop();host.remove()
  modal.removeEventListener('close',leave)
  if(report.isConnected&&modal.open){
   title.textContent=previous;modal.setAttribute('aria-label',previous)
   if(graded)graded.returnToReport()
   else{modal.scrollTop=0;report.querySelector('#turnStart').focus({preventScroll:true})}
  }
 }
 modal.addEventListener('close',leave,{once:true})
 root.innerHTML='<nav><button id="back">‹ 返回战报</button><span id="indicator"></span></nav><div id="area"></div>'
 q('back').textContent='‹ '+back
 q('back').onclick=leave
 function button(id,text,cb,cls=''){
  const b=document.createElement('button')
  b.type='button';b.id=id;b.textContent=text;b.className=cls;b.onclick=cb
  return b
 }
 function say(id,msg){q(id).textContent=msg}
 const area=q('area')
 const valid=()=>!stopped&&modal.open&&host.isConnected
 function center(heading,desc){
  area.innerHTML='<section class="center"><small>赛后训练</small><h2 id="message"></h2><p id="description"></p><div id="actions"></div></section>'
  say('message',heading);say('description',desc);modal.scrollTop=0
 }
 function finish(){
  halt()
  const hits=first.filter(code=>code==='hit').length,looked=first.filter(code=>code==='look').length
  say('indicator','本组完成')
  center('首试命中 '+hits+' / '+first.length+' 题','首试按命中分析候选统计。直接看解答 '+looked+' 题，已收录 '+saved.size+' 题。练习不改变原局和评测分。')
  if(guesses.size)q('description').append(' 首次预测与参考应手一致 '+[...guesses.values()].filter(Boolean).length+' / '+guesses.size+' 次。')
  const a=q('actions')
  session.tasks.forEach(({card},i)=>{
   const label={hit:'首试命中',miss:'再试一次',look:'已看解答'}[first[i]]
   a.append(button('repeat'+i,'第 '+card.moves.length+' 手 · '+label,()=>start(i)))
  })
  a.append(button('complete',back,leave,'main'))
 }
 async function load(){
  if(graded){
   engine=graded.engine
   session=graded.session
   return start(0)
  }
  engine?.stop();engine=trainer(d)
  center('正在挑选局面','本机检查最近最多 10 个可练习回合，'+(d.vs?'只分析你的走法。':'分析双方的走法。'))
  const bar=document.createElement('progress')
  bar.setAttribute('aria-label','分析进度')
  q('actions').append(bar,button('cancel','取消分析',leave))
  try{
   session=await engine.scan((done,total,msg)=>{
    bar.max=total;bar.value=done;say('indicator',done+' / '+total);say('message',msg)
   })
   if(!valid())return
   say('indicator','')
   if(!session.tasks.length){
    center('还没有适合重练的局面','需要至少一手能比较多个分析候选的走法。停着、认输和结束对局的一手不参与筛选。')
    q('actions').append(button('returnBattle','返回战报',leave,'main'));return
   }
   start(0)
  }catch{
   if(!valid())return
   say('indicator','')
   center('暂时无法分析','棋谱仍保留在原处。请检查本机引擎能否加载，或返回战报使用回放。')
   q('actions').append(button('retryScan','重试分析',load,'main'))
  }
 }
 function start(i){
  halt();index=i;item=session.tasks[i]
  selected=null;answered=null;solving=false;pending=null;flip=!item.task.g.stones&&item.task.origin.state.t<0
  options=item.task.legal(item.task.origin)
  say('indicator','已查 '+session.count+' 手　·　练习 '+(i+1)+' / '+session.tasks.length)
  area.innerHTML='<div class="exercise"><aside id="pane"></aside><section class="stage"><div id="surface"></div><div id="under"></div></section></div>'
  q('under').append(button('flip','翻转棋盘',()=>{flip=!flip;render()}))
  const {task,card}=item,side=task.g.names[task.origin.state.t===1?0:1]
  q('pane').innerHTML='<small id="scope"></small><h2 id="whose"></h2><p id="brief"></p><label id="extra"><input type="checkbox" id="predict">走完再预测对手的回应</label><div id="promote"></div><p role="status" id="status"></p><div id="buttons"></div>'
  q('predict').checked=predict
  q('predict').onchange=()=>{predict=q('predict').checked}
  say('scope','第 '+card.moves.length+' 手之前 · '+(session.contrast?'对照练习':'盲练'))
  say('whose',side+'走棋')
  say('brief',(session.contrast?'未发现明显失误。':'')+'先自己选一手，再看原局和本机建议。'+(task.g.stones?'请在交叉点落子。':'可拖动棋子，或先点棋子再点落点。'))
  if(d.k==='go')q('buttons').append(button('passTurn','停着',()=>attempt(-1,-1)))
  q('buttons').append(button('answer','看解答',()=>answer(null)))
  render();modal.scrollTop=0
 }
 function render(){
  const {task}=item,f=answered?lines[choice].frames[frame]:pending?.tried.frames[1]||task.origin,can=!answered&&!solving
  const targets=!can||selected===null?[]:options.filter(x=>x.move[0]===selected).map(x=>x.move[1])
  paint(q('surface'),d.k,task.g,f.state,{flip,selected,targets,last:f.move},pick,attempt)
  if(answered){
   const reply=lines[choice].frames[frame+1]
   const show=frame>0&&reply?.move[1]>=0&&!timer
   q('mark').disabled=!show
   q('mark').setAttribute('aria-pressed',show&&mark?'true':'false')
   if(show&&mark)markReply(q('surface'),reply.move)
  }
 }
 function pick(i){
  if(answered||solving)return
  if(item.task.g.stones)return attempt(-1,i)
  q('promote').replaceChildren()
  if(selected!==null&&options.some(x=>x.move[0]===selected&&x.move[1]===i))return attempt(selected,i)
  selected=selected!==i&&options.some(x=>x.move[0]===i)?i:null
  say('status',selected===null?'请选择有合法走法的己方棋子。':'选择标记的落点。')
  render()
 }
 function attempt(a,b){
  if(answered||solving)return
  const possible=options.filter(x=>x.move[0]===a&&x.move[1]===b)
  if(!possible.length){say('status','这里不能走，请换一个落点。');return}
  if(possible.length===1)return answer(possible[0].raw)
  q('promote').replaceChildren(...possible.map(x=>button('to'+x.move[2],{q:'后',r:'车',n:'马',b:'象'}[x.move[2]],()=>answer(x.raw))))
  say('status','请选择升变棋子。')
 }
 async function answer(raw){
  if(solving||answered)return
  if(pending)return reveal(pending,raw)
  solving=true;selected=null
  const {task,card}=item,hit=raw&&task.accepted(raw)
  const code=raw?hit?'hit':'miss':'look'
  first[index]??=code
  if(graded)graded.record(card.moves.length,code)
  q('buttons').replaceChildren();q('promote').replaceChildren()
  q('extra').hidden=true
  say('status','正在计算对方可能的回应…')
  let tried,limited=false
  if(raw){
   try{tried=await engine.tryLine(item,raw)}
   catch{
    if(!valid())return
    limited=true;tried=task.variation({path:[raw]})
   }
  }
  if(!valid())return
  solving=false
  const result={raw,code,hit,tried,limited}
  if(predict&&tried?.frames[2]){
   const f=tried.frames[1]
   options=task.legal(f)
   if(options.length){
    pending=result
    say('scope','第 '+card.moves.length+' 手 · 预测回应')
    say('whose','现在轮到'+task.g.names[f.state.t===1?0:1])
    say('brief','你刚走了 '+f.label+'。站在对手一方，再走一手。参考应手可能不止一种。')
    say('status','')
    if(d.k==='go')q('buttons').append(button('passTurn','停着',()=>attempt(-1,-1)))
    q('buttons').append(button('skipGuess','跳过预测',()=>answer(null)))
    render();modal.scrollTop=0
    return
   }
  }
  reveal(result)
 }
 function reveal({raw,code,hit,tried,limited},guess){
  const {task,card}=item
  pending=null;answered=code;selected=null
  const known=raw&&task.match(raw)>0
  const desc=!raw?'已展开建议走法':hit?'命中分析候选':known?'还有更优候选':same(raw,card.real.path[0])?'和实战走法相同':'试试另一种走法'
  lines=[task.played||task.lines[0],tried,task.lines[1],task.lines[0]]
  q('pane').innerHTML='<small id="topic"></small><h2 id="feedback"></h2><div id="guess"></div><div id="tabs"></div><p id="effect" role="status"></p><div id="film"></div><div id="playback"><div id="save"></div></div><div id="buttons"></div><small id="source"></small>'
  if(guess){
   const actual=task.next(tried.frames[1],guess),ref=tried.frames[2]
   const match=same(actual.move,ref.move)
   if(!guesses.has(index))guesses.set(index,match)
   say('guess',match?'预判吻合 · '+actual.label:'你预判 '+actual.label+'，参考应手 '+ref.label+'。')
   if(!match)lines.push(task.variation({path:[raw,guess]}))
  }
  say('topic','第 '+card.moves.length+' 手 · '+card.theme)
  q('playback').prepend(button('mark','下步提示',()=>{mark=!mark;render()}))
  q('feedback').dataset.result=desc
  q('feedback').classList.toggle('good',!!hit)
  const tabs=q('tabs')
  for(const [i,label] of ['原局','尝试','建议'].entries()){
   const b=button('path'+i,'',()=>switchTo(i))
   b.textContent=label
   b.disabled=!lines[i]
   const name=document.createElement('b')
   name.textContent=lines[i]?.frames[1].label||'未走'
   b.append(name);tabs.append(b)
  }
  const alternative=task.played&&task.lines[0].frames.length>2&&(!task.played.frames[2]||!same(task.played.frames[2].move,task.lines[0].frames[2].move))
  if(alternative)tabs.append(button('path3','原局这手的另一种应对',()=>switchTo(3)))
  if(lines[4])tabs.append(button('path4','在棋盘看我的预判',()=>{switchTo(4);show(2)}))
  if(graded&&card.played?.[1]&&!same(card.lines[0].path[0],card.played[0])&&!same(card.lines[0].path[1],card.played[1])){
   const first=task.lines[1].frames[1],test=task.next(first,card.played[1])
   if(test){
    const path=[card.lines[0].path[0],card.played[1]]
    const reply=task.legal(test)
    if(reply.length&&(test.label.endsWith('+')||d.k==='xiang'&&task.g.check(test.state.b,test.state.t)))path.push(reply[0].raw)
    lines[5]=task.variation({path})
    tabs.append(button('path5','改走后，对手仍走 '+test.label,()=>{switchTo(5);show(2)}))
   }
  }
  q('buttons').append(button('again','重新尝试',()=>start(index)),button('advance',index+1===session.tasks.length?'练习总结':'下一题 →',()=>{
   if(index+1===session.tasks.length)finish();else start(index+1)
  },'main'))
  const displaySave=()=>{
   const link=document.createElement('a')
   link.href='lab.html?rev=zc11&id='+saved.get(index)
   link.textContent='已在题库 · 打开实战训练 ↗'
   q('save').replaceChildren(link)
  }
  if(saved.has(index))displaySave()
  else q('save').append(button('collect','＋ 收录到实战训练',()=>{
   try{
    const set=collect([card])
    saved.set(index,(set.created[0]||set.existing[0]).id)
    displaySave()
   }catch{say('collect','未能收录，请检查存储空间后重试')}
  }))
  say('source',(limited?'未能计算尝试的回应。':'')+card.source+' · 仅作练习参考')
  if(graded)q('buttons').append(button('returnToPly','回原局第 '+card.moves.length+' 手',()=>{leave();graded.jump(card.moves.length)}))
  switchTo(raw?1:2)
  modal.scrollTop=0
 }
 function switchTo(i){
  halt();choice=i;frame=1
  const line=lines[i]
  say('feedback',['原局怎么走',q('feedback').dataset.result,'建议走法与后续','对手还可以这样走','你的预测路线','沿用原局应手'][i])
  for(const b of q('tabs').children)b.setAttribute('aria-pressed',b.id==='path'+i)
  const f=line.frames[1],reply=line.frames[2],other=item.task.g.names[f.state.t===1?0:1]
  let msg=line.effect||''
  if(i===2)msg=line.why+' '+(d.k==='five'||d.k==='go'?msg:'')
  if(graded&&d.k==='chess'&&i!==4){
   msg=(i===2?line.why+' ':'')+(reply?(i===0?'实战应在 ':'对手可走 ')+reply.label+'。':f.label.endsWith('#')?'直接将死。':'')
  }else if(d.k==='chess'&&reply&&i!==0&&i!==4){
   msg=(i===2?line.why+' ':'')+refutation(f.fen,variation(f.fen,line.path.slice(1)),item.task.origin.state.t===1?'w':'b')
  }
  const extra=graded?.notes.get(item.card.moves.length)?.counter
  if(i===2&&extra&&!lines[5])msg=extra
  if(i===5){
   msg=extra||('如果改走 '+f.label+'，对手仍可以走 '+reply.label+'。这是一种合法变化。')
   if(line.frames[3]&&!msg.includes(line.frames[3].label))msg+=' 可试 '+line.frames[3].label+' 应将。'
  }
  if(i===4)msg='这是你预测的对手走法。切换到「尝试」可查看参考应手。'
  if(reply&&i!==4&&i!==5&&!(i===2&&extra&&!lines[5])&&!msg.includes(reply.label))msg+=' '+other+(i===0?'实战应在 ':'可应 ')+reply.label+'。'
  if(reply?.label.endsWith('#')&&!msg.includes('将死'))msg+=' 这一步将死。'
  say('effect',msg.trim()||line.why||'切换到建议路线对比。')
  q('film').replaceChildren(...line.frames.map((f,j)=>button('frame'+j,j?f.label:'起点',()=>{halt();show(j)})))
  q('demo')?.remove()
  q('playback').prepend(button('demo','播放变化',()=>{
   if(timer){halt();show(frame);return}
   timer=setInterval(()=>{if(frame+1===line.frames.length-1)halt();show(frame+1)},950)
   show(0)
  }))
  show(1)
 }
 function show(j){
  frame=j;render()
  for(const b of q('film').children)b.setAttribute('aria-current',b.id==='frame'+j)
  const strip=q('film'),active=q('frame'+j)
  strip.scrollLeft=active.getBoundingClientRect().left-strip.getBoundingClientRect().left+strip.scrollLeft-strip.clientWidth/2+active.offsetWidth/2
  say('demo',timer?'暂停':'播放变化')
 }
 async function styles(){
  const loadSheet=href=>new Promise((ok,no)=>{
   const s=document.createElement('link')
   s.rel='stylesheet';s.href=href;s.onload=ok;s.onerror=no;root.append(s)
  })
  try{
   await Promise.all(['lobby.css?rev=zc11','room.css?rev=zc14','daily.css?rev=zc11','turns.css?rev=zc22'].map(loadSheet))
   if(graded&&Tempo.decoratePractice)Tempo.decoratePractice(root)
   if(valid())load()
  }catch{if(valid())center('样式未加载','请'+back+'后重试。')}
 }
 styles()
}
