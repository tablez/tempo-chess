import {readFilm,filmFor,filmKey} from './puzzle-tape.js?rev=zc24'
import {analyze,measure} from './puzzle-coach.js?rev=zc24'
import {label,mode,stamp,puzzles} from './progress-store.js?rev=zc11'
import {validScore} from './progress-transfer.js?rev=zc38'
import {freeze,celebrate,heading} from './finish.js?rev=zc37'
const q=id=>document.getElementById(id)
const text=(id,x)=>q(id).textContent=x
const press=(id,pressed)=>q(id).setAttribute('aria-pressed',String(pressed))
const link=new URL(location.href),args=link.searchParams,k=args.get('game'),date=Number(args.get('date'))
const board=q('board')
function style(){
 const palette=Tempo.get('roomStyle',{})?.palette||Tempo.get('settings',{})?.colors
 if(!Array.isArray(palette)||palette.length<4||!palette.slice(0,4).every(c=>/^#[0-9a-f]{6}$/i.test(c)))return
 const root=document.documentElement.style
 const light=c=>c.slice(1).match(/../g).reduce((sum,v,i)=>sum+parseInt(v,16)*[.3,.59,.11][i],0)>148
 ;['bg','panel','text','accent'].forEach((v,i)=>root.setProperty('--'+v,palette[i]))
 root.setProperty('--ink',light(palette[3])?'#192b26':'white')
 root.setProperty('--warn',light(palette[0])?'#b34527':'#ffa889')
 root.colorScheme=light(palette[0])?'light':'dark'
}
style()
async function start(){
 if(!puzzles.includes(k))throw Error()
 q('game').href='./?play='+k
 q('leave').href=args.get('from')==='center'?'progress.html?rev=zc24&game='+k+'&view=scores':'./?play='+k+'&history=1'
 const row=Tempo.get(k+'.scores',[]).find(r=>validScore(k,r)&&r.date===date)
 const film=row&&filmFor(k,row)
 if(!film)throw Error()
 const frames=readFilm(k,row,film),end=frames.length-1
 const spec=(await import('./'+k+'.js?rev=zc38')).default
 const {events,moments,selected,tags}=analyze(k,frames,film.tape.steps)
 let study=args.get('view')==='1',index=study?selected:0,prior=-1,pre=false,timer=null,trial=null
 const requested=Number(args.get('step'))
 if(args.has('step')&&Number.isInteger(requested)&&requested>=0&&requested<=end)index=requested
 let pad,origin,snapshots,attempts
 const column=Tempo.get('slide.byColumn',false)
 q('saveFilm').onclick=()=>{
  const data={format:'ZChess.PuzzlePack.1',slots:[],scores:[{...row,k}],films:[{game:k,data:{...film,seen:filmFor(k,row)?.seen??film.seen}}]}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download=label[k]+'-回放-'+date+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 if(k==='slide')text('privacy','含原始位置和操作，可在进度中心导入。')
 const {n}=frames[0],partial=film.tape.partial||frames[0].moves>0
 const subject=label[k]+(row.lesson?' 技巧课':'')+(k==='slide'&&row.retry?' 自测':'')+(row.guided?' 带练':'')+(k==='mines'?(row.logic?' 纯推理':' 经典')+(row.retry?' 重练':''):'')+' · '+mode(k,row.level)
 text('subject',subject)
 text('date',new Date(date).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}))
 text('scope',(partial?'仅保留末段，前面的步骤没有记录。':'从开局还原。')+'按操作顺序播放，含撤销和重做。标色、提示时间和停顿不回放。')
 text('record',heading(k,row)+'　'+stamp(row.elapsed)+' · '+(k==='slide'?row.pushes+' 推 · ':'')+row.moves+' 步 · 提示 '+row.hints+' 次')
 q('player').classList.add(k+'Room')
 q('clock').max=end
 board.style.setProperty('--n',n)
 board.dataset.size=n
 board.style.setProperty('--gap',n>10?'2px':n>6?'4px':'6px')
 if(k==='sudoku'){
  const frame=document.createElement('div');frame.className='numberFrame'
  frame.innerHTML=['123456789','ABCDEFGHI'].map((axis,i)=>'<div aria-hidden="true" class="numberAxis '+(i?'vertical':'')+'">'+Array.from(axis,c=>'<span>'+c+'</span>').join('')+'</div>').join('')
  board.replaceWith(frame);frame.appendChild(board)
 }
 q('numbers').innerHTML=tags.map(([name,total])=>'<div><b>'+total+'</b>'+name+'</div>').join('')
 for(const i of moments){
  const b=document.createElement('button')
  b.textContent=i+' · '+events[i].kind;b.id='jump'+i
  b.onclick=()=>seek(i)
  q('moments').append(b)
 }
 const metric={slide:'距目标总格数',mines:'已翻安全格',sudoku:'正确填入格数'}[k]
 const values=frames.map(f=>measure(k,f)),max=Math.max(...values,1)
 const pos=i=>100*i/end,ht=i=>94-86*values[i]/max
 const points=values.map((_,i)=>pos(i).toFixed(3)+','+ht(i).toFixed(2)).join(' ')
 const chart=q('trend')
 chart.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,100 '+points+' 100,100" fill="currentColor" opacity=".12"/><polyline points="'+points+'" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'+
  events.filter(x=>x.focus>=4).slice(0,50).map(x=>'<i style="left:'+pos(x.j)+'%;top:'+ht(x.j)+'%"></i>').join('')+'<i id="cursor"></i>')
 q('plot').max=end
 q('plot').oninput=e=>seek(+e.target.value)
 function mark(){
  try{
   const f=filmFor(k,row),bit=study?2:1
   if(!f||f.seen&bit)return
   f.seen|=bit
   localStorage.setItem(filmKey(k,row),JSON.stringify(f))
  }catch{q('alert').hidden=false;text('alert','无法记录查看状态，回放仍可使用。')}
 }
 function stop(){
  clearTimeout(timer);timer=null
  text('play',index===end?'重播':'播放')
 }
 function seek(i){
  stop();index=Math.max(0,Math.min(end,i));pre=false;draw()
 }
 function tick(){
  if(document.hidden||index>=end)return stop()
  index++
  timer=index<end?setTimeout(tick,820/Number(q('rate').value)):null
  draw()
 }
 function toggle(){
  if(timer)return stop()
  if(index===end)index=0
  pre=false;timer=setTimeout(tick,820/Number(q('rate').value));draw()
 }
 function changeMode(value){
  if(value===study)return
  study=value
  seek(value&&!index?selected:index)
  mark()
 }
 q('clock').oninput=e=>seek(+e.target.value)
 q('home').onclick=()=>seek(0)
 q('end').onclick=()=>seek(end)
 q('prev').onclick=()=>seek(index-1)
 q('next').onclick=()=>seek(index+1)
 q('play').onclick=toggle
 q('watch').onclick=()=>changeMode(false)
 q('study').onclick=()=>changeMode(true)
 q('before').onclick=()=>{stop();pre=true;draw()}
 q('after').onclick=()=>{stop();pre=false;draw()}
 q('try').onclick=()=>practice(Math.max(0,index-1))
 q('quit').onclick=leave
 q('restart').onclick=()=>practice(0)
 q('reset').onclick=()=>practice(origin)
 q('undo').onclick=()=>{if(snapshots.length){trial=snapshots.pop();attempts--;pad=tools();draw()}}
 const tools=()=>({i:undefined,col:column,line:true,cellFirst:true,candidates:0})
 function practice(pos){
  stop()
  origin=pos;trial=structuredClone(frames[pos]);snapshots=[];attempts=0
  pad=tools();prior=-1
  if(k==='sudoku'&&index===pos+1)pad.i=events[index].i
  draw()
 }
 function leave(){
  if(!trial)return
  trial=null;prior=-1;draw()
 }
 function change(fn,record=true){
  if(!trial||trial.result)return
  const old=record?structuredClone(trial):null
  const steps=fn()
  if(steps===false)return
  if(record){
   trial.moves+=Number.isInteger(steps)&&steps>0?steps:1
   attempts++;snapshots.push(old)
   if(snapshots.length>80)snapshots.shift()
  }
  draw()
  if(trial.result)celebrate(board,k,trial)
 }
 function tap(i,right=false){
  if(!trial||trial.result)return
  spec.tap(trial,i,pad,change,k==='mines'?right:0)
 }
 board.onclick=e=>{const tile=e.target.closest('[data-i]');if(tile)tap(+tile.dataset.i)}
 board.oncontextmenu=e=>{
  const tile=e.target.closest('[data-i]')
  if(k==='mines'&&tile&&trial){e.preventDefault();tap(+tile.dataset.i,true)}
 }
 function buttons(){
  q('tools').replaceChildren()
  q('undo').disabled=!snapshots.length
  if(trial.result)return
  if(k==='sudoku'){
   for(let n=1;n<=10;n++){
    const b=document.createElement('button')
    b.textContent=n===10?'擦':n;b.id='digit'+n%10
    b.setAttribute('aria-pressed',pad.digit===n%10)
    b.onclick=()=>spec.key(trial,{key:String(n%10)},pad,change)
    q('tools').append(b)
   }
  }
  if(k==='mines'){
   const b=document.createElement('button')
   b.textContent=pad.flag?'⚑ 标旗中 · 切换翻格':'翻格中 · 切换标旗';b.id='flag'
   b.setAttribute('aria-pressed',!!pad.flag)
   b.onclick=()=>{pad.flag=!pad.flag;buttons()}
   q('tools').append(b)
  }
 }
 function draw(){
  const j=pre&&index?index-1:index,frame=trial||frames[j],event=events[index]
  const done=!!frame.result
  const e=trial?pad:{col:column,line:true,candidates:0}
  if(!trial&&index&&k==='sudoku'){
   e.i=event.i;e.digit=frame.b[event.i]
  }
  if(!trial&&k==='slide'&&prior>=0&&Math.abs(prior-j)===1){
   const from=frames[prior].b,pairs=[]
   frame.b.forEach((v,to)=>{if(v&&from[to]!==v)pairs.push([from.indexOf(v),to])})
   e.shift={pairs,fraction:0}
  }
  if(!trial)prior=j
  board.className='puzzleBoard '+k+'Board'+(done?frame.result===1?' cleared':' lostBoard':'')
  const data=spec.view(frame,e)
  if(data.render)data.render(board);else board.innerHTML=data.html
  spec.afterDraw?.(board,frame,e)
  if(!trial||done)freeze(board)
  if(k==='sudoku')document.querySelectorAll('.numberAxis span').forEach((el,i)=>el.classList.toggle('active',e.i!==undefined&&(i===e.i%9||i===9+Math.floor(e.i/9))))
  if(!trial&&index){
   const mark=(i,cls)=>{if(i!=null)board.children[i]?.classList.add(cls)}
   if(!done||k==='sudoku')mark(pre?event.i:event.target??event.i,'acted')
   if(study&&!done){mark(event.other,'sourceCell');if(event.tip!==event.i)mark(event.tip,'cue')}
  }
  q('normal').hidden=!!trial
  q('training').hidden=!trial
  q('trend').hidden=!!trial;document.querySelector('.trendHead').hidden=!!trial
  q('tabs').hidden=!!trial
  q('turns').hidden=!study||!!trial
  q('compare').hidden=!study
  q('insight').classList.toggle('warn',trial?frame.result<0:study&&event.focus>=4)
  text('state',done?heading(k,frame):trial?'试练中 · '+attempts+' 次':pre?'操作前':!index?partial?'记录起点':'开局':study?'操作后':'回放中')
  text('move',k==='slide'?frame.pushes+' 推 · '+frame.moves+' 步':frame.moves+' 步')
  text('stats',spec.status(frame))
  q('plot').disabled=!!trial
  q('plot').value=j
  q('cursor').style.left=pos(j)+'%';q('cursor').style.top=ht(j)+'%'
  text('metric',metric+' · '+values[j])
  if(trial){
   buttons()
   text('headline',done?heading(k,trial):origin?'从第 '+(origin+1)+' 次操作前试练':partial?'从记录起点试练':'原题试练')
   text('detail',done?'试练不会改变原来的成绩。可退一步改走，或回到原复盘。':k==='mines'?'沿用原局雷位，试练第一击也可能触雷。可切换标旗，或右键插旗。':k==='slide'?'点击与空格同行或同列的数字，可一次推动多块。':'先点空格再选数字。再次点刚填的格子可以擦除。')
   if(attempts){
    const orig=values[origin+attempts],now=measure(k,trial)
    text('metric','原局进度 · '+metric)
    if(!done&&orig!==undefined){
     const diff=now-orig
     text('detail',metric+' '+now+'。同样操作 '+attempts+' 次，原局为 '+orig+'，'+(diff===0?'与原局持平。':(diff>0?'本次多 ':'本次少 ')+Math.abs(diff)+' 格。')+(k==='slide'?'距离越小越接近完成。':''))
    }
   }
   return
  }
  document.title=subject+' · '+(study?'复盘':'回放')+' · Z·Chess'
  press('watch',!study);press('study',study);press('before',pre);press('after',!pre)
  q('before').disabled=!index
  q('after').disabled=!index
  q('clock').value=index
  text('position',(partial?'末段 ':'操作 ')+index+' / '+end)
  text('play',timer?'暂停':index===end?'重播':'播放')
  q('prev').disabled=q('home').disabled=!index
  q('next').disabled=q('end').disabled=index===end
  for(const n of moments)press('jump'+n,n===index)
  text('headline',event.title)
  text('detail',study?event.text:!index?'按播放或拖动进度条，逐步还原这盘挑战。':done?'已到终盘。点复盘可查看关键步骤。':'可用左右方向键逐步回放。')
  args.set('view',study?'1':'0');args.set('step',String(index))
  history.replaceState(null,'',link)
 }
 window.addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT'].includes(e.target.tagName))return
  if(trial){
   if(e.key==='Escape')leave()
   else if(!trial.result)spec.key?.(trial,e,pad,change)
   return
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(index+(e.key==='ArrowLeft'?-1:1))}
  if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
 })
 q('alert').hidden=true
 q('player').hidden=false
 draw();mark()
}
start().catch(()=>{
 q('player').hidden=true
 q('alert').hidden=false
 text('alert','无法载入这局回放。请检查网络，或在保存它的浏览器中从历史成绩重新打开。原有记录未改动。')
})
