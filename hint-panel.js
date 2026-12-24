// Hint panels never play a move. Highlights stay separate from board data and replays.
const q=id=>document.getElementById(id)
const bind=(id,f)=>{if(q(id))q(id).onclick=f}
const button=(id,text,primary=false)=>'<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+text+'</button>'
const line=(title,text,target=-1,group=[],clues=[])=>({title,text,target,group,clues})
const key=(k,s)=>k==='mines'?s.open.map((v,i)=>v?'o':s.flag[i]?'f':'_').join(''):s.b.join(',')
const metric=(v,i,n)=>Math.abs((v-1)%n-i%n)+Math.abs(Math.floor((v-1)/n)-Math.floor(i/n))
const distance=s=>s.b.reduce((a,v,i)=>a+(v?metric(v,i,s.n):0),0)
function slidePages(s,route,lineMove){
 const {n,b}=s,{path,exact}=route
 if(!path?.length)return [line('暂时无法规划',path?'没有找到下一步。请检查当前局面。':'这份拼图与目标排列不连通，请检查导入的存档。')]
 const gap=b.indexOf(0),delta=path[0]-gap
 let steps=1
 while(lineMove&&steps<path.length&&path[steps]===path[steps-1]+delta)steps++
 const tiles=path.slice(0,steps),i=tiles.at(-1)
 const dir=delta===1?'左':delta===-1?'右':delta>0?'上':'下'
 const before=distance(s),after=tiles.reduce((a,pos)=>a-metric(b[pos],pos,n)+metric(b[pos],pos-delta,n),before)
 const action='点 '+b[i]+' 向'+dir+'推'+(steps>1?'，一起移动 '+steps+' 块':'一格')+'。'
 const type=exact?'最短路线 · '+path.length+' 步':'局部路线 · '+path.length+' 步'
 const tip=exact?'按单格移动计步。先看空格的'+(Math.abs(delta)===1?'同一行':'同一列')+'，想想哪块可以移入空格。':'先看空格的'+(Math.abs(delta)===1?'同一行':'同一列')+'。这是有限搜索找到的变化，不保证最短或解到终点。'
 const progress=after===0?'全部归位。':after<before?'这次让数字更靠近目标。':after>before?'先把空格移到需要的位置，允许暂时绕路。':'调整空格，为下一推让路。'
 return [line(type,tip,-1,[],[gap]),
  line('看移动方向','沿金色路径向'+dir+'推。各块离目标的距离总和从 '+before+' 变为 '+after+'。'+progress,-1,tiles,[gap]),
  line(route.follow?'跟练 · 还剩 '+path.length+' 步':'试着推一次',action+(route.follow?'请在棋盘上操作。':steps>1?'一次推动，按 '+steps+' 步计算。':'也可以选择跟练这条路线。'),i,tiles,[gap])]
}
let worker,serial=0
async function slideRoute(b,n){
 // Module workers may be disabled in embedded browsers. The same bounded search works locally.
 try{
  worker??=new Worker(new URL('./slide-solver.js?rev=zc29',import.meta.url),{type:'module'})
  const owner=worker,id=++serial
  return await new Promise((resolve,reject)=>{
   const finish=value=>{
    clearTimeout(timer)
    owner.removeEventListener('message',done);owner.removeEventListener('error',fail)
    if(value)resolve(value)
    else{
     if(owner===worker){owner.terminate();worker=null}
     reject(Error('计算中断'))
    }
   }
   const done=e=>{if(e.data.id===id)finish(e.data)}
   const fail=e=>{e?.preventDefault();finish()}
   const timer=setTimeout(fail,6000)
   owner.addEventListener('message',done);owner.addEventListener('error',fail)
   owner.postMessage({id,b,n})
  })
 }catch{
  const {solve}=await import('./slide-solver.js?rev=zc29')
  return solve(b,n)
 }
}

