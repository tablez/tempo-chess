const q=id=>document.getElementById(id)
const decorate=['walkLocked','walkGoal','walkTile','walkTrain','walkPick','walkGap','walkRepair']
const button=(id,label)=>'<button id="'+id+'">'+label+'</button>'
function title(part,n){
 const {kind,target}=part
 if(kind==='short')return '最后几步'
 if(kind==='last')return n===3?'3 × 3 最短路线':'右下角 3 × 3'
 const side=kind==='row'?Math.floor(target[0]/n)+1:target[0]%n+1
 return '第 '+side+(kind==='row'?' 行':' 列')+' · 拼 '+target.map(v=>v+1).join('、')
}
function why(part,n){
 if(part.kind==='short')return '离终点很近了。让空格为最后几块让出通道。'
 if(part.kind==='last')return (n===3?'':'保持外围不动。')+'这九格用单格步数最短的路线收尾。'
 if(part.target.length===2)return '边缘只剩两格。先让两块排好相对位置，再一起转入目标，避免困住最后一块。'
 const i=part.target[0]
 return '把 '+(i+1)+' 移到第 '+(Math.floor(i/n)+1)+' 行第 '+(i%n+1)+' 列。让空格绕到它前面，再推近一格。'
}
// Compare the whole board to a reconstructed checkpoint. Counts alone cannot prove a move followed the route.
function locate(s,plan){
 const step=s.moves-s.walk.at
 const index=plan.sections.findIndex(p=>step>=p.start&&step<p.start+p.path.length)
 if(index<0)return null
 const part=plan.sections[index],offset=step-part.start,copy=part.base.slice()
 let gap=copy.indexOf(0)
 for(const i of part.path.slice(0,offset)){copy[gap]=copy[i];copy[i]=0;gap=i}
 if(!copy.every((v,i)=>v===s.b[i]))return null
 return {index,part,offset,gap,step}
}
function mark(s,e,board,part,offset,gap){
 const {target,locked,path}=part
 const style=(i,j)=>board.children[i]?.classList.add(decorate[j])
 for(const i of locked)style(i,s.b[i]===i+1?0:6)
 if(target.length<=2)for(const i of target){
  style(i,1);style(s.b.indexOf(i+1),2)
 }
 if(offset===undefined)return
 const delta=path[offset]-gap
 let end=offset
 while(e.line&&path[end+1]===path[end]+delta)end++
 for(let j=offset;j<end;j++)style(path[j],3)
 const i=path[end],count=end-offset+1
 style(i,4);style(gap,5)
 const dir=delta===1?'左 ←':delta===-1?'右 →':delta>0?'上 ↑':'下 ↓'
 const intent=target.length>2||!target.length?'':target.some(v=>path.slice(offset,end+1).some(x=>s.b[x]===v+1))?' · 移动目标块':' · 调整空格'
 return '推 '+s.b[i]+' 向'+dir+(count>1?' · 连推 '+count+' 块':intent)
}

