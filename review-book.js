import {cache,indexGames,removeGame} from './review-cache.js?rev=zc34'
export {removeGame}
const css=document.createElement('link')
css.rel='stylesheet';css.href=new URL('./review-book.css?rev=zc33',import.meta.url)
document.head.append(css)
const el=(tag,cls='',label='')=>{
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(label)node.textContent=label
 return node
}
function button(name,fn,cls=''){
 const b=el('button',cls,name)
 b.type='button';b.onclick=fn;return b
}
const sides={chess:['白方','黑方'],xiang:['红方','黑方'],go:['黑方','白方'],five:['黑方','白方']}
const words=k=>k==='chess'?'局面':'步'
export async function decorate(k,records){
 if(!records.length||!sides[k])return
 try{
  const list=await indexGames(k,records.map(x=>x.game))
  list.forEach((h,i)=>{
   const {game,node,open}=records[i]
   if(!node.isConnected)return
   const total=game.moves.length+Number(k==='chess')
   const complete=h?.count===total
   const caption=complete?'查看整盘报告 ↗':'接着分析 ↗'
   const line=el('div','sheetEntry')
   if(h){
    const flag=h.light?' · 含轻量估算':''
    line.append(el('span','',(complete?'已分析 ':'分析中断 ')+h.count+' / '+total+' '+words(k)+flag),button(caption,open))
   }else line.append(el('span','','暂无本机分析'))
   node.querySelector('.sheetEntry')?.remove()
   node.append(line)
  })
 }catch{}
}
export function attach(opts){
 const {k,game,active,host,count,busy,run,pause}=opts
 const total=game.moves.length+Number(k==='chess')
 const storage=cache(k,game,refresh)
 let loading=true,box,holder,dock
 const start=()=>{if(active())run()}
 function refresh(){
  if(!active())return
  const parent=host()
  if(!parent)return
  if(holder?.parentNode!==parent){
   holder=el('div','studyStatus')
   const top=el('div','studyRow')
   const summary=el('b','studyCount'),meter=el('progress')
   meter.max=total;meter.setAttribute('aria-label','分析进度')
   const play=button('',()=>busy()?pause():start(),'studyToggle')
   const report=button('整盘报告',()=>open(),'studyOpen')
   top.append(summary,play,report)
   holder.append(top,meter,el('small','studySaved'))
   parent.replaceChildren(holder)
   // The board precedes the normal controls on phones. Keep navigation within reach.
   if(!dock){
    document.querySelector('.studyDock')?.remove()
    dock=el('div','studyDock')
    const step=(id,text)=>{
     const b=button(text,()=>document.getElementById(id)?.click())
     b.dataset.target=id
     return b
    }
    dock.append(el('b'),step('prev','上一步'),step(k==='chess'?'forward':'next','下一步'),
     button('',()=>busy()?pause():start(),'dockRun'),button('报告',()=>open(),'dockSheet'))
    document.querySelector('main').before(dock)
   }
  }
  const n=count(),state=storage.state(),running=busy(),toggle=holder.querySelector('.studyToggle')
  holder.querySelector('progress').value=n
  dock.querySelector('b').textContent=n+' / '+total+words(k)
  const retry=opts.retry?.()&&n>=total
  const runButton=dock.querySelector('.dockRun')
  runButton.hidden=loading||(!running&&n>=total&&!retry)
  runButton.textContent=running?'暂停':retry?'复核':n?'续算':'分析'
  dock.querySelector('.dockSheet').disabled=loading||!n
  for(const control of dock.querySelectorAll('[data-target]'))control.disabled=!!document.getElementById(control.dataset.target)?.disabled
  holder.querySelector('.studyCount').textContent=loading?'读取本机分析…':n+' / '+total+' '+words(k)
  toggle.hidden=k!=='chess'||loading||(!running&&n>=total&&!retry)
  toggle.textContent=running?'暂停':retry?'复核':n?'续算':'分析'
  holder.querySelector('.studyOpen').disabled=loading||!n
  const saved=loading?'正在核对棋谱':state.failed?'本机报告暂不可用，仍可在本页分析':state.saving?'保存中…':state.stored?'已保存到本机':'分析进度将保存在本机'
  holder.querySelector('.studySaved').textContent=(state.loaded?'已恢复 '+state.loaded+' '+words(k)+' · ':'')+saved
 }
 async function load(){
  refresh()
  const rows=await storage.restore()
  if(!active())return
  loading=false
  opts.restore(rows)
  refresh()
 }
 function open(){
  if(loading||!active()||box?.open)return
  pause()
  storage.flush()
  const rows=opts.rows()
  box=showSheet({k,game,rows,n:count(),total,progress:storage.state(),jump(i,mode){
   if(active())opts.jump(i,mode)
  },resume:start})
 }
 return {load,open,refresh,save:storage.add,flush:storage.flush,get loading(){return loading}}
}
function showSheet({k,game,rows,n,total,progress,jump,resume}){
 const mine=game.mode==='play'?(k==='chess'?Number(game.color==='b'):Number(game.side===-1)):null
 const labels=sides[k].map((v,i)=>v+(i===mine?' · 我':''))
 const box=el('dialog','studySheet')
 box.id='studySheet';box.setAttribute('aria-label','整盘分析报告')
 const close=()=>box.close()
 const act=(i,mode)=>{close();jump(i,mode)}
 const head=el('div','studyHead')
 const focus=el('a','','跨局重练 ↗')
 focus.href='focus.html?rev=zc34&game='+k+'&scope='+(mine===null?'both':'mine')
 focus.style.cssText='font-size:14px;color:var(--accent);font-weight:600;text-decoration:none'
 head.append(el('h2','','整盘报告'),focus,button('关闭',close))
 const body=el('div','studyBody')
 const hero=el('div','studyHero'),title=el('b','',game.title||({chess:'国际象棋',go:'围棋',five:'五子棋',xiang:'中国象棋'})[k])
 const state=n===total?'已分析全部 '+game.moves.length+' 步':'已分析 '+n+' / '+total+' '+words(k)
 hero.append(title,el('span','',state))
 const sources=[...new Set(rows.filter(x=>x.source).map(x=>x.source.split(' · ')[0]))]
 const note=el('p','studyNote',(sources.join('、')||'本机分析')+'。'+(k==='chess'?'约损失 0.4 兵以上的非首选可重练。':'按本机候选分差筛选重练，评分仅供参考。')+'轻量估算和无可比评分的步骤不计入重练。')
 const extra=el('div','studyFoot')
 if(n<total)extra.append(button('继续整盘分析',()=>{close();resume()},'primary'))
 if(progress.failed)extra.append(el('small','','本次分析仅在当前页面保留。'))
 const picker=el('div','studyPicker'),stages=el('div','studyPhases'),nav=el('div','studyFilters')
 const stats=el('div','studyStats'),out=el('div','studyList'),strip=el('div','studyStrip')
 let side=mine,phase=-1,filter='focus',shown=18
 if(!rows.some(x=>x.focus&&(side===null||x.side===side)))filter='all'
 function tabs(parent,items,selected,onChange){
  parent.replaceChildren(...items.map(([value,name])=>{
   const b=button(name,()=>{onChange(value);shown=18;draw()})
   b.setAttribute('aria-pressed',String(value===selected))
   return b
  }))
 }
 function draw(){
  const all=rows.filter(r=>side===null||r.side===side)
  const emphasis=list=>list.filter(r=>r.focus)
  const checked=all.filter(r=>r.comparable)
  tabs(picker,[[null,'双方'],[0,labels[0]],[1,labels[1]]],side,x=>{side=x})
  stats.replaceChildren()
  for(const [value,name] of [[checked.length,'可比较'],[checked.filter(r=>r.best).length,'命中首选'],[emphasis(all).length,'建议重练']]){
   const cell=el('div')
   cell.append(el('b','',String(value)),el('span','',name))
   stats.append(cell)
  }
  const amount=game.moves.length,parts=Math.min(3,amount)
  const byPhase=(r,i)=>Math.floor((r.i-1)*parts/amount)===i
  const bins=Array.from({length:parts},(_,i)=>{
   const a=Math.ceil(amount*i/parts)+1,b=Math.ceil(amount*(i+1)/parts)
   const selected=all.filter(r=>byPhase(r,i))
   return [i,(a===b?a:a+'–'+b)+' 步 · '+emphasis(selected).length+' 处']
  })
  tabs(stages,[[-1,'全盘'],...bins],phase,v=>phase=v)
  const subset=all.filter(r=>phase===-1||byPhase(r,phase))
  strip.replaceChildren()
  const track=el('div','studyTrack'),caption=el('div','studyKey')
  const look=new Map(subset.map(x=>[x.i,x]))
  const width=Math.max(1,Math.ceil(amount/36))
  for(let i=1;i<=amount;i+=width){
   const batch=[]
   for(let j=i;j<i+width;j++)if(look.has(j))batch.push(look.get(j))
   const key=batch.sort((a,b)=>Number(b.focus)-Number(a.focus)||b.loss-a.loss)[0]
   const b=button('',()=>key&&act(key.i,'see'),!key?'none':key.focus?'weak':key.best&&key.comparable?'best':'other')
   b.disabled=!key
   b.title=key?'第 '+key.i+' 步 · '+key.tag:'未分析或未选中'
   b.setAttribute('aria-label',b.title);track.append(b)
  }
  caption.append(el('span','best','首选'),el('span','weak','重练'),el('span','other','其他'),el('small','',width>1?'点选每段的重点手':'点色块跳到该步'))
  strip.append(track,caption)
  const weak=emphasis(subset).sort((a,b)=>b.loss-a.loss||a.i-b.i)
  const list=filter==='focus'?weak:subset
  tabs(nav,[['focus','优先重练 '+weak.length],['all','按手顺看 '+subset.length]],filter,v=>filter=v)
  out.replaceChildren()
  if(!list.length){
   const empty=el('div','studyEmpty')
   empty.textContent=filter==='focus'&&subset.length?'此范围内暂未发现需重练的走法。':'此范围内还没有已分析的步骤。'
   if(filter==='focus'&&subset.length)empty.append(button('看已分析的走法',()=>{filter='all';draw()}))
   out.append(empty)
  }
  for(const r of list.slice(0,shown)){
   const item=el('article',r.focus?'focus':'')
   const top=el('div','studyRow')
   top.append(el('b','','第 '+r.i+' 步 · '+labels[r.side]),el('span','',r.tag))
   const action=el('div','studyRow')
   action.append(button('回到棋谱',()=>act(r.i,'see')))
   if(r.path){
    const detail=el('details')
    detail.append(el('summary','','实战 '+r.move+' · 查看建议'),el('p','',r.path()),el('small','',r.source))
    item.append(top,detail)
    action.append(button('推演首选',()=>act(r.i,'line')))
    if(r.focus)action.append(button('遮住答案重练',()=>act(r.i,'retry'),'primary'))
   }else item.append(top,el('p','',r.move))
   item.append(action);out.append(item)
  }
  if(list.length>shown)out.append(button('再看 '+Math.min(18,list.length-shown)+' 步',()=>{shown+=18;draw()}))
 }
 body.append(hero,picker,stats,strip,note,stages,nav,out)
 box.append(head,body)
 if(extra.childElementCount)box.append(extra)
 box.onclose=()=>box.remove()
 box.addEventListener('keydown',e=>e.stopPropagation())
 document.body.append(box)
 draw();box.showModal()
 return box
}
