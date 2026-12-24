import {paint,square} from './grid.js?rev=zc12'
const q=id=>document.getElementById(id),equal=(a,b)=>String(a)===String(b)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(id,text,cls='')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>'
const options=(list,current)=>list.map((v,i)=>'<option value="'+i+'" '+(current===i?'selected':'')+'>'+v+'</option>').join('')
function action(id,f){if(q(id))q(id).onclick=f}
let timer
function toast(msg){
 q('notice').textContent=msg;q('notice').hidden=false
 clearTimeout(timer);timer=setTimeout(()=>q('notice').hidden=true,2900)
}
function modal(title,html){
 q('dialogTitle').textContent=title;q('content').innerHTML=html
 if(!q('modal').open)q('modal').showModal()
 q('modal').scrollTop=0
}
function download(obj,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
 a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
function themes(){
 const colors=Tempo.get('roomStyle',{})
 const palettes={'白昼':['#ffffff','#ffffff','#213832','#17674e'],'简约':['#f3f4f5','#ffffff','#202531','#374151'],'松林':['#10221f','#1a302b','#edf5ec','#bade8e'],'深海':['#101826','#1d2839','#ddedff','#94cbff'],'胡桃':['#281e1b','#392d27','#f7eadd','#e9bb86'],'薰衣草':['#f5f3fa','#ffffff','#392f54','#695597']}
 let shared=Tempo.get('settings',{}).colors
 let palette=colors.palette||shared?.slice(0,4)||palettes['白昼'],wood=colors.wood||'#edcc93',piece=colors.piece||0
 function light(v){let [r,g,b]=v.slice(1).match(/../g).map(x=>parseInt(x,16));return r*.3+g*.59+b*.11>148}
 function apply(save){
  const d=document.documentElement.style
  palette.forEach((x,i)=>d.setProperty('--'+['bg','panel','text','accent'][i],x))
  d.setProperty('--ink',light(palette[3])?'#192b26':'#fff')
  d.setProperty('--wood',wood);d.setProperty('--stroke',light(wood)?'#684725':'#fff0ca')
  d.colorScheme=light(palette[0])?'light':'dark'
  d.setProperty('--warn',light(palette[0])?'#b34527':'#ffa889')
  document.body.dataset.piece=piece
  if(save)Tempo.put('roomStyle',{palette,wood,piece})
 }
 apply(false)
 action('look',()=>{
  modal('外观设置','<div class="row wrap">'+Object.keys(palettes).map((s,i)=>btn('skin'+i,s)).join('')+'</div><h3>自定义配色</h3><div class="row wrap">'+['背景','面板','文字','强调色','棋盘'].map((s,i)=>'<label>'+s+' <input type="color" id="color'+i+'" value="'+(i===4?wood:palette[i])+'"></label>').join('')+'</div><h3>棋子风格</h3><select id="pieces">'+options(['立体','平面','墨印'],piece)+'</select>')
  Object.values(palettes).forEach((p,i)=>action('skin'+i,()=>{palette=p.slice();apply(true);q('look').click()}))
  for(let i=0;i<5;i++)q('color'+i).oninput=e=>{if(i===4)wood=e.target.value;else palette[i]=e.target.value;apply(true)}
  q('pieces').onchange=e=>{piece=+e.target.value;apply(true)}
 })
}
export function mount(root,k,g){
 const name=Tempo.catalog[k][0],get=(key,d)=>Tempo.get(k+'.'+key,d),put=(key,v)=>Tempo.put(k+'.'+key,v)
 const entry=Tempo.intent()
 root.innerHTML='<header class="roomHead"><span class="roomBrand">Z·Chess</span>'+btn('home','‹　换棋')+'<strong>'+name+'</strong><nav id="modes"></nav><div class="row">'+btn('library','战绩')+btn('look','外观')+'</div></header><main class="room"><aside id="left"></aside><section class="stage"><div class="spread" id="north"></div><div id="board"></div><div class="spread" id="south"></div></section></main><dialog id="modal"><div class="spread"><h2 id="dialogTitle"></h2>'+btn('close','✕')+'</div><div id="content"></div></dialog><div id="notice" role="status" hidden></div>'
 action('close',()=>q('modal').close())
 action('home',Tempo.home)
 themes()
 if(g.puzzle)return g.puzzle({q,get,put,btn,esc,modal,toast,action,options,download,name,k})
 const names=g.names,who=t=>names[t===1?0:1],practice=(g.courses||[]).slice(),baseCount=practice.length,levels=['入门','进阶','挑战']
 const make=(n,mode='play',side=1,level=1)=>({id:crypto.randomUUID(),game:k,date:Date.now(),n,side,level,mode,...(g.dice?{quickLaunch:get('quickLaunch',true)}:{}),moves:[],notes:{},reviewed:false,replayed:false})
 const label=(s,m)=>m[0]===-2?'认输':g.label?g.label(s,m):square(m[1],s.n,g.columns)
 const move=(s,m)=>m[0]===-2?{...s,win:-s.t,end:who(s.t)+'认输'}:g.play(s,m)
 const done=s=>s.win!==undefined
 let book=get('book',[]),earned=get('earned',{}),auto=get('auto',false),active,game,states,at,view='',lesson=-1,quiz=false,flip=false
 const notebooks=['go','five','xiang'].includes(k)
 let workbook=null,reading=false
 let chain=null,marking=null,numbers=get('numbers',false)
 let precise=get('precise',false),chosen=null,tip=null,allowed=[],showArea=false,roll=0,worker,request=0,botTimer,film,branch=null,analyses={},scanning=false,watchdog,lightMode=false,scanID=0,assisted=false
 const state=()=>branch?branch.state:states[at]
 const turn=()=>state().t
 const size=g.sizes?.[0]||g.make().n
 const preferred=()=>g.sizes?.includes(get('boardSize',0))?get('boardSize',0):size
 const check=(obj,strict=true)=>{
  if(!obj||obj.game!==k||!Array.isArray(obj.moves)||obj.moves.length>1200||!(g.sizes||[size]).includes(obj.n))throw Error('棋盘或格式错误')
  const clean=make(obj.n,obj.mode==='free'?'free':'play',obj.side===-1?-1:1,[0,1,2].includes(obj.level)?obj.level:1)
  if(typeof obj.id==='string'&&/^[0-9a-f-]{36}$/i.test(obj.id))clean.id=obj.id
  clean.title=typeof obj.title==='string'?obj.title.trim().slice(0,64):''
  clean.date=Number.isFinite(obj.date)&&Math.abs(obj.date)<8e15?obj.date:Date.now()
  clean.reviewed=!!obj.reviewed;clean.replayed=!!obj.replayed
  if(g.dice)clean.quickLaunch=obj.quickLaunch===true
  let stack=[g.make(obj.n,clean.quickLaunch)]
  for(let m of obj.moves){
   let s=stack.at(-1)
   if(done(s)||!Array.isArray(m)||!m.every(Number.isInteger)||m.length!==(g.dice&&m[0]!==-2?3:2))throw Error('棋谱格式错误')
   if(strict&&!equal(m,[-2,-2])&&(!(g.dice?m[2]>=1&&m[2]<=6:true)||!(g.valid?g.valid(s,m):g.legal(s,m[2]).some(a=>equal(a,m)))))throw Error('第 '+stack.length+' 步不合法')
   stack.push(move(s,m));clean.moves.push(m)
   if(typeof obj.notes?.[stack.length-1]==='string')clean.notes[stack.length-1]=obj.notes[stack.length-1].slice(0,800)
  }
  if(g.adjudicate&&stack.at(-1).pass===2){
   const final=g.adjudicate(stack.at(-1),obj.dead||[])
   stack[stack.length-1]=final;clean.dead=final.dead
   if(obj.provisional===true)clean.provisional=true
  }
  if(g.dice&&Number.isInteger(obj.pendingDie)&&obj.pendingDie>=1&&obj.pendingDie<=6&&!done(stack.at(-1)))clean.pendingDie=obj.pendingDie
  clean.win=stack.at(-1).win
  return [clean,stack]
 }
 function syncBook(){
  const fresh=get('book',[])
  if(!Array.isArray(fresh))return
  for(const r of new Set([active,game])){
   if(!r||r.mode==='lesson')continue
   const remote=fresh.find(x=>x.id===r.id)
   if(!remote)continue
   if(remote.n!==r.n||JSON.stringify(remote.moves)!==JSON.stringify(r.moves)){
    const prior=book.find(x=>x.id===r.id)
    if(!prior||JSON.stringify(prior.moves)!==JSON.stringify(remote.moves))r.id=crypto.randomUUID()
   }else{
    r.replayed||=remote.replayed;r.reviewed||=remote.reviewed
    r.title=remote.title||'';r.notes={...remote.notes,...r.notes}
   }
  }
  book=fresh
 }
 window.addEventListener('storage',e=>{if(e.key==='tempo.'+k+'.book')syncBook()})
 window.addEventListener('pageshow',e=>{if(e.persisted)syncBook()})
 function save(r=game){
  if(!r.moves.length||r.mode==='lesson')return
  const next=[structuredClone(r),...book.filter(x=>x.id!==r.id)].sort((a,b)=>b.date-a.date)
  const ok=put('book',next)
  if(!ok)toast('本机空间不足，请导出 JSON 备份')
  book=next;return ok
 }
 function persist(){
  if(view||lesson>=0)return
  active=game
  if(!put('active',active))toast('无法自动保存，请导出备份')
  if(done(state())||book.some(r=>r.id===active.id))save()
 }
 function cancel(){
  workbook?.flush()
  clearTimeout(botTimer);clearTimeout(watchdog);scanID++;worker?.terminate();worker=null;request++;scanning=false
  clearInterval(film);film=null
 }
 function reset(){
  chosen=tip=chain=marking=null;branch=null;showArea=false;roll=0
 }
 function open(r,kind='',id=-1,test=false,verified=null,position=null,fromShelf=false){
  cancel();reset();q('modal').close()
  workbook=null;reading=notebooks&&kind==='review'
  lesson=id;quiz=test;assisted=false;view=kind;analyses={}
  ;[game,states]=verified||check(r,false)
  if(id>=0)game.mode='lesson'
  if(!kind&&g.dice)roll=game.pendingDie||0
  flip=game.side<0&&!g.stones&&!g.dice
  at=kind==='replay'?0:kind==='review'?Math.min(1,game.moves.length):game.moves.length
  if(kind&&position!==null)at=Math.min(game.moves.length,Math.max(0,position))
  if(kind){
   game[kind==='review'?'reviewed':'replayed']=true
   save()
   if(active?.id===game.id){active=game;put('active',active)}
  }else persist()
  draw()
  if(reading)loadReport(game,fromShelf)
  if(kind==='replay'&&position===null)toggleFilm()
 }
 function start(n=game.n,mode=game.mode,side=game.side,level=game.level){
  if(active?.moves.length)save(active)
  if(g.sizes)put('boardSize',n)
  open(make(n,mode,side,level))
 }
 function restore(){open(active||make(size))}
 function newDialog(mode='play'){
  modal('新对局','<p>'+esc(g.rules)+'</p><div class="settings">'+(g.sizes?'<label>棋盘<select id="size">'+options(g.sizes.map(n=>n+' × '+n),g.sizes.indexOf(preferred()))+'</select></label>':'')+
   (g.dice?'<label>起飞规则<select id="launchRule">'+options(['轻松 · 2、4、6 起飞','经典 · 6 起飞'],get('quickLaunch',true)?0:1)+'</select></label>':'')+
   '<label>模式<select id="kind">'+options(['人机实战','双人 / 自由摆演'],mode==='free'?1:0)+'</select></label><label>执方<select id="side">'+options(names,game.side<0?1:0)+'</select></label><label>AI 难度<select id="level">'+options(levels,game.level)+'</select></label></div>'+btn('begin','开始对局','primary'))
  action('begin',()=>{
   if(g.dice)put('quickLaunch',q('launchRule').value==='0')
   start(g.sizes?g.sizes[+q('size').value]:size,+q('kind').value?'free':'play',+q('side').value?-1:1,+q('level').value)
  })
 }
 async function tactics(){
  if(practice.length===baseCount){
   try{const {challenges}=await import('./challenges.js?rev=zc11');practice.push(...challenges(k))}catch{return toast('载入题库失败，请重试')}
  }
  modal('关键一步','<p>从实战形状中找出关键的一手。首次独立答对后记入进度。</p><div class="tactics">'+practice.slice(baseCount).map((c,j)=>btn('task'+j,(earned[baseCount+j]?'✓ ':'')+c.title)).join('')+'</div>')
  for(let j=0;j<16;j++)action('task'+j,()=>study(baseCount+j,true))
 }
 function lessons(from=0){
  modal('新手教程与开局','<p>按顺序练习双方走法。通过无提示测验后点亮勾号。已通过 '+practice.slice(0,baseCount).filter((c,i)=>earned[i]).length+' / '+baseCount+'</p>'+practice.slice(0,baseCount).map((c,i)=>'<div class="lessonrow">'+btn('course'+i,(earned[i]?'✓ ':'')+c.title)+btn('quiz'+i,'测验')+'</div>').join(''))
  practice.forEach((c,i)=>{
   action('course'+i,()=>study(i));action('quiz'+i,()=>study(i,true))
  })
  if(['xiang','go','five'].includes(k)){
   q('content').insertAdjacentHTML('afterbegin',btn('school','四棋学堂 · 分级练习 ↗','primary'))
   action('school',()=>location.href='path.html?rev=zc12&game='+k)
  }
  if(from)q('course'+from)?.scrollIntoView({block:'center'})
 }
 function study(i,test=false){const c=practice[i],r=make(c.n||size);if(c.task)r.moves=c.moves.slice(0,-1);open(r,'',i,test||!!c.task)}
 function rollDice(){
  if(roll)return
  roll=1+Math.floor(Math.random()*6)
  if(!branch){game.pendingDie=roll;persist()}
  draw()
 }
 function ask(s,l,actual,cb){
  clearTimeout(watchdog)
  const token=++request,pos=g.dice?{...s,roll:actual?.[2]||roll}:s
  function fallback(){
   if(token!==request)return
   clearTimeout(watchdog);worker?.terminate();worker=null
   if(!lightMode)toast('后台计算暂不可用，已切换轻量分析')
   lightMode=true
   watchdog=setTimeout(()=>{
    if(token!==request)return
    let rows
    try{rows=g.analyze(pos,0,actual)}catch{
     scanning=false
     updateScan()
     if(q('analysis'))q('analysis').textContent='此局面暂时无法分析，请切换步数重试。'
     toast('计算失败，可重试或悔棋');return
    }
    const real=rows.find(r=>equal(r.m,actual))
    cb({rows:rows.slice(0,3),real,loss:real?Math.round(Math.max(0,rows[0].v-real.v)):null})
   },0)
  }
  if(lightMode)return fallback()
  try{
   if(!worker)worker=new Worker('./think.js?rev=zc11')
   worker.onmessage=e=>{
    if(token!==request||e.data.token!==token)return
    clearTimeout(watchdog)
    if(e.data.error)return fallback()
    cb(e.data)
   }
   worker.onerror=e=>{e.preventDefault();fallback()}
   watchdog=setTimeout(fallback,12000)
   worker.postMessage({k,s:pos,l,actual,token})
  }catch{fallback()}
 }
 function bot(){
  if(g.dice&&!roll){rollDice();return}
  const s=state()
  ask(s,game.level,null,({rows})=>{
   if(!rows.length)return
   let r=rows[0]
   if(game.level===0&&rows.length>1&&Math.random()<.32&&r.v-rows[1].v<350)r=rows[1]
   if(g.legal(s,roll).some(m=>equal(m,r.m)))commit(r.m)
  })
 }
 function show(m){tip=m;board()}
 function hint(){
  if(lesson>=0){assisted=true;show(practice[lesson].moves[at]);q('advice').textContent='试试 '+label(state(),tip);return}
  if(g.dice&&!roll)return toast('请先掷骰子')
  q('advice').textContent='正在计算候选走法…'
  const s=state()
  ask(s,Math.max(1,game.level),null,({rows})=>{
   if(!rows.length)return
   show(rows[0].m)
   q('advice').innerHTML='<div class="row wrap">'+rows.map((r,i)=>btn('choice'+i,label(s,r.m))).join('')+'</div><p id="why"></p>'
   rows.forEach((r,i)=>action('choice'+i,()=>{show(r.m);q('why').textContent=r.why}))
   q('choice0').click()
  })
 }
 function pick(i){
  const s=state()
  if(g.chain&&s.b[i]){
   chosen=null
   if(marking){
    const cells=g.chain(s,i).cells
    marking=marking.includes(i)?marking.filter(j=>!cells.includes(j)):marking.concat(cells)
    q('deadText').textContent=g.adjudicate(s,marking).end;board();return
   }
   chain=chain?.cells.includes(i)?null:g.chain(s,i)
   if(chain)toast(who(s.b[i])+' · '+chain.cells.length+' 子 · '+chain.libs.size+' 口气')
   board();return
  }
  if(chain){chain=null;board()}
  if(g.dice&&!roll&&q('boardRoll'))return toast('请先掷骰子')
  if(!allowed.length)return
  let m=g.stones?allowed.find(m=>m[1]===i):g.dice?allowed.find(m=>m[0]===i):allowed.find(m=>m[0]===chosen&&m[1]===i)
  if(m&&g.stones&&precise&&chosen!==i){chosen=i;board();q('south').lastChild.textContent=label(state(),m)+' · 再点一次确认';return}
  if(m)return commit(m)
  if(g.dice){
   const landings=allowed.filter(m=>m[1]===i)
   if(landings.length===1)return commit(landings[0])
   return toast(allowed[0][0]<0?'暂无可动飞机，即将自动跳过':'请点亮起的飞机，或选择对应的编号')
  }
  if(g.stones)return toast(state().b[i]?'此处已有棋子':'此处禁入或全局同形')
  if(g.explain&&chosen!==null&&i!==chosen&&s.b[i]*s.t<=0){toast(g.explain(s,chosen,i));return}
  chosen=chosen===i?null:allowed.some(m=>m[0]===i)?i:null
  board()
 }
 function commit(m){
  if(!m)return
  if(lesson>=0&&!equal(m,practice[lesson].moves[at])&&!(practice[lesson].task&&k==='xiang'&&g.play(state(),m).end==='将死')){
   if(quiz)assisted=true
   toast(practice[lesson].task?'这步还没有达到目标，请再试一次':'这步合法，但与本课路线不同，请再试一次');chosen=null;board();return
  }
  cancel()
  if(branch){const first=!branch.path.length;if(branch.plan&&!equal(branch.plan[branch.path.length],m))branch.plan=null;branch.state=move(branch.state,m);branch.path.push(m);chosen=tip=null;roll=0;draw();if(first&&!branch.plan?.length&&analyses[at]?.rows.length){let best=analyses[at].rows[0];q('advice').textContent=(equal(m,best.m)?'答对了！':'推荐 '+label(states[at-1],best.m)+'。')+best.why}return}
  let next=move(state(),m)
  if(g.dice)delete game.pendingDie
  game.moves.push(m);states.push(next);game.date=Date.now();game.win=next.win;at++
  if(g.adjudicate&&next.pass===2)game.provisional=true
  game.replayed=game.reviewed=false
  if(lesson>=0&&at===practice[lesson].moves.length&&quiz&&!assisted){earned[lesson]=true;put('earned',earned)}
  reset();persist();draw(done(next)&&lesson<0)
 }
 function undo(){
  if(!at)return
  if(branch){const undone=branch.path.pop();branch.state=branch.path.reduce(move,states[branch.base]);chosen=tip=null;roll=undone?.[2]||0;draw();return}
  if(done(state())||book.some(x=>x.id===game.id))game.id=crypto.randomUUID()
  let lastDie=roll
  do{states.pop();lastDie=game.moves.pop()[2]||lastDie;delete game.notes[at];at--}while(at&&game.mode==='play'&&turn()!==game.side)
  delete game.dead;delete game.provisional;game.win=undefined;game.replayed=game.reviewed=false;game.date=Date.now()
  reset()
  if(g.dice&&lastDie)game.pendingDie=roll=lastDie
  persist();draw()
 }
 function board(){
  const s=state(),last=branch?branch.path.at(-1):game.moves[at-1]
  const labels=[]
  if(numbers&&g.stones){
   const path=branch?game.moves.slice(0,branch.base).concat(branch.path):game.moves.slice(0,at)
   path.forEach((m,i)=>{if(m[1]>=0&&s.b[m[1]])labels[m[1]]=i+1})
  }
  paint(q('board'),k,g,s,{flip,labels,selected:chosen,landings:g.dice?allowed.map(m=>m[1]):null,targets:g.dice?allowed.map(m=>m[0]):allowed.filter(m=>m[0]===chosen).map(m=>m[1]),last,tip,chain,dead:marking||s.dead,area:showArea||g.area&&s.pass===2?g.area?.(s,marking||s.dead):null},pick,(a,d)=>{const m=allowed.find(m=>m[0]===a&&m[1]===d);if(m)commit(m);else if(g.explain&&a!==d&&allowed.some(x=>x[0]===a)&&s.b[d]*s.t<=0)toast(g.explain(s,a,d))})
  if(g.selection){
   const options=allowed.filter(m=>m[0]===chosen)
   q('south').lastChild.textContent=options.length?g.selection(s,chosen,options):'第 '+at+' 步'
   if(g.ranks)document.querySelectorAll('#ranks b').forEach(el=>el.classList.toggle('active',chosen!==null&&el.textContent===g.sym(s.b[chosen])))
  }
  if(g.dice){
   const live=(!view||branch)&&!done(s),mine=live&&(branch||game.mode==='free'||s.t===game.side)
   const die=live?roll:last?.[2],score=g.landed(s)
   const pips=['','5','19','159','1379','13579','134679'][die||0]
   const face='<span class="dieFace">'+Array.from({length:9},(_,i)=>'<i'+(pips.includes(String(i+1))?' class="pip"':'')+'></i>').join('')+'</span>'
   const text=die?die+' 点':live?(mine?'掷骰子':'AI 掷骰'):done(s)?'已结束':'起点'
   q('board').insertAdjacentHTML('beforeend','<div class="flightHUD '+(flip?'reverse':'')+'">'+
    (mine&&!die?btn('boardRoll',face+text,'dieBox'):'<div class="dieBox rolled">'+(die?face:'')+text+'</div>')+
    '<div class="airScore">已到达<b>红 '+score[0]+' / 4</b><b>蓝 '+score[1]+' / 4</b></div></div>')
   action('boardRoll',rollDice)
  }
 }
 function result(r){
  if(r.provisional)return '待确认数子'
  if(r.win===undefined)return '未终局'
  if(!r.win)return '和棋'
  return r.mode==='play'?r.win===r.side?'胜利':'负局':who(r.win)+'胜'
 }
 function history(){
  let list=game.moves.map((m,i)=>'<button data-at="'+(i+1)+'" class="'+(i+1===at?'on ':'')+(analyses[i+1]?.loss>=g.scale?'miss':'')+'">'+(i+1)+'. '+esc(label(states[i],m))+(game.notes[i+1]?' •':'')+'</button>').join('')
  q('steps').innerHTML=list||'<small>棋谱将在这里记录。</small>'
  q('steps').onclick=e=>{let i=+e.target.dataset.at;if(i&&lesson<0){if(!view){save();open(game,'review')}jump(i)}}
  let current=q('steps').querySelector('.on')
  if(current)q('steps').scrollTop=current.offsetTop-32
 }
 function visit(id,text,seen){return btn(id,(seen?'✓ ':'')+text,seen?'visit seen':'visit')}
 function memo(){
  if(film)toggleFilm()
  modal('第 '+at+' 步 · 笔记','<textarea id="note" rows="6" maxlength="800"></textarea>'+btn('write','保存笔记','primary'))
  q('note').value=game.notes[at]||''
  action('write',()=>{
   const str=q('note').value.trim()
   if(str)game.notes[at]=str;else delete game.notes[at]
   if(active.id===game.id){active=game;put('active',active)}
   save();q('modal').close();draw()
  })
 }

 function settle(dead){
  const final=g.adjudicate(state(),dead)
  game.dead=final.dead;game.win=final.win;states[at]=final
  delete game.provisional
  marking=null;persist();draw(true)
 }
 function loadRecord(r){
  let verified
  try{verified=check(r)}catch{toast('棋谱有误，当前局已保留。');return false}
  if(active?.moves.length&&active.id!==r.id&&!save(active))return false
  if(!put('active',verified[0])){toast('无法切换，当前局已保留。');return false}
  open(verified[0],'',-1,false,verified)
  return true
 }
 function battleReport(){
  const past=!!view
  const adjust=!past&&g.adjudicate&&state().pass===2
  return {k,g,names,label,states,moves:game.moves,vs:game.mode==='play',side:game.side===1?0:1,
   past,pending:!!game.provisional,modal,pause:()=>{if(film)toggleFilm()},
   jump:i=>open(game,'replay',-1,false,null,i),
   replay:i=>{open(game,'replay',-1,false,null,i);toggleFilm()},
   review:i=>open(game,'review',-1,false,null,i),
   resume:past&&game.provisional?()=>{if(loadRecord(game))q('dead').click()}:null,
   adjust:adjust?()=>q('dead').click():null,
   seal:adjust?()=>settle(state().dead||[]):null,
   again:past?null:()=>{
    if(!save())return
    const next=make(game.n,game.mode,game.side,game.level)
    if(g.dice)next.quickLaunch=game.quickLaunch
    open(next)
   }}
 }
 function draw(fresh=false){
  cancel()
  let s=state(),c=practice[lesson],finish=done(s),over=c&&c.moves.length===at,ai=!view&&!c&&!finish&&game.mode==='play'&&s.t!==game.side
  let can=(!view||branch)&&!finish&&!over&&!ai
  allowed=can?g.legal(s,roll):[]
  let t=flip?-1:1
  q('north').innerHTML='<b>'+who(-t)+(game.mode==='play'?(-t===game.side?' · 我':' · AI'):'')+'</b><small>'+esc(g.status?.(s)||'')+'</small>'
  q('south').innerHTML='<b>'+who(t)+(game.mode==='play'?(t===game.side?' · 我':' · AI'):'')+'</b><small>'+s.n+(g.rows?' × '+g.rows:g.sizes?' 路':'')+'　·　第 '+at+' 步</small>'
  if(g.sizes&&!view&&!c){
   const sizes=document.createElement('select')
   sizes.id='boardSize';sizes.setAttribute('aria-label','棋盘大小，切换后开始新局')
   sizes.innerHTML=options(g.sizes.map(n=>n+' × '+n+(n===size?' 标准':'')),g.sizes.indexOf(s.n))
   sizes.onchange=()=>{const n=g.sizes[+sizes.value];if(at&&!done(s)&&!confirm('当前棋局会保存到战绩。切换棋盘并开始新局？')){sizes.value=g.sizes.indexOf(s.n);return}start(n)}
   q('north').append(sizes)
  }
  if(g.layout)q('south').lastChild.textContent='第 '+at+' 步'
  if(g.dice){
   q('north').lastChild.textContent=at?'上一步　'+who(states[at-1].t)+' '+label(states[at-1],game.moves[at-1]):s.quickLaunch?'轻松 · 2、4、6 起飞':'经典 · 6 起飞'
  }
  board()
  q('modes').innerHTML=(practice.length?btn('study','新手教程',c?'on':'')+btn('opening','开局训练')+btn('tactics','关键一步'):'')+btn('match','人机实战',!view&&game.mode==='play'?'on':'')+btn('free','双人摆演',!view&&game.mode==='free'?'on':'')+btn('rules','规则')
  if(['flight','star','jungle'].includes(k)){
   q('modes').insertAdjacentHTML('afterbegin',btn('starter','新手教程'))
   action('starter',()=>location.assign('starter.html?rev=zc27&game='+k))
  }
  if(practice.length){
   for(const [id,text] of Object.entries({study:'教程',opening:'开局',tactics:'战术',match:'人机',free:'双人'})){
    const button=q(id),label=button.textContent
    button.setAttribute('aria-label',label)
    button.innerHTML='<span class="navFull">'+label+'</span><span class="navShort">'+text+'</span>'
   }
  }
  action('match',()=>newDialog());action('free',()=>newDialog('free'));action('rules',()=>modal(name+' · 规则','<p>'+esc(g.rules)+'</p>'))
  action('tactics',tactics);action('study',()=>lessons());action('opening',()=>lessons(practice.findIndex(c=>!/^0?\d+ /.test(c.title))))
  const head=finish?(s.win?who(s.win)+'获胜':'和棋'):ai?'AI 正在思考…':who(s.t)+'走棋'
  let title=c?over?'本课完成':c.title:branch?'试走 · '+branch.path.length+' 步':view?view==='replay'?'原局回放':'AI 逐步复盘':head
  let tag=c?c.task?who(over?-s.t:s.t)+'　/　关键一步':(quiz?'独立测验':'跟练')+'　'+at+' / '+c.moves.length:view?(at?who(states[at-1].t)+'　'+label(states[at-1],game.moves[at-1]):'初始局面'):game.mode==='play'?(lightMode?'轻量 AI':'本地 AI')+'　/　'+(lightMode?'入门':levels[game.level]):'同屏双人'
  let desc=c?(over?(quiz?(assisted?'再独立完成一次即可通过测验。':'测验通过，已记入学习进度。'):'试试无提示测验，看看自己能否独立走完。'):c.text):finish?s.end||'已保存本局，可以查看回放或复盘。':view&&!branch?'':ai?'计算在本机完成，可随时悔棋。':g.dice?'先掷骰子，再点高亮的飞机。':g.stones?'在交叉点落子。': '先选'+who(s.t)+'棋子，再点高亮位置。'
  if(!view&&!finish&&!ai){
   if(g.preview)desc='点棋子，再点最终落点。可连续转向跳跃，鼠标悬停可预览路线。'
   if(g.ranks)desc='从强到弱，同级可吃。鼠能吃象，狮虎能跳河。'
  }
  if(s.pass===2&&game.provisional&&!view&&!c){
   title='待确认数子'
   desc='初算 · '+s.end+'。请核对死子后确认。'
  }
  const playing=g.dice&&can,skip=playing&&allowed[0]?.[0]===-1
  const planes=playing?g.choices(s,allowed):[]
  if(g.dice&&!finish&&(!view||branch)){
   tag+='　·　'+(s.quickLaunch?'2 / 4 / 6 起飞':'6 起飞')
   title=who(s.t)+(ai?' · AI':game.mode==='play'&&!view?' · 我的回合':'')+(roll?'　'+roll+' 点':'')
   desc=ai?(roll?g.legal(s,roll)[0][0]<0?'没有可用飞机，自动跳过。':'正在选择飞机…':'正在掷骰…'):!roll?'点击棋盘上的骰子，或按空格键。':skip?'没有可移动的飞机，即将自动跳过。':'点亮起的飞机或下方编号。虚线圈是落点。'+(roll===6?'走完可再掷一次。':'')
  }
  const flightActions=!playing?'':'<div class="airActions">'+(!roll?btn('roll','掷骰子','primary'):skip?btn('skip','立即跳过'):planes.map(({id,label})=>btn('plane'+id,'<b>'+id+' 号</b>'+label,'airChoice '+(s.t===1?'red':'blue'))).join(''))+'</div>'
  const panel='<div class="panel'+(playing?' airPanel':'')+'"><div class="kicker">'+esc(tag)+'</div><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p>'+flightActions
  let tools=(g.stones&&can?btn('precise',precise?'✓ 二次确认':'二次确认'):'')+(g.area&&can?btn('pass','停着'):'')+(g.area&&!finish?btn('area',showArea?'隐藏地域':'数子'):'')+btn('rotate','翻转')+(at&&!c?.task&&(!view||branch?.path.length)?btn('undo','悔棋'):'')+(can&&(!g.dice||roll&&!skip)?btn('hint','提示'):'')
  let content=''
  if(c){
   content=panel+'<div class="row wrap">'+(over?btn('exam','独立测验','primary')+(practice[lesson+1]&&!!practice[lesson+1].task===!!c.task?btn('next',c.task?'下一题':'下一课'):'')+btn('continue','自由续下'):tools+btn('demo','看示范'))+'</div><div id="advice"></div></div><div class="row wrap">'+btn('retry','重练')+btn('studyList','目录')+btn('leave','返回对局')+'</div>'
  }else if(view){
   content=panel+(branch?'<div class="row wrap">'+tools+btn('return','结束试走')+btn('continue','另存并续下')+'</div><div id="advice"></div>':'<input id="range" type="range" aria-label="回放进度" min="0" max="'+game.moves.length+'" value="'+at+'"><div class="row wrap">'+btn('first','|‹')+btn('prev','上一步')+btn('film','播放')+btn('next','下一步')+btn('last','›|')+'<select id="speed">'+options(['0.5×','1×','2×','4×'],get('speed',1))+'</select></div>'+(view==='review'?'<div id="reviewMeter"></div><div id="analysis"></div><div class="row wrap">'+(at?btn('try','从这步重下'):'')+btn('scan','整盘分析')+btn('errors','错题训练')+'</div>':'')+'<div class="row wrap">'+(view==='review'?btn('switch','只看回放'):btn('switch','转 AI 复盘','primary'))+btn('rotate','翻转')+btn('leave','返回当前局')+'</div>')+'</div>'
  }else{
   const bar='<div class="row wrap tools">'+tools+btn('save','保存')+btn('new','新局')+(g.dice&&game.moves.length&&!finish&&!ai?btn('resign','认输'):'')+'</div>'
   content=(g.dice?'':bar)+panel+
    (!finish?'<div id="advice"></div><div class="row wrap">'+(g.dice?'':'<label><input type="checkbox" id="auto" '+(auto?'checked':'')+'> 每步建议</label>')+(game.moves.length&&!ai&&!g.dice?btn('resign','认输'):'')+'</div>':'')+'</div>'+(g.dice?bar:'')
  }
  q('left').innerHTML=content+'<section class="panel"><div class="row wrap"><b>棋谱 · '+game.moves.length+'</b>'+(!c&&!branch?(at?btn('memo','笔记'):'')+(!view&&at?visit('watch','回放',game.replayed)+visit('review','复盘',game.reviewed):''):'')+'</div><p id="memoText"></p><div id="steps"></div></section><small>'+(view?'查看记录不会覆盖当前局':c?'学习进度保存在本机':'在此浏览器自动保存　·　战绩中可导出 JSON')+'</small>'
  if(g.ranks&&!view&&!finish){
   q('left').querySelector('.panel p').insertAdjacentHTML('beforebegin','<div id="ranks" aria-label="动物从强到弱">'+g.ranks.map(name=>'<b>'+name+'</b>').join('')+'</div>')
  }
  if(g.adjudicate&&s.pass===2&&!view&&!c){
   q('left').querySelector('.panel').insertAdjacentHTML('beforeend',marking?'<p>点整块棋标记或取消死子，确认后更新战绩。</p><b id="deadText">'+g.adjudicate(s,marking).end+'</b><div class="row wrap">'+btn('deadSave','确认数子','primary')+btn('deadCancel','取消')+'</div>':btn('dead','标记死子'))
   action('dead',()=>{chain=null;marking=(s.dead||[]).slice();draw()})
   action('deadSave',()=>settle(marking))
   action('deadCancel',()=>{marking=null;draw()})
  }
  if(!c&&!branch&&!marking&&done(states.at(-1))){
   const holder=q('left').querySelector('.panel')
   holder.insertAdjacentHTML('beforeend',btn('battleOpen',game.provisional?'查看数子预览':'终局战报 ↗',view?'':'primary'))
   Tempo.battle(q('battleOpen'),fresh===true&&!view,battleReport,toast)
  }
  if(g.stones){
   q('left').querySelector('section.panel .row').insertAdjacentHTML('beforeend',btn('showNumbers',numbers?'✓ 手数':'手数'))
   action('showNumbers',()=>{numbers=!numbers;put('numbers',numbers);q('showNumbers').textContent=numbers?'✓ 手数':'手数';board()})
  }
  q('memoText').textContent=game.notes[at]||''
  history()
  action('memo',memo);action('rotate',()=>{flip=!flip;draw()});action('hint',hint);action('undo',undo)
  action('roll',rollDice)
  planes.forEach(({id,a,d})=>{
   const el=q('plane'+id)
   const highlight=on=>[a,d].forEach(i=>q('board').querySelector('[data-i="'+i+'"]')?.classList.toggle('airFocus',on))
   el.onfocus=el.onpointerenter=()=>highlight(true)
   el.onblur=el.onpointerleave=()=>highlight(false)
   action('plane'+id,()=>pick(a))
  })
  action('skip',()=>commit(allowed[0]))
  action('precise',()=>{precise=!precise;put('precise',precise);chosen=null;draw()})
  action('pass',()=>commit([-1,-1]))
  action('area',()=>{
   showArea=!showArea;board();q('area').textContent=showArea?'隐藏地域':'数子'
   const [b,w]=g.area(s).counts
   toast(showArea?'黑 '+b+' · 白 '+w+'（仅按当前边界计，非终局预测）':'已隐藏地域')
  })
  action('new',()=>newDialog(game.mode));action('leave',restore)
  action('resign',()=>{if(confirm('确认认输并保存本局？'))commit([-2,-2])})
  action('save',()=>{if(at){if(save())toast('已保存，可在战绩中查看')}else toast('请先走棋')})
  action('watch',()=>open(game,'replay'));action('review',()=>open(game,'review'))
  action('retry',()=>study(lesson,quiz));action('exam',()=>study(lesson,true))
  action('studyList',()=>c.task?tactics():lessons(lesson))
  action('demo',()=>{assisted=true;commit(c.moves[at])})
  action('continue',()=>{
   if(active.moves.length)save(active)
   let r=make(game.n,'free')
   if(g.dice)r.quickLaunch=game.quickLaunch
   r.moves=branch?game.moves.slice(0,branch.base).concat(branch.path):game.moves.slice()
   open(r);save()
  })
  if(c){
   action('next',()=>study(lesson+1))
   if(!over&&!quiz){
    show(c.moves[at]);q('advice').textContent=who(s.t)+' · '+label(s,c.moves[at])
   }
  }else if(view&&!branch)reviewPanel()
  else if(branch){
   action('return',()=>{reset();draw()})
   if(branch.plan?.length){
    q('advice').innerHTML='<p>'+esc(line(states[branch.base],branch.plan))+'</p>'+btn('stepPV','推演下一手')
    q('stepPV').disabled=branch.path.length>=branch.plan.length
    action('stepPV',()=>commit(branch.plan[branch.path.length]))
   }
  }
  else{
   if(q('auto'))q('auto').onchange=e=>{auto=e.target.checked;put('auto',auto);draw()}
   if(ai)botTimer=setTimeout(bot,roll?650:380)
   else if(skip)botTimer=setTimeout(()=>commit(allowed[0]),1250)
   else if(auto&&can&&!g.dice){
    let previous=game.mode==='play'?at-1:at
    if(previous>0&&practice.length){
     const before=states[previous-1],actual=game.moves[previous-1]
     q('advice').textContent='正在对比上一步…'
     ask(before,1,actual,({rows,loss})=>{
      if(rows.length){
       let msg=document.createElement('p');msg.className='lastAdvice'
       msg.textContent='第 '+previous+' 步 '+label(before,actual)+' · '+(equal(rows[0].m,actual)?'与首选一致。':'可考虑 '+label(before,rows[0].m)+'。')+rows[0].why
       q('advice').before(msg)
      }
      hint()
     })
    }else hint()
   }
  }
 }
 function jump(i,playing=false){
  const run=playing&&!!film
  at=Math.max(0,Math.min(game.moves.length,i));reset();draw()
  if(run&&at<game.moves.length)toggleFilm()
 }
 function toggleFilm(){
  if(film){clearInterval(film);film=null;q('film').textContent='播放';return}
  if(at===game.moves.length)jump(0)
  q('film').textContent='暂停'
  film=setInterval(()=>jump(at+1,true),[2600,1300,650,325][get('speed',1)])
 }
 function reportRows(){
  return Object.keys(analyses).map(Number).sort((a,b)=>a-b).map(i=>{
   const r=analyses[i],s=states[i-1],m=game.moves[i-1],best=r.rows[0]
   const same=best&&equal(m,best.m),comparable=!r.light&&Number.isFinite(r.loss)&&!!best
   const focus=comparable&&r.loss>=g.scale
   return {i,side:s.t===1?0:1,move:label(s,m),best:same,comparable,focus,loss:r.loss,
    tag:!best?'认输':r.light?'轻量估算':same?'首选':focus?'建议重练':impact(r.loss),
    source:best?(r.light?'轻量估算':'本机启发式评分'):'',
    path:best?()=>line(s,best.pv)+'。'+best.why:null}
  })
 }
 function updateScan(){
  if(!workbook||!q('scan'))return
  workbook.refresh()
  q('scan').textContent=scanning?'暂停分析':Object.keys(analyses).length===game.moves.length?(Object.values(analyses).some(x=>x.light)?'复核轻量估算':'分析小结'):Object.keys(analyses).length?'继续整盘分析':'整盘分析'
 }
 function pauseStudy(){
  if(!scanning){if(film)toggleFilm();return}
  cancel()
  updateScan()
  if(q('analysis'))q('analysis').textContent='已暂停。继续时只计算缺少的步骤。'
 }
 async function loadReport(match,fromShelf){
  const active=()=>match===game&&view==='review'
  try{
   const mod=await import('./review-book.js?rev=zc34')
   if(!active())return
   workbook=mod.attach({game:match,k,host:()=>q('reviewMeter'),active,count:()=>Object.keys(analyses).length,
    busy:()=>scanning,run:()=>scan(),pause:pauseStudy,rows:reportRows,
    retry:()=>Object.values(analyses).some(x=>x.light),
    restore:data=>{analyses=data},
    jump(i,way){
     jump(i)
     if(way==='line')trial(analyses[i].rows[0].pv)
     if(way==='retry'){
      trial()
      q('advice').textContent='重做第 '+i+' 步，试着找出更好的走法。'
     }
    }})
   await workbook.load()
  }catch(e){
   console.warn('Review report unavailable',e)
   if(!active())return
   workbook=null
   if(q('reviewMeter'))q('reviewMeter').textContent='整盘报告暂不可用，仍可分析。'
  }
  if(!active())return
  reading=false
  if(branch)return
  reviewPanel()
  if(fromShelf&&workbook&&Object.keys(analyses).length){
   if(Object.keys(analyses).length===game.moves.length)workbook.open()
   else scan()
  }
 }
 function analyzeStep(i,cb,replace=false){
  if(analyses[i]&&!replace)return cb(analyses[i])
  const m=game.moves[i-1]
  const receive=r=>{
   analyses[i]=r
   workbook?.save(i,r,!scanning||i===game.moves.length)
   updateScan()
   cb(r)
  }
  if(m[0]===-2)return receive({rows:[],loss:0})
  ask(states[i-1],1,m,r=>receive(lightMode?{...r,light:true}:r))
 }
 function offerPractice(indices,batch=false){
  if(!['xiang','go','five'].includes(k))return
  const add=indices.filter(i=>analyses[i]?.rows?.length).slice(0,6)
  const el=document.createElement('div')
  el.className='row wrap labOffer'
  el.innerHTML=(add.length?btn('saveTurn',batch?'收录 '+add.length+' 个转折':'收录这一步'):'<small>未发现明显失误，可逐步挑选。</small>')+'<a href="lab.html?game='+k+'&rev=zc11">实战训练 ↗</a>'
  q('analysis').append(el)
  action('saveTurn',async()=>{
   const session=game,data=analyses
   try{
    const lab=await import('./lab-store.js?rev=zc11')
    if(el.isConnected)lab.collectInto(el,add.map(i=>lab.boardCard(k,session,i,data[i])))
   }catch{toast('无法加载实战训练，请稍后重试。')}
  })
 }
 function impact(loss){
  if(!Number.isFinite(loss))return '暂无可比估值'
  if(!loss)return '与首选同分'
  if(loss>=50000)return k==='go'?'涉及终局数子':'涉及胜负手'
  if(loss>=4*g.scale)return '候选差距较大'
  return loss>=g.scale?'建议对照两条路线':'候选评分接近'
 }
 function showReview(){
  if(!at){q('analysis').textContent='向前走一步查看实际走法与推荐。';return}
  q('analysis').textContent='正在分析第 '+at+' 步…'
  analyzeStep(at,({rows,loss,light})=>{
   const best=rows[0],s=states[at-1]
   if(!best){q('analysis').textContent='本手认输。';return}
   let msg=equal(best.m,game.moves[at-1])?'与首选一致':loss>=g.scale?'值得重练':'可选变化'
   q('analysis').innerHTML='<b>'+msg+'　·　推荐 '+esc(label(s,best.m))+'</b><p>'+esc(best.why)+'</p><small>'+(light?'轻量估算 · 仅供参考':impact(loss)+' · 本机启发式评分')+'</small><div class="row wrap">'+rows.map((r,i)=>btn('line'+i,label(s,r.m)+' ↗')).join('')+'</div><p>推演　'+esc(line(s,best.pv))+'</p>'
   rows.forEach((r,i)=>action('line'+i,()=>trial(r.pv)))
   offerPractice([at])
  })
 }
 function line(s,path){
  return path.map(m=>{let text=label(s,m);s=move(s,m);return text}).join(' → ')
 }
 function trial(path=[]){
  if(!at)return
  const base=at-1
  reset();branch={base,plan:path.slice(),path:path.slice(0,1),state:path.slice(0,1).reduce(move,states[base])}
  if(g.dice&&!path.length)roll=game.moves[base][2]||0
  draw()
 }
 function scan(test=false){
  cancel();scanning=true;updateScan()
  const recheck=workbook&&Object.keys(analyses).length===game.moves.length&&Object.values(analyses).some(x=>x.light)
  if(recheck)lightMode=false
  const currentScan=scanID
  let i=0
  function next(){
   if(!scanning||currentScan!==scanID)return
   while(i<game.moves.length&&analyses[i+1]&&!(recheck&&analyses[i+1].light))i++
   if(++i>game.moves.length){
    scanning=false;workbook?.flush();updateScan()
    const indices=Object.keys(analyses).map(Number).filter(j=>game.moves[j-1][0]!==-2&&(game.mode==='free'||states[j-1].t===game.side)).sort((a,b)=>analyses[b].loss-analyses[a].loss)
    let misses=indices.filter(j=>!analyses[j].light&&analyses[j].loss>=g.scale)
    if(test){
     if(!misses.length){toast('未发现明显失误');showReview();return}
     at=misses.find(j=>j>at)||misses[0];trial();q('advice').textContent='重做第 '+at+' 步，找一个更好的走法。';return
    }
    history()
    q('analysis').innerHTML='<b>已分析 '+game.moves.length+' 步 · '+(game.mode==='play'?'我方':'双方')+'建议重练 '+misses.length+' 步</b><div class="bars">'+indices.slice().sort((a,b)=>a-b).map(j=>'<button title="第 '+j+' 步 · '+impact(analyses[j].loss)+'" data-j="'+j+'" style="height:'+Math.min(60,6+analyses[j].loss/g.scale*21)+'px"></button>').join('')+'</div><div class="row wrap">'+indices.slice(0,4).map(j=>btn('error'+j,'第 '+j+' 步')).join('')+btn('export','分析 JSON')+'</div>'
    q('analysis').querySelector('.bars').onclick=e=>{if(e.target.dataset.j)jump(+e.target.dataset.j)}
    indices.slice(0,4).forEach(j=>action('error'+j,()=>jump(j)))
    action('export',()=>download({...game,analysis:analyses},name+'-分析'))
    offerPractice(misses,true)
    return
   }
   q('analysis').textContent='整盘分析　'+i+' / '+game.moves.length+'　·　切换步数可中止'
   analyzeStep(i,()=>setTimeout(next,0),recheck)
  }
  next()
 }
 function reviewPanel(){
  action('first',()=>jump(0));action('prev',()=>jump(at-1));action('next',()=>jump(at+1));action('last',()=>jump(game.moves.length))
  action('film',toggleFilm);action('switch',()=>{const i=at;open(game,view==='replay'?'review':'replay');jump(i||1)})
  q('speed').onchange=e=>{put('speed',+e.target.value);if(film){toggleFilm();toggleFilm()}}
  q('range').onpointerdown=()=>{if(film)toggleFilm()}
  q('range').oninput=e=>{q('range').setAttribute('aria-valuetext','第 '+e.target.value+' 步');q('left').querySelector('.kicker').textContent='第 '+e.target.value+' 步 / '+game.moves.length}
  q('range').onchange=e=>jump(+e.target.value)
  if(view==='review'){
   for(const id of ['try','scan','errors'])if(q(id))q(id).disabled=reading
   workbook?.refresh()
   if(reading){q('analysis').textContent='正在读取本机分析…';return}
   action('try',()=>trial());action('scan',()=>scanning?pauseStudy():scan());action('errors',()=>scan(true))
   updateScan();showReview()
  }
 }

 function library(){
  if(film)toggleFilm()
  workbook?.flush()
  if(active?.moves.length)save(active)
  const finished=book.filter(r=>!r.provisional&&r.win!==undefined&&r.mode==='play'),totals=['胜利','负局','和棋'].map(t=>finished.filter(r=>result(r)===t).length)
  modal(name+' · 本地战绩','<div class="scores">'+['人机完局','胜','负','和','胜率'].map((t,i)=>'<div><b>'+[finished.length,...totals,finished.length?Math.round(totals[0]*100/finished.length)+'%':'—'][i]+'</b>'+t+'</div>').join('')+'</div><small>仅保存在此浏览器。蓝色未看，灰色已看。可反复查看。</small><div class="row wrap">'+btn('backup','全部 JSON')+btn('import','导入 JSON')+'<input id="upload" hidden type="file" accept=".json"><select id="filter">'+options(['全部记录','未回放','未复盘','胜利','负局','和棋','未终局',...(g.adjudicate?['待确认数子']:[])],0)+'</select></div><input aria-label="搜索战绩" id="findGame" placeholder="搜索棋局名称、日期或笔记"><div id="records"></div>')
  action('backup',()=>download(book,name+'-战绩'))
  action('import',()=>q('upload').click())
  q('upload').onchange=async e=>{
   try{
    let file=e.target.files[0]
    if(!file)return
    if(file.size>4000000)throw Error('文件过大')
    let data=JSON.parse(await file.text())
    if(!Array.isArray(data))data=[data]
    if(!data.length||data.length>500||data.reduce((n,x)=>n+x.moves.length,0)>30000)throw Error('每次最多 500 局、合计 30000 步')
    const valid=[]
    for(let x of data){
     if(!x.moves?.length)throw Error('空记录')
     valid.push(check(x)[0])
     if(valid.length%5===0)await new Promise(resolve=>setTimeout(resolve,0))
    }
    const next=new Map(book.map(r=>[r.id,r]))
    const key=r=>JSON.stringify([r.n,r.mode,r.side,r.moves])
    for(let r of valid){
     let old=next.get(r.id)
     if(old&&key(old)!==key(r)){
      const same=[...next.values()].find(x=>x.date===r.date&&key(r)===key(x))
      r.id=same?.id||crypto.randomUUID();old=same
     }
     if(old)r={...old,reviewed:r.reviewed||old.reviewed,replayed:r.replayed||old.replayed,notes:{...r.notes,...old.notes},title:old.title||r.title}
     next.set(r.id,r)
    }
    const items=[...next.values()].sort((a,b)=>b.date-a.date)
    if(!put('book',items))throw Error('空间不足')
    book=items
    for(const current of new Set([active,game])){
     const updated=next.get(current?.id)
     if(updated&&key(current)===key(updated))Object.assign(current,{title:updated.title,notes:{...updated.notes},reviewed:updated.reviewed,replayed:updated.replayed})
    }
    put('active',active);history();library();q('dialogTitle').textContent='已导入 '+valid.length+' 条记录'
   }catch(err){q('dialogTitle').textContent=err.message==='空间不足'?'空间不足，请先导出备份':err.message.startsWith('每次')||err.message==='文件过大'?err.message:'导入失败，请检查棋种和棋谱';e.target.value=''}
  }
  function list(){
   const n=+q('filter').value,query=q('findGame').value.toLowerCase().trim()
   q('records').innerHTML=book.map((r,i)=>{
    if(![true,!r.replayed,!r.reviewed,...['胜利','负局','和棋','未终局','待确认数子'].map(x=>x===result(r))][n])return ''
    if(query&&![r.title,new Date(r.date).toLocaleString('zh-CN'),...Object.values(r.notes||{})].join(' ').toLowerCase().includes(query))return ''
    return '<section class="record"><div class="spread"><b>'+(r.title?esc(r.title)+' · ':'')+result(r)+' · '+(r.mode==='play'?'执'+who(r.side)+' / '+levels[r.level]:'同屏双人')+'</b><small>'+r.moves.length+' 步</small></div><small>'+new Date(r.date).toLocaleString('zh-CN')+(g.sizes?'　'+r.n+' × '+r.n:'')+'</small><div class="row wrap">'+visit('rp'+i,'回放',r.replayed)+visit('rv'+i,'复盘',r.reviewed)+btn('load'+i,'载入')+btn('json'+i,'JSON')+btn('rename'+i,'改名')+btn('del'+i,'删除')+'</div></section>'
   }).join('')||'<p>暂无匹配记录。</p>'
   const progress=[]
   book.forEach((r,i)=>{
    if(notebooks&&q('rv'+i))progress.push({game:r,node:q('rv'+i).closest('section'),open:()=>open(r,'review',-1,false,null,null,true)})
    action('rp'+i,()=>open(r,'replay'));action('rv'+i,()=>open(r,'review'));action('load'+i,()=>loadRecord(r));action('json'+i,()=>download(r,name+'-'+r.date))
    action('rename'+i,()=>{
     const title=prompt('棋局名称',r.title||'')?.trim().slice(0,64)
     if(title===undefined)return
     const updated=book.map(x=>x.id===r.id?{...x,title}:x)
     if(!put('book',updated)){q('dialogTitle').textContent='空间不足，改名失败';return}
     book=updated
     if(game.id===r.id)game.title=title
     if(active.id===r.id){active.title=title;put('active',active)}
     list()
    })
    action('del'+i,()=>{
     if(!confirm('删除这盘存档？'))return
     const updated=book.filter(x=>x.id!==r.id)
     if(!put('book',updated)){q('dialogTitle').textContent='删除失败';return}
     book=updated
     if(notebooks)import('./review-book.js?rev=zc34').then(m=>m.removeGame(k,r.id)).catch(()=>{})
     if(active?.id===r.id){active=make(preferred());put('active',active)}
     if(game.id===r.id)restore()
     library()
    })
   })
   if(progress.length)import('./review-book.js?rev=zc34').then(m=>m.decorate(k,progress)).catch(()=>{})
  }
  q('findGame').oninput=list;q('filter').onchange=list;list()
 }
 action('library',library)
 window.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&!q('modal').open&&q('boardRoll')&&!e.target.closest('input,textarea,select,button')){e.preventDefault();rollDice();return}
  if(q('modal').open||!view||branch||['SELECT','INPUT'].includes(e.target.tagName))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(at+(e.key==='ArrowLeft'?-1:1))}
 })
 let saved=get('active',null)
 if(g.dice&&saved?.moves?.length===0&&!saved.pendingDie&&saved.quickLaunch===undefined)saved.quickLaunch=get('quickLaunch',true)
 if(k==='go'&&saved?.moves?.length===0&&!get('boardSize',0))saved.n=size
 const raw=Tempo.raw(k+'.active')
 let initial
 if(raw!==null&&raw.trim()!=='null'){
  try{initial=check(saved)}catch{return Tempo.unreadable(k+'.active',raw)}
 }
 open(saved||make(preferred()),'',-1,false,initial)
 if(location.hash==='#academy'&&['xiang','go','five'].includes(k)){
  window.history.replaceState(null,'',location.pathname+location.search)
  lessons()
 }
 if(entry?.action==='library')library()
 if(entry?.action==='resume'&&entry.id!=='active'&&['xiang','go','five'].includes(k)){
  try{
   const [record]=check(book.find(r=>r.id===entry.id))
   if(!record.moves.length||record.win!==undefined&&!record.provisional)throw Error()
   if(loadRecord(record))toast(record.provisional?'已载入存档，请核对死子。':'已载入存档，可以继续下棋。')
  }catch{toast('这份存档无法续下，当前局已保留。')}
 }
 if(['replay','review'].includes(entry?.action)){
  const record=entry.id==='active'?active:book.find(r=>r.id===entry.id)
  try{
   if(!record?.moves?.length)throw Error('记录已失效')
   const verified=check(record)
   open(verified[0],entry.action,-1,false,verified,entry.turn??null)
  }catch{toast('这份棋谱无法打开，当前局已保留。')}
 }
}
