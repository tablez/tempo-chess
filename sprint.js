import {setMode,setControls} from './review-set.js?rev=zc31'
import {cards,kinds} from './sprint-deck.js?rev=zc30'
import {challenge,rawStep} from './sprint-model.js?rev=zc30'
import {warning,row,read,last,record,save,restore} from './sprint-store.js?rev=zc31'
import {opponent} from './skill-ai.js?rev=zc17'
import {paint} from './grid.js?rev=zc12'
const q=id=>document.getElementById(id)
const on=(id,fn)=>{q(id).onclick=fn}
const name=k=>Tempo.catalog[k][0]
const ids=cards.map((c,i)=>i)
const count=k=>ids.filter(i=>(!k||cards[i].k===k)&&row(i).clean).length
const pending=()=>ids.filter(i=>row(i).review)
const title=i=>row(i).review?'待重练':row(i).clean?'已掌握':'待挑战'
const copy=(id,text)=>{q(id).textContent=text}
let id,k,c,m,ai,line,study,index,selected,used,flip=false,help,tip,msg,busy,error,epoch=0,timer
const track=()=>study||line
const current=()=>track()[index]
const outcome=()=>m.verdict(line.at(-1))
const ready=()=>!study&&!busy&&!outcome()&&index===line.length-1&&current().state.t===1
const canDefend=()=>study&&current().state.t===-1&&!m.verdict(current())
const active=()=>ready()||canDefend()
const weakness=()=>pending().find(v=>v!==id)
function halt(){
 epoch++;ai?.stop();clearTimeout(timer);busy='';error=''
}
function reset(){
 help=0;msg='';tip=null;selected=null
}
function load(i,fresh=false){
 halt();reset();study=null
 id=i;c=cards[id];k=c.k;m=challenge(c,Chess);ai=opponent(k)
 const suffix=setMode(k,'sprint',i)
 used=false;line=[m.root]
 if(!fresh){
  const data=restore(id,m)
  if(data?.problem)msg=data.problem
  if(data?.line){line=data.line;used=data.used}
 }
 if(fresh)save(id,line,used)
 index=line.length-1
 record(id)
 q('sheet').close()
 history.replaceState(null,'','?rev=zc31&stage='+id+suffix)
 q('school').href='path.html?rev=zc30&game='+k
 q('basic').href='tactic.html?rev=zc25&game='+k
 copy('title',c.title);copy('goal',m.goal)
 window.scrollTo(0,0)
 if(!outcome()&&current().state.t<0)think('reply')
 else draw()
}
function go(i){
 load(i)
}
function restart(){load(id,true)}
function jump(j){
 if(busy)return
 reset();index=j;draw()
}
function attempt(f){
 reset()
 line.push(f);index=line.length-1
 const v=outcome()
 if(v)record(id,v.win?used?'help':'clean':'fail',line,used)
 save(id,line,used)
 if(v||f.state.t===1)draw()
 else think('reply')
}
function think(kind){
 halt()
 const ticket=epoch,f=current()
 busy=kind;draw()
 timer=setTimeout(()=>ai.choose({s:f.state,fen:f.fen},kind==='reply'?1:2,a=>{
  if(ticket!==epoch)return
  busy=''
  const choice=a&&m.legal(f).find(({move:b})=>a[0]===b[0]&&a[1]===b[1]&&(a[2]||'')===(b[2]||''))
  const next=choice&&m.play(f,kind==='reply'?m.defendGroup(f,choice).raw:choice.raw)
  if(!next){error=kind;ai.stop();draw();return}
  if(kind==='reply')attempt(next)
  else{tip=next;draw()}
 }),kind==='reply'?380:40)
}
function hint(){
 if(!ready())return
 selected=null;msg='';error=''
 if(!used){used=true;record(id,'hint');save(id,line,true)}
 if(!help)help=1
 else if(help===1){
  help=2
  if(m.standard(line))tip=m.play(current(),m.demo(current()))
  else return think('hint')
 }else{help=0;tip=null}
 draw()
}
// In the post-game lab the player may replace any defence. An exemplar is
// recalculated from that position. Neither line nor its recorded result changes.
function example(){
 if(!outcome())return
 reset()
 if(study){study=null;index=line.length-1}
 else{study=[m.root];index=0;extend()}
 draw()
}
function extend(){
 const f=current()
 if(m.verdict(f))return
 study.push(m.play(f,m.demo(f)));index++
}
function defend(f){
 reset();study=study.slice(0,index+1);study.push(f);index++
 draw()
}
function stepDemo(){
 reset()
 if(!study||m.verdict(current()))return
 if(current().state.t===1){
  study=study.slice(0,index+1);extend();draw();return
 }
 const f=current(),moves=m.legal(f)
 const previous=line[index+1]
 // Prefer the actual response if the game reached this position.
 const match=line[index]&&line[index].state.b.join()===f.state.b.join()
 const actual=previous&&match&&moves.find(x=>String(x.raw)===String(rawStep(previous)))
 const target=k==='go'?[...m.group(f).libs]:k==='five'?moves.filter(x=>m.g.play({...f.state,t:1},x.move).win===1).map(x=>x.move[1]):[]
 const preferred=moves.find(x=>target.includes(x.move[1]))
 defend(m.play(f,(actual||preferred||moves[0]).raw))
}
function board(){
 const f=current(),{state:s}=f,g=m.g,b=q('board'),can=active()
 const choices=can?m.legal(f):[]
 const targets=choices.filter(x=>x.move[0]===selected).map(x=>x.move[1])
 function pick(a,d){
  if(!can||!active()||f!==current())return
  const choice=choices.find(({move:v})=>v[0]===(g.stones?-1:a)&&v[1]===d)
  if(choice){
   const next=m.play(f,choice.raw)
   if(study)defend(next)
   else attempt(next)
   return
  }
  if(g.stones)msg=s.b[d]?'这里已经有棋子。':'此点不能落子，请检查气和重复局面。'
  else if(s.b[d]*s.t>0){
   selected=d===selected?null:d
   msg=selected!==null&&!choices.some(x=>x.move[0]===d)?'这枚棋子没有合法走法。':''
  }else msg=a===null?'请先选己方棋子。':'这步不合法，请检查走法和王将安全。'
  board();comment()
 }
 b.onpointerdown=b.onpointermove=b.onpointercancel=b.onpointerup=null
 paint(b,k,g,s,{flip,selected,targets,last:f.move,tip:tip?.move},d=>pick(selected,d),pick)
 b.classList.toggle('locked',!can)
 b.inert=!can
 if(k==='go')for(const i of m.group(f)?.cells||[]){
  const cell=b.querySelector('[data-i="'+i+'"]')
  cell.classList.add('quarry');cell.setAttribute('aria-label',cell.title+' 目标')
 }
}
function comment(){
 const el=q('comment'),f=current(),v=outcome(),back=index<line.length-1
 let head='',body='',cls=''
 if(study){
  const end=m.verdict(f)
  head=end?'示范完成 · '+end.reason:canDefend()?'换你防守 · '+m.g.names[1]:'下一步怎么攻？'
  body=canDefend()?'试着在棋盘上换一种合法防守，或直接看示例应手。':end?m.note(f):c.tips[index/2]
  if(!end&&!canDefend()&&k==='go'&&m.group(f).libs.size===1)body='白棋只剩最后一口气，直接提子。'
  if(!end&&!canDefend()&&k==='five'&&m.verdict(m.play(f,m.demo(f)))?.win)body='已经出现成五点，直接结束对局。'
  cls='amber'
 }else if(back){
  head=index?'第 '+index+' 手 · '+f.label:'实战起点'
  body=m.note(f)
 }else if(v){
  head=v.win?(used?'跟练通过':'独立过关')+' · '+v.reason:v.reason
  cls=v.win?'cert':'wrong'
  body=m.note(f)+(v.win?(used?' 再独立完成一次即可掌握。':''):' 点「换边拆招」试着防住示范走法。')
 }else if(error){
  head='暂时无法计算';body='棋谱已保留。可重试或从头挑战。';cls='wrong'
 }else if(busy){
  head=busy==='reply'?'AI 正在应手…':'AI 正在找候选…'
  body='本机计算中。'+(busy==='reply'?'对手的走法不占你的步数。':'偏离示范后的建议不保证能在限步内完成。')
 }else if(help){
  const standard=m.standard(line)
  cls='amber'
  head=tip?(standard?'示范':'AI 建议')+' · '+tip.label:'思路提示'
  body=standard?c.tips[index/2]:m.note(f)+' AI 建议不保证限步内完成。'
  if(standard&&k==='go'&&m.group(f).libs.size===1)body='白棋只剩最后一口气。现在可以提掉标记的白棋。'
  if(standard&&k==='five'&&m.verdict(m.play(f,m.demo(f)))?.win)body='现在可以直接成五。检查所有连续和中间有缺口的黑棋。'
 }else{
  head=(index?'对手走了 '+f.label:'你先走')+' · 还剩 '+(c.limit-index/2)+' 步'
  body=(f.check?'先解除将军。':'')+(k==='go'?'橙圈标记目标。只需提掉这一块，不用下完整盘。':k==='xiang'?'将死或让黑方无棋可走都算过关。':k==='five'?'黑先，连成五颗或更多即可获胜。':'注意避免逼和。只有将死才能过关。')
 }
 el.className=cls
 el.innerHTML='<strong></strong><p></p>'
 el.firstChild.textContent=head;el.lastChild.textContent=msg||body
}
function actions(){
 const el=q('actions');el.replaceChildren()
 const add=(id,label,fn,primary)=>{
  const b=document.createElement('button');b.id=id;b.textContent=label;b.onclick=fn
  if(primary)b.className='primary'
  el.append(b)
 }
 const v=outcome()
 if(study){
  if(m.verdict(current()))add('againStudy','重新拆招',()=>{study=[m.root];index=0;extend();draw()},true)
  else add('show',''+(canDefend()?'示例防守':'示范进攻'),stepDemo,true)
  if(k==='go'&&canDefend())add('pass','停着',()=>defend(m.play(current(),[-1,-1])))
  if(index)add('prev','上一步',()=>jump(index-1))
  add('return','回本局',example)
 }else if(index<line.length-1){
  add('nextStep','下一手',()=>jump(index+1),true)
  add('return','回本局',()=>jump(line.length-1))
 }else if(v){
  add('retry','重试',restart,!v.win||used)
  add('study','换边拆招',example)
  const next=weakness()
  if(!v.win&&next!==undefined)add('next','下一错题',()=>go(next))
  else if(v.win)add('next',id===cards.length-1?'看成绩':'下一关',()=>id===cards.length-1?menu(false):go(id+1),!used)
  else add('review','回看',()=>jump(0))
 }else{
  if(error)add('reconnect','重试计算',()=>think(error),true)
  else if(!busy)add('hint',help===0?'思路提示':help===1?'看走法':'收起提示',hint,true)
  add('retry','重新开始',restart)
  if(!busy&&!error)add('choose','换一关',()=>menu(false))
 }
}
function compare(){
 const r=row(id)
 const root=dialog('对照解法 · '+c.title)
 try{
  const win=r.solve||r.guided
  const lines=[m.restore(r.miss.raw),m.restore(win.raw)]
  if(m.verdict(lines[0].at(-1))?.win!==false||!m.verdict(lines[1].at(-1))?.win)throw Error()
  const fork=lines[0].findIndex((f,j)=>j&&String(f.move)!==String(lines[1][j]?.move))
  if(fork<1)throw Error()
  const end=Math.max(...lines.map(x=>x.length))-1
  root.innerHTML='<p>两次挑战从相同的局面出发。较短的一局会停在自己的终点。</p><div class="duet">'+
   ['最近未过',r.solve?'独立最佳':'跟练通过'].map((label,i)=>'<div><strong>'+label+'</strong><div inert id="half'+i+'"></div><b id="label'+i+'"></b></div>').join('')+
   '</div><div id="paired"><button id="earlier">上一步</button><button id="fork">首次分歧</button><button id="later">下一步</button></div><p id="difference"></p><div id="reportPair"></div>'
  const show=j=>{
   for(let i=0;i<2;i++){
    const f=lines[i][Math.min(j,lines[i].length-1)]
    paint(q('half'+i),k,m.g,f.state,{last:f.move,flip,targets:[],selected:null},()=>{},()=>{})
    copy('label'+i,f.depth?'第 '+f.depth+' 手 · '+f.label:'起点')
   }
   copy('difference',j===fork?'第 '+j+' 手首次分歧。'+(j%2?'你换了走法。':'AI 换了防守。'):'棋谱进度 '+j+' / '+end)
   const notes=q('reportPair');notes.replaceChildren()
   lines.forEach((list,i)=>{
    const f=list[Math.min(list.length-1,j)]
    const p=document.createElement('p');p.textContent=(i?'过关局　':'未过局　')+m.note(f);notes.append(p)
   })
   q('earlier').disabled=!j;q('later').disabled=j===end
   on('earlier',()=>show(j-1));on('later',()=>show(j+1))
  }
  on('fork',()=>show(fork));show(fork)
 }catch{root.textContent='这组棋谱无法还原，已保留原有成绩。'}
}
on('compare',compare)
function draw(){
 const f=current(),v=outcome(),back=!study&&index<line.length-1
 const a=Math.ceil(index/2),remaining=c.limit-a
 const end=study?m.verdict(f):back?null:v
 q('subjects').innerHTML=kinds.map(t=>'<button id="pick'+t+'" aria-pressed="'+(t===k)+'">'+name(t)+'<span>'+count(t)+'/5</span></button>').join('')
 for(const t of kinds)on('pick'+t,()=>go(t===k?id:ids.find(i=>cards[i].k===t&&(!row(i).clean||row(i).review))??kinds.indexOf(t)*5))
 copy('number','限手挑战 · 第 '+(c.index+1)+' / 5 关')
 copy('badge',study?'拆招中':v?.win&&!back?(used?'跟练通过':count()===20?'全关掌握':count(k)===5?'本项全通':'独立过关'):title(id))
 q('fuel').innerHTML=Array.from({length:c.limit},(_,j)=>'<i class="'+(j<a?'spent':'')+'"></i>').join('')
 q('fuel').setAttribute('aria-label','剩余 '+remaining+' 步')
 q('arena').dataset.mode=study?'study':end?.win?'won':end?'lost':'play'
 copy('turn',study?end?'示范结束':canDefend()?'你执'+m.g.names[1]+'防守':'示范方进攻':back?'棋谱回看':v?v.win?'挑战成功':'挑战结束':busy?'本机计算中':error?'计算中断':'轮到你 · '+m.g.names[0])
 copy('legend',study?'拆招不影响成绩':back?'回看中':used?'借助提示':'独立挑战')
 copy('round','已用 '+a+' / '+c.limit+' 步')
 copy('caption',study?'拆招棋谱':'实战棋谱')
 copy('mistakes','待重练 '+pending().length)
 copy('paths','选关 '+count()+'/20')
 const r=row(id)
 copy('record',r.clean?'独立 '+r.clean+' 次 · 最佳 '+r.best+' 步':r.help?'跟练通过 '+r.help+' 次':r.fail?'已尝试 '+r.fail+' 次':'本机保存进度')
 q('compare').hidden=!(v&&r.miss&&(r.solve||r.guided))
 copy('memory',warning())
 const rail=q('moves');rail.replaceChildren()
 track().forEach((item,i)=>{
  const b=document.createElement('button')
  b.textContent=i?i+' '+item.label:'起点'
  b.className=i&&!(i%2)?'rival':''
  b.dataset.step=i;b.setAttribute('aria-pressed',String(index===i));b.disabled=!!busy||!!error
  b.onclick=()=>jump(i);rail.append(b)
 })
 actions();comment();board();setControls(!!v?.win&&!used)
}
function dialog(title){
 copy('sheetTitle',title)
 const root=q('details');root.replaceChildren()
 q('sheet').showModal();q('sheet').scrollTop=0
 return root
}
function menu(only){
 read()
 const root=dialog(only?'待重练':'限手挑战 · 选关')
 root.innerHTML='<div class="totals"><div><b>'+count()+'</b>独立通过</div><div><b>'+ids.filter(i=>row(i).help&&!row(i).clean).length+'</b>仅跟练通过</div><div><b>'+pending().length+'</b>待重练</div></div>'
 if(only&&!pending().length)root.insertAdjacentHTML('beforeend','<p>暂时没有待重练的关卡。挑战未过或使用提示后，关卡会出现在这里。</p>')
 for(const t of kinds){
  const list=(only?pending():ids).filter(i=>cards[i].k===t)
  if(!list.length)continue
  const section=document.createElement('section');section.className='chapter'
  section.innerHTML='<h3>'+name(t)+'<small>独立 '+count(t)+' / 5</small></h3>'
  for(const i of list){
   const b=document.createElement('button'),r=row(i)
   b.className='mission '+(r.review?'pending':r.clean?'passed':'')
   b.dataset.stage=i;b.setAttribute('aria-current',String(i===id))
   b.innerHTML='<b>'+(cards[i].index+1)+' · '+cards[i].title+'</b><span>'+cards[i].limit+' 步</span><span>'+(r.best?'最佳 '+r.best+' 步':'')+'</span><span>'+title(i)+'</span>'
   b.onclick=()=>go(i);section.append(b)
  }
  root.append(section)
 }
}
on('rules',()=>{
 dialog('如何挑战').innerHTML='<p>四种棋各五关。只算你自己的步数。可以选择任何合法走法，达到目标即通过。对手用本机 AI 临场选择应手，实际难度会随走法变化。</p><p>国际象棋由 Stockfish 10 应手，其余采用站内棋类程序。围棋在 9 路练习提子，白方优先为目标块争取更多气，五子棋使用 13 路自由规则。评测分与普通战绩不受影响。</p><p>点提示后本次算跟练。未通过或点过提示的关会加入待重练，重新开始并独立通过后移出。成绩在本机保存，未完成的棋谱只在当前标签页保存。每关在本机保留最近一次结束的对局、最近未过、最近跟练通过和独立最佳。挑战结束后，有两种结果即可在棋谱下方对照解法。</p><p>结束后点棋谱回看，或选「换边拆招」。试着用不同走法防守，再点「示范进攻」。拆招使用教学路线，和实战 AI 的选择可能不同。</p>'
})
on('paths',()=>menu(false));on('mistakes',()=>menu(true))
on('flip',()=>{flip=!flip;board()});on('close',()=>q('sheet').close())
window.addEventListener('pagehide',halt)
window.addEventListener('pageshow',e=>{if(e.persisted)load(id)})
read()
const url=new URLSearchParams(location.search),stage=url.get('stage'),game=url.get('game')
go(stage!==null&&ids.includes(+stage)?+stage:kinds.includes(game)?(cards[last()].k===game?last():kinds.indexOf(game)*5):last())
