// A short session is scoped to a single tab and chess variant. Routes are
// reconstructed from bounded integer IDs, never from stored URLs.
const games=['chess','xiang','go','five']
const key=k=>'tempo.trainingSet.'+k
const prefix=k=>key(k)+'.turn'
const get=id=>document.getElementById(id)
function read(k){
 try{
  const r=JSON.parse(sessionStorage.getItem(key(k))),j=games.indexOf(k)
  if(j<0||!r||!Number.isSafeInteger(r.id)||r.k!==k||!Array.isArray(r.items)||!Array.isArray(r.done)||
   !r.items.length||r.items.length>11||r.done.length>r.items.length||r.done.some(x=>typeof x!=='boolean'))return null
  const seen=new Set()
  for(const item of r.items){
   const {mode,n}=item,size=mode==='sprint'?5:mode==='tactic'?6:0
   if(!size||!Number.isInteger(n)||n<0||Math.floor(n/size)!==j||seen.has(mode+n))return null
   seen.add(mode+n)
  }
  return r
 }catch{return null}
}
function link(r){
 const step=r.items[r.done.length]
 if(!step)return 'profile.html?rev=zc31&game='+r.k+'#trainingSet'
 const {mode,n}=step
 return mode+'.html?rev=zc31&'+(mode==='sprint'?'stage':'route')+'='+n+'&set='+r.id
}
function write(r){
 sessionStorage.setItem(key(r.k),JSON.stringify(r))
}
export function planPanel(k,items){
 const box=get('trainingSet'),r=read(k),running=r&&r.done.length<r.items.length
 if(!items.length&&!r){box.hidden=true;return}
 const done=r?.done.filter(Boolean).length||0
 const title=running?'本组 '+r.done.length+' / '+r.items.length+' 题':r?'本组独立通过 '+done+' / '+r.items.length+' 题':'限手与连招 · '+items.length+' 题待练'
 const text=running?'本标签页可续，原单关进度单独保留。':r?'跳过 '+(r.done.length-done)+' 题。'+(items.length?'可以再练待重练的关卡。':'本组已结束。'):'按顺序重练，独立过关后移出待练列表。'
 box.innerHTML='<div><b>'+title+'</b><small>'+text+'</small></div><div><button id="startSet" class="solid">'+(running?'继续本组':'集中重练')+'</button>'+(r?'<button id="endSet">'+(running?'结束本组':'收起')+'</button>':'')+'</div>'
 const start=get('startSet')
 start.hidden=!running&&!items.length
 const fail=()=>{box.querySelector('small').textContent='当前标签页无法暂存，可以直接选择一关练习。'}
 start.onclick=()=>{
  try{
   const next=running?r:{id:Date.now(),k,items:items.map(({mode,n})=>({mode,n})),done:[]}
   write(next)
   location.assign(link(next))
  }catch{fail()}
 }
 if(r)get('endSet').onclick=()=>{
  try{
   sessionStorage.removeItem(key(k));sessionStorage.removeItem(prefix(k)+'.'+r.id+'.'+r.done.length)
   planPanel(k,items)
  }catch{fail()}
 }
 box.hidden=false
}
let active=null
const requested=new URLSearchParams(location.search).get('set')
export function setMode(k,mode,n){
 const r=requested&&read(k),step=r?.items?.[r.done.length]
 active=step&&String(r.id)===requested&&step.mode===mode&&step.n===n?r:null
 return active?'&set='+active.id:''
}
export const setTurn=normal=>active?prefix(active.k)+'.'+active.id+'.'+active.done.length:normal
export const inSet=()=>!!active
export function setControls(win){
 if(!active)return
 const r=active,{k,done,items}=r
 const at=done.length,finish=at===items.length-1
 const home='profile.html?rev=zc31&game='+k+'#trainingSet'
 get('school').textContent='回档案'
 get('school').href=home
 get('paths').textContent='重练 '+(at+1)+'/'+items.length
 const meter=get('subjects')
 meter.classList.add('setMeter')
 meter.setAttribute('aria-label','本组进度')
 meter.innerHTML='<div class="spread"><b>'+Tempo.catalog[k][0]+' · 集中重练</b><small>独立通过 '+(done.filter(Boolean).length+Number(win))+' 题</small></div><div class="sections">'+
  items.map((item,i)=>'<i class="'+(i<at?done[i]?'cleared':'skipped':i===at?win?'cleared':'here':'')+'"></i>').join('')+'</div>'
 get('paths').onclick=async()=>{
  const sheet=get('sheet'),box=get('details')
  get('sheetTitle').textContent='集中重练 · '+Tempo.catalog[k][0]
  box.innerHTML='<p>按顺序练习。使用提示后可重新开始，独立通过才能移出待重练。跳过的题目会留下。</p>'
  sheet.showModal();sheet.scrollTop=0
  try{
   const [{cards},{sets}]=await Promise.all([import('./sprint-deck.js?rev=zc30'),import('./tactic-set.js?rev=zc25')])
   if(!sheet.open||!get('sheetTitle').textContent.startsWith('集中重练'))return
   for(const [i,{mode,n}] of items.entries()){
    const entry=document.createElement('div')
    entry.className='spread setRow'
    const a=document.createElement('span'),b=document.createElement('b')
    a.textContent=(i+1)+' · '+(mode==='sprint'?'限手 · '+cards[n].title:'连招 · '+sets[k][Math.floor(n%6/2)].title+(n%2?' B':' A'))
    b.textContent=i<at?done[i]?'已通过':'已跳过':i===at?win?'已通过':'当前':'待练'
    entry.append(a,b);box.append(entry)
   }
  }catch{box.textContent='当前第 '+(at+1)+' 题，共 '+items.length+' 题。'}
 }
 function advance(){
  const latest=read(k)
  if(latest?.id!==r.id||latest.done.length!==at){location.replace(home);return}
  try{
   const next={...r,done:[...done,win]}
   write(next)
   sessionStorage.removeItem(setTurn(''))
   location.replace(link(next))
  }catch{get('memory').textContent='本组进度无法保存，可回档案重试。'}
 }
 const skip=get('mistakes')
 skip.textContent=win?finish?'看小结':'下一题':'跳过'
 skip.onclick=advance
 if(win){
  const next=get('next')||get('report')
  if(next){next.textContent=skip.textContent;next.onclick=advance}
 }else if(get('next')){
  get('next').textContent='跳过';get('next').onclick=advance
 }
 // Prevent unintentionally leaving this run by picking a different branch.
 const selectors=['#branches button','#other','#choose']
 for(const b of document.querySelectorAll(selectors.join(','))){
  if(b.id==='other'||b.id==='choose'){b.hidden=true;b.style.display='none'}
  else b.disabled=true
 }
}
