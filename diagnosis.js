import {reader,reviewModel} from './rated-lines.js?rev=zc22'
import {prepare} from './lab-position.js?rev=zc19'
import {collect,guides} from './lab-store.js?rev=zc11'
import {mount} from './turns.js?rev=zc22'

function tag(name,cls='',text=''){
 const el=document.createElement(name)
 if(cls)el.className=cls
 if(text)el.textContent=text
 return el
}
function button(label,id,fn,cls=''){
 const b=tag('button',cls,label)
 b.id=id;b.onclick=fn;return b
}
function lesson(k,theme){
 const plan={
  chess:{王将安全:['挺身挡将',1],子力交换:['车走直线',0],子力协调:['马的双攻',2]},
  xiang:{王将安全:['飞身解围',2],子力交换:['隔子打车',1],子力协调:['双车错',3]},
  go:{提子与打吃:['数气提子',0],连接与救援:['逃出打吃',1],布局与收束:['连接两块',2]},
  five:{防守要点:['识破冲四',1],连续进攻:['做出活四',2],棋形发展:['补缺成五',0]}
 }[k][theme]
 const a=tag('a','lessonLink',plan?'学堂 · '+plan[0]+' ↗':'开局研究室 ↗')
 a.href=plan?'path.html?game='+k+'&step='+(plan[1]*4+1):'lines.html?game='+k
 return a
}
export function diagnose({k,g,r,frames,cache,modal,jump,mark,position}){
 const root=modal.querySelector('#details')
 const data=cache.current??=reviewModel(k,r,frames,g)
 const {turns,notes,results}=data
 const pinned=position<r.moves.length&&turns.includes(position)?position:null
 if(pinned)cache.selected=pinned
 let closed=false,engine
 const live=()=>modal.open&&!closed
 modal.addEventListener('close',()=>{closed=true;engine?.stop();modal.classList.remove('diagnosing')},{once:true})
 modal.classList.add('diagnosing')
 const candidates=()=>turns.filter(j=>!notes.has(j)).reverse()
 const urgent=row=>row.card&&!row.lost&&row.priority>=1
 function practice(rows){
  const tasks=rows.map(({card})=>({card,task:prepare(card,k==='chess'?Chess:null)}))
  const y=modal.scrollTop
  engine=reader(k)
  const session={count:notes.size,tasks,contrast:!rows.some(urgent)}
  mount({k,practice:{session,engine,jump,notes,
   returnToReport(){draw();modal.scrollTop=y},
   record(j,result){if(!results.has(j))results.set(j,result)}
  }},root,modal)
 }
 function draw(){
  if(!live())return
  root.replaceChildren()
  const rows=[...notes.values()].sort((a,b)=>b.j-a.j)
  const available=rows.filter(x=>x.card&&!x.lost).sort((a,b)=>b.priority-a.priority)
  const focus=available.filter(urgent)
  const plan=focus.length?focus.slice(0,3):available.slice(0,1)
  const rest=candidates()
  const banner=tag('section','diagnosisHead')
  const count=tag('div','','已检查 '+notes.size+' / '+turns.length+' 手　·　仅看我方')
  const theme=plan[0]?.card.theme
  const title=focus.length?'优先练习 · '+theme:plan.length?'用实战检验判断':rows.length?'回看局势变化':'还没有可重练的回合'
  banner.append(count,tag('h3','',title))
  if(plan.length){
   const text=focus.length?focus.length+' 手值得比较。'+guides[theme]:'已检查的走法未见明显差距。可选一手做对照练习。'
   banner.append(tag('p','',text))
   const actions=tag('div','diagnosisRow')
   actions.append(button('盲练 '+plan.length+' 题 →','turnStart',()=>practice(plan),'primary'),lesson(k,theme))
   banner.append(actions)
  }else{
   banner.append(tag('p','',rows.length?'没有适合比较的候选，可回到原局检查更早的选择。':'停着、认输和已经结束对局的一手不算练习题。'))
   banner.append(lesson(k,k==='go'?'提子与打吃':k==='five'?'防守要点':'王将安全'))
  }
  root.append(banner)
  if(results.size){
   const hits=[...results.values()].filter(x=>x==='hit').length
   const done=tag('div','exerciseStats','本次首试命中 '+hits+' / '+results.size+' 题')
   const missed=rows.filter(x=>results.has(x.j)&&results.get(x.j)!=='hit')
   if(missed.length)done.append(button('重试未命中','repeatMisses',()=>practice(missed)))
   root.append(done)
  }
  if(!rows.length)return
  const heading=tag('div','diagnosisRow overview')
  heading.append(tag('b','','逐手诊断'),tag('small','','橙色可重练 · 虚线需回看'))
  root.append(heading)
  const rail=tag('div','plyRail'),details=tag('section','detailsBox')
  const buttons=[]
  function choose(row){
   for(const [b,j] of buttons)b.setAttribute('aria-pressed',j===row.j)
   cache.selected=row.j
   details.replaceChildren()
   const {card,j,label}=row
   const desc=row.skip?'需回看':row.lost?'局势困难':urgent(row)?'值得重练':row.equal?'接近首选':'对照练习'
   const attempt={miss:'未命中',hit:'已命中',look:'已看解答'}[results.get(j)]
   details.append(tag('b','','第 '+j+' 手　'+label+'　·　'+desc+(attempt?' · '+attempt:'')))
   if(row.skip)details.append(tag('p','',row.skip))
   else{
    const reveal=tag('details','analysisText')
    const summary=tag('summary','','查看建议与后续')
    const comparison=(caption,line,detail,extra)=>{
     const block=tag('div','comparison')
     block.append(tag('b','',caption),tag('span','',line),tag('p','',detail))
     if(extra&&!detail.includes(extra))block.append(tag('p','',extra))
     return block
    }
    reveal.append(summary,comparison('原手试算',row.original,row.advice,row.impact),comparison('建议变化',row.suggested,card.lines[0].why,row.improvement))
    if(card.lines.length>1){
     const t=prepare(card,k==='chess'?Chess:null)
     const more=t.lines.slice(2).filter(x=>t.accepted(x.path[0])).map(x=>x.frames[1].label)
     if(more.length)reveal.append(tag('p','','也可比较 '+more.join('、')+'，在本次搜索中接近首选。'))
    }
    reveal.append(lesson(k,card.theme))
    if(!row.lost){
     const save=button('＋ 收录这手','addCard',()=>{
      try{
       const set=collect([card])
       const a=tag('a','lessonLink','打开实战题库 ↗')
       a.href='lab.html?id='+(set.created[0]||set.existing[0]).id
       save.replaceWith(a)
      }catch{save.textContent='存储不足，请重试'}
     })
     reveal.append(save)
    }
    details.append(reveal)
   }
   const actions=tag('div','diagnosisRow')
   if(card&&!row.lost)actions.append(button('单练这手','trainOne',()=>practice([row])))
   actions.append(button('回到原局','jumpPly',()=>jump(j)))
   if(row.skip||row.lost){
    const earlier=rows.find(x=>x.j<j&&!x.skip&&!x.lost)
    if(earlier)actions.append(button('看第 '+earlier.j+' 手','earlier',()=>choose(earlier)))
   }
   details.insertBefore(actions,details.querySelector('details'))
  }
  for(const row of rows){
   const b=button(String(row.j),'ply'+row.j,()=>choose(row),row.skip||row.lost?'limited':urgent(row)?'keyMove':'')
   b.title='第 '+row.j+' 手　'+row.label
   b.setAttribute('aria-label',b.title+(urgent(row)?'，值得重练':''))
   rail.append(b);buttons.push([b,row.j])
  }
  root.append(rail,details)
  choose(notes.get(cache.selected)||plan[0]||rows[0])
  const selected=rail.querySelector('[aria-pressed=true]')
  rail.scrollTop=selected.offsetTop-rail.offsetTop
  if(rest.length){
   const b=button('继续检查前 '+Math.min(10,rest.length)+' 手','scanEarlier',()=>{cache.selected=null;scan()},'moreMoves')
   root.append(b)
  }
  root.append(tag('small','precision',(k==='chess'?'Stockfish 10 多候选搜索':'本机启发式多候选分析')+'。优先检查最近的回合，结果可能与快速试算不同。训练不计入评测分。'))
 }
 async function scan(){
  const pending=candidates()
  if(pinned&&pending.includes(pinned)){
   pending.splice(pending.indexOf(pinned),1);pending.unshift(pinned)
  }
  const todo=pending.slice(0,10)
  if(!todo.length)return draw()
  const worker=engine=reader(k)
  const status=tag('h3'),progress=tag('progress'),num=tag('small')
  progress.max=todo.length;progress.setAttribute('aria-label','诊断进度')
  const pane=tag('section','diagnosisWait')
  pane.append(status,progress,num,button('取消分析','stopScan',()=>{worker.stop();modal.close()}))
  root.replaceChildren(pane);modal.scrollTop=0
  try{
   for(const j of todo){
    status.textContent='正在检查第 '+j+' 手'
    num.textContent='本轮 '+progress.value+' / '+todo.length+'　·　仅在本机分析'
    const row=await data.inspect(j,worker.request)
    if(!live())return
    notes.set(j,row);progress.value++
   }
   if(live()){mark();draw()}
  }catch{
   if(!live())return
   pane.replaceChildren(tag('h3','','分析暂时中断'),tag('p','','已完成的分析仍在，原局与分数不受影响。'),button('重试分析','retryReport',scan,'primary'))
   if(notes.size)pane.append(button('查看已完成部分','partialReport',draw))
  }finally{worker.stop()}
 }
 if(notes.size&&(!pinned||notes.has(pinned)))draw()
 else scan()
}