export function trainer({spec,modal,draw,save,live,resetHint,toast}){
 const sheet=document.createElement('link')
 sheet.rel='stylesheet';sheet.href='slide-guide.css?rev=zc37';document.head.append(sheet)
 let owner,job,plan,error
 function clear(){
  job?.abort()
  owner=job=plan=error=null
 }
 function begin(s,e,blind=false){
  if(!live(s))return
  clear();resetHint();e.goal=false
  const key=s.b.join(',')
  if(!blind&&(s.hintBoard!==key||!s.hints))s.hints++
  s.hintBoard=key;s.updated=Date.now()
  s.walk={b:s.b.slice(),at:s.moves,blind,part:0}
  save();draw()
 }
 function end(s){
  if(!live(s))return
  clear();delete s.walk
  save();draw()
 }
 async function prepare(s){
  const ref=owner=s.walk
  const token=job=new AbortController()
  const still=()=>owner===ref&&job===token&&!token.signal.aborted
  const {n}=s,b=ref.b
  let worker,timer
  try{
   let response
   try{
    worker=new Worker(new URL('./slide-path.js?rev=zc37',import.meta.url),{type:'module'})
    response=await new Promise((resolve,reject)=>{
     token.signal.onabort=()=>resolve(null)
     timer=setTimeout(()=>reject(Error('timeout')),7000)
     worker.onmessage=e=>resolve(e.data)
     worker.onerror=e=>{e.preventDefault();reject(Error('worker'))}
     worker.postMessage({b,n})
    })
   }catch{
    worker?.terminate()
    if(!still())return
    const {course}=await import('./slide-path.js?rev=zc37')
    if(!still())return
    response=course(b,n)
   }
   if(!still())return
   if(response?.sections?.length)plan=response
   else error=response?.error||'没有可用的带练路线'
  }catch(err){
   if(still())error=/^(这个排列|路线太长|本局规划|无法读取)/.test(err.message)?err.message:'无法载入路线，请检查网络或更新离线包'
  }finally{
   worker?.terminate();clearTimeout(timer)
   if(still()&&live(s))draw()
  }
 }
 async function show(s,e,position){
  const ref=owner
  try{
   const {preview}=await import('./slide-preview.js?rev=zc37')
   if(!live(s)||ref!==owner||q('modal').open)return
   const {index,part,offset}=position
   const list=plan.sections.map((p,i)=>(i+1)+' / '+plan.sections.length+'　'+title(p,s.n)+(i===index?' · 当前':''))
   function open(i,rest=false){
    if(ref!==owner||!live(s))return
    const section=plan.sections[i]
    const board=rest?s:{b:section.base,n:s.n}
    const steps=rest?part.path.slice(offset):section.path
    preview(board,e,steps,spec,modal,()=>{},{
     list,index:i,change:open,rest:rest&&offset>0,part:section,note:why(section,s.n)
    })
   }
   open(index,!position.original)
  }catch{toast('暂时无法预演，可以直接跟练。')}
 }
 // Independent practice is scored against the placement goal, not a prescribed sequence.
 function practice(s,e,board,node,hint,pos){
  const index=s.walk.part,part=plan.sections[index]
  mark(s,e,board,part)
  const missing=part.locked.filter(i=>s.b[i]!==i+1)
  const goals=part.target.length?part.target:s.b.map((_,i)=>i).slice(0,-1)
  const placed=goals.filter(i=>s.b[i]===i+1).length
  const done=!missing.length&&placed===goals.length
  const text=done?'本段达成！可以继续独立练习。':missing.length?
   '已拼好的区域移动了 '+missing.length+' 块，先修复橙框。':why(part,s.n)
  const action=done?'下一段':pos?'看下一推':'重新规划'
  node.innerHTML='<div class="walkLine"><b>'+title(part,s.n)+'</b><small>自练 · '+placed+' / '+goals.length+' 块</small></div>'+
   '<div class="walkLine"><strong>'+text+'</strong>'+button('walkBlind',action)+'</div>'+
   (done?'<small>从你的新排列规划剩余目标。</small>':!pos?'<small>可自由移动。重新规划计一次提示。</small>':'')
  q('walkBlind').onclick=()=>{
   if(!live(s))return
   if(done||!pos){begin(s,e,done);return}
   s.walk.blind=false;save();draw()
  }
  hint.disabled=false
  const original=pos?.index!==index
  if(original)hint.textContent='原路线'
  hint.onclick=()=>show(s,e,original?{index,part,original}:pos)
 }
 function paint(s,e,board,paused){
  for(const tile of board.querySelectorAll(decorate.map(c=>'.'+c).join(',')))tile.classList.remove(...decorate)
  if(owner&&owner!==s.walk||s.result)clear()
  if(paused||s.result)return
  const walk=q('walk'),hint=q('hint')
  if(!s.walk){
   walk.onclick=()=>begin(s,e)
   return
  }
  walk.onclick=()=>end(s)
  walk.textContent='结束带练';walk.title='保留当前棋盘，结束本次带练'
  walk.setAttribute('aria-pressed','true')
  hint.disabled=true;hint.textContent='预演'
  const node=document.createElement('section')
  node.id='walkCard';node.setAttribute('aria-live','polite')
  document.querySelector('#left .puzzleHint').replaceWith(node)
  if(!owner)prepare(s)
  if(e.goal){node.textContent='正在查看目标图，点击「回到游戏」继续带练。';return}
  if(!plan&&!error){node.textContent='正在验证整盘路线…';return}
  const pos=plan&&locate(s,plan)
  if(plan&&s.walk.blind&&Number.isInteger(s.walk.part)&&plan.sections[s.walk.part])return practice(s,e,board,node,hint,pos)
  if(!pos){
   node.innerHTML='<div class="walkLine"><b></b>'+button('planAgain',error?'重试':'重新规划')+'</div><small></small>'
   node.querySelector('b').textContent=error?'规划暂不可用':'走出了原路线'
   node.querySelector('small').textContent=error||'可以撤销，也可以从现在的位置重新规划，计一次提示。'
   q('planAgain').onclick=()=>begin(s,e)
   return
  }
  const {index,part,offset,gap,step}=pos
  const action=mark(s,e,board,part,offset,gap)
  const detail='自己试'
  const intro=offset===0&&index>0?'✓ 上段完成':'本段 '+offset+' / '+part.path.length+' 步'
  node.innerHTML='<div class="walkLine"><b>'+title(part,s.n)+'</b><small>第 '+(index+1)+' / '+plan.sections.length+' 段</small></div>'+
   '<div class="walkLine"><strong>'+action+'</strong>'+button('walkBlind',detail)+'</div>'+
   '<progress max="'+plan.total+'" value="'+step+'" aria-label="全程单格步数"></progress>'+
   '<div class="walkLine"><small>'+intro+'</small><small>全程还剩 '+(plan.total-step)+' 步</small></div>'
  q('walkBlind').onclick=()=>{if(live(s)){s.walk.blind=true;s.walk.part=index;save();draw()}}
  hint.disabled=false
  hint.onclick=()=>show(s,e,pos)
 }
 return {paint,clear}
}
