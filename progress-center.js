import {movieLinks} from './puzzle-tape.js?rev=zc24'
import {puzzles,label,entries,rename,remove,resume,info,stamp,mode} from './progress-store.js?rev=zc11'
import {importSlot,validScore,bundle,merge} from './progress-transfer.js?rev=zc38'
const q=id=>document.getElementById(id)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=t=>Number.isFinite(t)&&Math.abs(t)<8e15?new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'原有记录'
const route=new URL(location.href)
let filter=puzzles.includes(route.searchParams.get('game'))?route.searchParams.get('game'):'all'
let page=route.searchParams.get('view')==='scores'?'scores':'pending',limit=24,slots=[],scores=[],editing
const prefs=(()=>{try{return JSON.parse(localStorage.getItem('tempo.roomStyle'))?.palette}catch{}})()
if(Array.isArray(prefs)&&prefs.length===4&&prefs.every(c=>/^#[0-9a-f]{6}$/i.test(c))){
 prefs.forEach((c,i)=>document.documentElement.style.setProperty('--'+['bg','panel','text','accent'][i],c))
 const light=c=>c.slice(1).match(/../g).reduce((v,x,i)=>v+parseInt(x,16)*[.3,.59,.11][i],0)>148
 document.documentElement.style.colorScheme=light(prefs[0])?'light':'dark'
 document.documentElement.style.setProperty('--ink',light(prefs[3])?'#102624':'white')
}
function status(message,error=false){
 const el=q('status')
 el.hidden=!message;el.textContent=message;el.classList.toggle('error',error)
 if(error)el.scrollIntoView({block:'nearest'})
}
function download(text,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
 a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
function preview(el,k,s){
 const ctx=el.getContext('2d'),n=s.n,d=360/n
 ctx.textAlign='center';ctx.textBaseline='middle'
 const hues=[157,211,33,275,346,186,70,238,9,119,315,195,48,255,140]
 for(let i=0;i<n*n;i++){
  const x=i%n,y=Math.floor(i/n),v=s.b?.[i]
  let text='',fg='#233a32',bg='#fafaf5'
  if(k==='slide'){
   bg=v?'hsl('+hues[Math.floor((v-1)/n)]+' 62% 83%)':'#f5f6f5'
   text=v||''
  }else if(k==='sudoku'){
   if((Math.floor(x/3)+Math.floor(y/3))%2)bg='#dee4e2'
   if(s.marks?.[i])bg=['','#ffdf80','#94dcbd','#a7c9fa','#ecafdc'][s.marks[i]]
   text=v||''
   if(!s.fixed[i])fg='#236ace'
  }else{
   bg=s.open[i]?'#f3f7f5':'#80ac9d'
   text=s.open[i]?v||'':s.flag[i]?'⚑':''
   fg=s.flag[i]?'#743121':v===1?'#2967ad':'#21463d'
  }
  ctx.fillStyle=bg;ctx.fillRect(x*d+1,y*d+1,d-2,d-2)
  if(text){
   ctx.fillStyle=fg;ctx.font='600 '+(d*(text>99?.42:.57))+'px Segoe UI, sans-serif'
   ctx.fillText(text,(x+.5)*d,(y+.53)*d)
  }
 }
 if(k==='sudoku'){
  ctx.fillStyle='#516660'
  for(const i of [120,240]){ctx.fillRect(i-2,0,4,360);ctx.fillRect(0,i-2,360,4)}
 }
}
function openEditor(item,del=false){
 editing={item,del}
 q('dialogTitle').textContent=del?'删除这份进度？':'修改对局名称'
 q('detail').textContent=del?'将永久删除所选存档，其他对局和已完成成绩不受影响。':'最多 32 个字符，留空恢复默认名称。'
 q('title').hidden=del;q('title').value=item.s?.title||''
 q('confirm').textContent=del?'确认删除':'保存'
 q('dialog').showModal()
 if(!del)q('title').select()
}
q('editor').onsubmit=e=>{
 e.preventDefault()
 const {item,del}=editing
 q('dialog').close()
 try{
  if(del)remove(item)
  else rename(item,q('title').value)
  status(del?'存档已删除。':'名称已更新。');refresh()
 }catch(err){status(err.message,true);refresh()}
}
q('cancel').onclick=()=>q('dialog').close()
function card(item){
 const {k,s,active}=item,el=document.createElement('article')
 el.className='saveCard '+k+'Card'
 if(s){
  const [a,b,verb]=info(k,s)
  el.innerHTML='<div class="cardTop"><span>'+label[k]+'　·　'+mode(k,s.level)+'</span><small>'+(active?'当前局':'已保留')+'</small></div>'+
   '<h2>'+esc(s.title||fmt(s.updated)+' 的挑战')+'</h2>'+
   '<div class="cardMain"><canvas width="360" height="360" aria-label="已公开的盘面预览"></canvas><div>'+
   '<b>'+verb+' '+a+' / '+b+'</b><progress max="'+b+'" value="'+a+'"></progress><p>'+stamp(s.elapsed)+'　·　'+s.moves+' 步</p>'+
   '<p>'+(k==='mines'?(s.logic?'纯推理':'经典')+(s.retry?' 重练':'')+' · 标旗 '+s.flag.filter(Boolean).length+'/'+s.count:(s.retry?'自测 · ':'')+(s.walk?'带练 · ':'')+'可撤销 '+(s.past?.length||0)+' 次')+'</p><small>'+(s.title?fmt(s.updated):s.hints?'已用提示 '+s.hints+' 次':'未用提示')+'</small></div></div>'
 }else el.innerHTML='<h2>'+label[k]+' · 无法读取</h2><p>这份存档格式异常。请下载原始备份，其他对局仍可正常使用。</p>'
 const actions=document.createElement('div')
 actions.className='actions'
 function button(id,text,fn){
  const b=document.createElement('button')
  b.className=id;b.textContent=text;b.onclick=fn;actions.appendChild(b)
 }
 if(s){
  preview(el.querySelector('canvas'),k,s)
  button('resume primary','继续 →',()=>{
   try{resume(item);location.replace('./?play='+k)}
   catch(e){status(e.message,true);refresh()}
  })
  button('rename','命名',()=>openEditor(item))
 }
 button('backup',s?'导出':'原始备份',()=>download(s?JSON.stringify({format:'ZChess.Puzzle.1',game:k,state:s}):item.raw,label[k]+'-进度-'+Date.now()))
 if(!active||!s)button('remove','删除',()=>openEditor(item,true))
 el.append(actions)
 return el
}
function results(items){
 const area=document.createElement('div')
 const won=items.filter(x=>x.result===1)
 const best=puzzles.flatMap(k=>(k==='mines'?[false,true]:[false]).flatMap(logic=>{
  const eligible=won.filter(x=>x.k===k&&!x.hints&&!x.retry&&!!x.logic===logic)
  return [...new Set(eligible.map(x=>x.level))].sort((a,b)=>a-b).map(l=>{
   const records=eligible.filter(x=>x.level===l)
   return '<div>'+label[k]+(k==='mines'?(logic?' 纯推理':' 经典'):'')+' · '+mode(k,l)+'　<b>'+stamp(Math.min(...records.map(x=>x.elapsed)))+'</b></div>'
  })
 }))
 area.innerHTML='<div class="resultsHead"><b>完成 '+won.length+' / '+items.length+' 局</b><button id="exportScores">导出筛选成绩</button></div>'+
  (best.length?'<details open><summary>各难度无提示最佳用时</summary><div class="best">'+best.join('')+'</div></details>':'')+
  items.slice(0,limit).map(x=>'<div class="resultRow"><span><b>'+esc(x.title||label[x.k])+(x.k==='slide'&&x.retry?' 自测':'')+(x.guided?' 带练':'')+(x.k==='mines'?(x.logic?' 纯推理':' 经典')+(x.retry?' 重练':''):'')+'</b>　'+mode(x.k,x.level)+'<small>'+fmt(x.date)+'　·　提示 '+x.hints+' 次</small></span><span>'+stamp(x.elapsed)+'<small>'+(x.k==='slide'?(x.pushes??x.moves)+' 推 · ':'')+x.moves+' 步</small></span><strong>'+(x.result===1?'完成':'未过关')+'</strong>'+movieLinks(x.k,x,'center')+'</div>').join('')
 area.querySelector('#exportScores').onclick=()=>download(JSON.stringify(items,null,2),'益智成绩')
 return area
}
function paint(){
 const pending=page==='pending',area=q('list')
 q('ongoing').setAttribute('aria-pressed',pending);q('completed').setAttribute('aria-pressed',!pending)
 q('filters').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===filter))
 const text=q('find').value.trim().toLowerCase().replace(/\s/g,'')
 const items=(pending?slots:scores).filter(x=>{
  if(filter!=='all'&&x.k!==filter)return false
  const s=pending?x.s:x
  return !text||[label[x.k],x.k==='slide'&&s?.retry?'自测':'',s?.walk||s?.guided?'带练':'',x.k==='mines'?(s?.logic?'纯推理':'经典')+(s?.retry?'重练':''):'',s?.title,mode(x.k,s?.level)].join('').toLowerCase().replace(/\s/g,'').replaceAll('×','x').includes(text.replaceAll('×','x'))
 })
 area.className=pending?'saves':'scores'
 area.replaceChildren()
 if(!items.length){
  area.innerHTML='<div class="empty"><h2>'+(text?'没有匹配记录':pending?'还没有待续的挑战':'暂无完成记录')+'</h2><p>'+(text?'请调整筛选条件。':pending?'从下方选一款开始。下次换题后，旧局会在这里等你。':'完成一局后，这里会显示用时、步数和无提示最佳成绩。')+'</p>'+links()+'</div>'
 }else{
  if(pending)items.slice(0,limit).forEach(x=>area.append(card(x)))
  else area.append(results(items))
  if(items.length>limit){
   const more=document.createElement('button')
   more.className='more';more.textContent='再显示 '+Math.min(24,items.length-limit)+' 局'
   more.onclick=()=>{limit+=24;paint()};area.appendChild(more)
  }
 }
}
const links=()=>'<div class="links">'+puzzles.map(k=>'<a href="./?play='+k+'">'+label[k]+' ↗</a>').join('')+'</div>'
function refresh(){
 try{slots=entries()}catch{status('无法访问本机存储，请检查浏览器设置。',true);return}
 scores=puzzles.flatMap(k=>{
  try{
   const data=JSON.parse(localStorage.getItem('tempo.'+k+'.scores'))
   return data.filter(x=>validScore(k,x)).map(x=>({...x,k}))
  }catch{return []}
 }).sort((a,b)=>b.date-a.date)
 const won=scores.filter(x=>x.result===1)
 q('summary').innerHTML=[['待续对局',slots.length],['累计完成',won.length],['无提示完成',won.filter(x=>!x.hints).length],['已结算用时',Math.floor(scores.reduce((a,x)=>a+x.elapsed,0)/60)+' 分']].map(([a,b])=>'<div><b>'+b+'</b>'+a+'</div>').join('')
 paint()
}
function switchView(view,game){
 page=view;filter=game;limit=24;q('find').value='';status('')
 route.searchParams.set('view',view);route.searchParams.set('game',game)
 history.replaceState(null,'',route);paint()
}
q('jump').innerHTML=links()
for(const k of ['all',...puzzles]){
 const b=document.createElement('button')
 b.textContent=label[k]||'全部';b.dataset.k=k;b.onclick=()=>switchView(page,k)
 q('filters').append(b)
}
q('find').oninput=()=>{limit=24;paint()}
q('ongoing').onclick=()=>switchView('pending',filter)
q('completed').onclick=()=>switchView('scores',filter)
q('import').onclick=()=>q('upload').click()
q('allBackup').onclick=()=>{
 try{
  const data=bundle()
  if(!data.slots.length&&!data.scores.length)return status('还没有可备份的进度或成绩。')
  download(JSON.stringify(data),'ZChess-益智备份-'+Date.now())
  status('已生成备份，含 '+data.slots.length+' 局进度、'+data.scores.length+' 条成绩、'+data.films.length+' 份回放。')
 }catch(err){status(err.message,true)}
}
q('upload').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value=''
 if(!file)return
 try{
  if(file.size>10*1024*1024)throw Error('请选择 10 MB 以内的备份文件。')
  let data
  try{data=JSON.parse(await file.text())}catch{throw Error('无法解析 JSON，请使用进度中心导出的文件。')}
  if(data?.format==='ZChess.PuzzlePack.1'){
   const result=merge(data)
   switchView(result.slots?'pending':'scores','all');refresh()
   status('新增 '+result.slots+' 局进度、'+result.scores+' 条成绩、'+result.films+' 份回放，跳过 '+result.skipped+' 条重复记录。')
   return
  }
  if(file.size>512*1024)throw Error('请选择 512 KB 以内的单局进度文件。')
  const k=importSlot(data)
  switchView('pending',k);refresh();status('已导入独立副本，原对局未改变。')
 }catch(err){status(err.message,true)}
}
window.addEventListener('storage',e=>{if(!e.key||/^tempo\.(sudoku|slide|mines)\./.test(e.key))refresh()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
refresh()