export function tutor(k,{draw,save,spec,modal,live}){
 let advice=null,stage=0,epoch=0,loading=false,shown=false,feedback='',signature='',logic
 const css=document.createElement('link')
 css.rel='stylesheet';css.href='hint-panel.css?rev=zc29';document.head.append(css)
 function reset(){
  epoch++;advice=null;shown=false;loading=false;stage=0;feedback='';signature=''
 }
 function moved(s,e){
  if(k==='mines')delete e.review
  if(!shown||s.result){reset();return}
  const stamp=key(k,s)
  if(stamp===signature)return
  if(loading||!advice){reset();return}
  const {i,action,digit,route}=advice
  let msg=''
  if(k==='slide'&&route?.path?.length){
   const gap=s.b.indexOf(0),old=route.gap
   const count=Math.abs(gap-old)<s.n?Math.abs(gap-old):Math.abs(gap-old)/s.n
   if(!Number.isInteger(count)||count<1||count>route.path.length||
      !route.path.slice(0,count).every((x,j)=>x===old+(j+1)*(gap-old)/count))msg='换了一条路线。可从新局面重新规划。'
   else if(route.follow&&count<route.path.length){
    route.path=route.path.slice(count);route.gap=gap
    advice.pages=slidePages(s,route,e.line)
    stage=2;signature=stamp
    return
   }else msg=count===route.path.length?'这段路线已练完，可以自己继续。':'方向正确，已完成这一推。'
  }else if(k==='mines'){
   if(action==='safe'&&s.open[i])msg='安全翻开了。看看新数字带来了什么线索。'
   if(action==='flag'&&s.flag[i])msg='标记正确。再检查附近的数字。'
   if(action==='unflag'&&!s.flag[i]){e.flag=false;msg='错旗已撤下，已切换为翻开模式。'}
  }else if(k==='sudoku'){
   if(action==='clear'&&s.b[i]===0)msg='已清除这处错误，试着重新排除。'
   if(action==='digit'&&s.b[i]===digit)msg='填对了。看看行、列和宫里还有哪些空格。'
  }
  reset();feedback=msg
 }
 async function open(s,e){
  if(!live(s)||s.result||loading)return
  if(k==='slide')e.goal=false
  if(advice&&!advice.error&&signature===key(k,s)){
   if(shown)stage=Math.min(stage+1,advice.pages.length-1)
   shown=true;draw();return
  }
  reset()
  const ticket=epoch
  shown=loading=true;signature=key(k,s)
  if(s.hintBoard!==signature||!s.hints){
   s.hints++;s.hintBoard=signature;s.updated=Date.now();save()
  }
  draw()
  try{
   let next
   if(k==='slide'){
    const route=await slideRoute(s.b.slice(),s.n)
    route.gap=s.b.indexOf(0)
    next={route,pages:slidePages(s,route,e.line)}
   }else{
    logic??=await import('./logic-hints.js?rev=zc36')
    next=k==='mines'?logic.mines(s.n,s.open.map((v,i)=>v?s.b[i]:null),s.flag,e.review):logic.sudoku(s)
   }
   if(ticket!==epoch||!live(s))return
   if(k==='mines'&&s.logic&&next.stuck){
    next.stuck=false
    next.pages=[line('检查棋盘','暂时无法还原推理，请从战绩重练或开新局。')]
   }
   advice=next
  }catch{
   if(ticket!==epoch)return
   advice={error:true,pages:[line('暂时无法提示','请重试。重试不会重复计数。')]}
  }
  if(ticket===epoch){loading=false;draw()}
 }
 function paint(s,e,board,paused){
  for(const el of board.querySelectorAll('.guideClue,.guideArea,.guideTarget,.guideShared'))el.classList.remove('guideClue','guideArea','guideTarget','guideShared')
  if(paused||s.result)return
  const slot=document.querySelector('#left .puzzleHint'),hint=q('hint')
  if(!slot||!hint)return
  hint.onclick=()=>open(s,e)
  if(!shown||e.goal){
   if(feedback)slot.textContent=feedback
   else if(!e.goal&&s.hints&&s.hintBoard===key(k,s))hint.textContent='再看'
   return
  }
  if(advice?.route)advice.pages=slidePages(s,advice.route,e.line)
  if(loading){hint.disabled=true;slot.textContent='正在计算线索…';return}
  if(!advice)return
  const {pages,route,i,action}=advice
  const last=stage===pages.length-1,p=pages[stage]
  hint.textContent=advice.error?'重试':last?'重看':'继续'
  if(last&&!advice.error)hint.onclick=()=>{stage=0;draw()}
  for(const [list,cls] of [[p.shared||[],'guideShared'],[p.group,'guideArea'],[p.clues,'guideClue'],[[p.target],'guideTarget']]){
   for(const a of list)if(a>=0)board.children[a]?.classList.add(cls)
  }
  let actions=stage?button('hintBack','上一步'):''
  if(!last)actions+=button('hintNext',stage===pages.length-2?'看结论':'看推理',true)
  else if(advice.stuck)actions+=button('rescue',k==='mines'?'安全格救援':'查看一格答案',true)
  else if(route?.path?.length&&!route.follow)actions+=button('previewRoute','预演')+button('followRoute','跟练路线',true)
  else if(k==='sudoku'&&action)actions+=button('hintFocus',action==='clear'?'选中错格':'选中此格',true)
  else if(k==='mines'&&action&&e.lens)actions+=button('hintZoom','定位此格',true)
  else if(k==='mines'&&action&&!!e.flag!==(action!=='safe'))actions+=button('hintMode',e.flag?'切换翻开':'切换标旗',true)
  if(route?.follow&&last){actions='';hint.textContent='预演';hint.onclick=()=>{route.follow=false;draw();q('previewRoute')?.click()}}
  const el=document.createElement('section')
  el.id='lessonHint';el.className='puzzleHint';el.setAttribute('aria-live','polite')
  el.innerHTML='<div class="guideHeading"><b></b><small></small>'+button('hintHide',route?.follow?'结束跟练':'收起')+'</div><p></p>'+(actions?'<div class="guideNav">'+actions+'</div>':'')
  el.querySelector('b').textContent=p.title
  el.querySelector('small').textContent=route?.follow?'跟练中':(stage+1)+' / '+pages.length
  el.querySelector('p').textContent=p.text
  slot.replaceWith(el)
  bind('hintBack',()=>{stage--;draw()})
  bind('hintNext',()=>{stage++;draw()})
  bind('hintHide',()=>{shown=false;if(route)route.follow=false;draw()})
  bind('hintFocus',()=>{Object.assign(e,{i,mark:0,erase:false,digit:0,pending:true,pencil:false});draw()})
  bind('hintZoom',()=>{e.mark=i;draw()})
  bind('hintMode',()=>{e.flag=action!=='safe';draw()})
  const follow=()=>{if(advice?.route===route&&live(s)){route.follow=true;stage=2;draw()}}
  bind('followRoute',follow)
  bind('previewRoute',async()=>{
   const current=q('previewRoute')
   try{
    const {preview}=await import('./slide-preview.js?rev=zc37')
    if(current.isConnected&&live(s))preview(s,e,route.path,spec,modal,follow)
   }catch{if(current.isConnected)el.querySelector('p').textContent='预演暂时不可用，可以直接跟练。'}
  })
  bind('rescue',()=>{
   const next=logic.rescue(k,s)
   if(next){advice=next;stage=0;draw()}
  })
 }
 return {reset,paint,moved}
}
