import {subjects,game,sizes,boardData,fromFrame,example,sets,fresh,inspect,taskFor,importFen,parseFen,toFen} from './compose-model.js?rev=zc28'
import {paint} from './grid.js?rev=zc12'
import {spar} from './duel.js?rev=zc28'

const q=id=>document.getElementById(id)
const on=(id,fn)=>{if(q(id))q(id).onclick=fn}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(id,text,cls='')=>'<button id="'+id+'" class="'+cls+'">'+esc(text)+'</button>'
const name=k=>Tempo.catalog[k][0]
const route=new URL(location.href)
const file=k=>'compose.v1.'+k
const duelKey=k=>'tempo.compose.duel.'+k
const books=new Map()
const team=t=>g.names[t===1?0:1]
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const piece=v=>!v?'橡皮擦':team(Math.sign(v))+(k==='chess'?' 兵马象车后王'[Math.abs(v)]:k==='xiang'?g.sym(v):'棋子')
const describe=p=>p.b.filter(Boolean).length+' 子 · '+team(p.t)+'走'
let k,g,book,brush,last=null,ready=false,toastTimer
function toast(text){
 clearTimeout(toastTimer)
 q('toast').textContent=text;q('toast').hidden=false
 toastTimer=setTimeout(()=>q('toast').hidden=true,3400)
}
function dialog(title,body){
 q('sheetTitle').textContent=title
 q('details').innerHTML=body+'<div role="status" id="feedback"></div>'
 if(!q('sheet').open)q('sheet').showModal()
 q('sheet').scrollTop=0
}
const close=()=>q('sheet').close()
on('close',close)
function validate(entry){
 if(typeof entry.name!=='string'||entry.name.length>42||typeof entry.flip!=='boolean'||entry.p?.k!==k)throw Error('局面格式或棋种不符。')
 const p=boardData(entry.p)
 if(p.fen&&!equal(p,boardData(parseFen(p.fen,Chess))))throw Error('局面与 FEN 不一致。')
 return {name:entry.name,flip:entry.flip,p}
}
function loadBook(){
 if(books.has(k))return books.get(k)
 const raw=Tempo.raw(file(k))
 const memory={raw,undo:[],redo:[],warning:'',items:[],draft:{name:'初始局面',flip:false,p:fresh(k,sizes(k)[0],Chess)}}
 if(raw!==null)try{
  const data=JSON.parse(raw)
  if(!Array.isArray(data.items)||data.items.length>60)throw Error()
  const draft=validate(data.draft),items=data.items.map(validate)
  memory.items=items;memory.draft=draft
 }catch{memory.blocked=true;memory.warning='本机局面数据无法读取，原文已保留。本页不覆盖。'}
 books.set(k,memory)
 return memory
}
function write(){
 if(book.blocked)return false
 if(Tempo.raw(file(k))!==book.raw)book.warning='其他页面更新了局面，请刷新后再保存。'
 else if(!Tempo.put(file(k),{draft:book.draft,items:book.items}))book.warning='无法保存到本机，刷新前请导出局面。'
 else{
  book.raw=Tempo.raw(file(k))
  book.warning=''
  return true
 }
 return false
}
function resetBrush(){brush=k==='chess'?6:1}
function change(gameKey){
 k=gameKey;g=game(k);book=loadBook()
 route.searchParams.set('game',k)
 history.replaceState(null,'',route)
 document.title=name(k)+' · 自摆局面 · Z·Chess'
 resetBrush();last=null
 render()
}
function replace(entry,cell=null){
 if(equal(entry,book.draft))return
 book.undo.push(book.draft)
 if(book.undo.length>100)book.undo.shift()
 book.redo=[]
 book.draft=entry;last=cell;write();render()
}
function travel(a,b){
 if(!book[a].length)return
 book[b].push(book.draft);book.draft=book[a].pop()
 last=null;write();render()
}
function adjust(b,t,last){
 const {p,flip}=book.draft
 if(t===p.t&&equal(b,p.b))return
 replace({name:'自摆局面',flip,p:{...p,b,t,fen:''}},last)
}
function stamp(i){
 const {p}=book.draft,b=p.b.slice()
 b[i]=b[i]===brush?0:brush
 adjust(b,p.t,i)
}
function drag(a,d){
 const {p}=book.draft,b=p.b.slice()
 if(a===d||!b[a])return
 b[d]=b[a];b[a]=0
 adjust(b,p.t,d)
}
function palette(){
 const row=values=>'<div class="brushRow '+(g.stones?'stones':'')+'" style="--count:'+values.length+'">'+values.map(v=>{
  const symbol=g.stones?'<i class="marble '+(v<0?'white':'')+'"></i>'+team(v):k==='xiang'?'<span class="token '+(v<0?'other':'')+'">'+g.sym(v)+'</span>':g.sym(v)
  return '<button id="brush'+v+'" aria-label="'+piece(v)+'" title="'+piece(v)+'" data-brush="'+v+'" aria-pressed="'+(brush===v)+'">'+symbol+'</button>'
 }).join('')+'</div>'
 if(g.stones)return row([1,-1])
 const pieces=k==='chess'?[6,5,4,3,2,1]:[1,2,3,4,5,6,7]
 return row(pieces)+row(pieces.map(v=>-v))
}
function render(){
 const {p,flip,name:title}=book.draft
 q('studio').classList.add('editing')
 q('subjects').innerHTML=subjects.map(v=>'<button id="'+v+'" aria-pressed="'+(v===k)+'">'+name(v)+'</button>').join('')
 for(const v of subjects)on(v,()=>change(v))
 q('shelf').textContent='我的局面 '+book.items.length
 const size=g.sizes?'<select id="size" aria-label="选择棋盘大小">'+g.sizes.map(n=>'<option value="'+n+'" '+(n===p.n?'selected':'')+'>'+n+' 路</option>').join('')+'</select>':''
 q('lesson').innerHTML='<div id="master"><label>轮到</label>'+[1,-1].map(t=>'<button id="turn'+t+'" aria-pressed="'+(t===p.t)+'">'+team(t)+'</button>').join('')+size+'</div>'+
  '<div id="brushes">'+palette()+'</div><div id="tools">'+button('erase','橡皮擦')+button('undo','撤销')+button('redo','重做')+button('clear','空盘')+'</div>'+
  '<div id="actions">'+button('play','与 AI 对练 →','primary')+button('save','保存局面')+'</div>'+
  '<div id="basics">'+button('initial','初始')+button('records','从战绩')+(k==='chess'?button('fen','FEN'):'')+button('transfer','导入导出')+'</div>'
 q('trackRecord').innerHTML='<div id="templates"><div><strong>教学局面</strong><span>选一个起点</span></div><div>'+sets[k].map((s,i)=>button('sample'+i,s.title)).join('')+'</div></div>'+
  '<p id="storage" class="'+(book.warning?'warn':'')+'"></p>'
 q('storage').textContent=book.warning||'草稿 · '+title+'　'+describe(p)+'。'+(g.stones?'选颜色落子，点同色子移除。':'点格摆子，再点同子移除。可拖动换位。')
 if(g.sizes)q('size').onchange=e=>replace({name:'空盘',flip,p:fresh(k,+e.target.value,Chess)})
 on('initial',()=>replace({name:'初始局面',flip,p:fresh(k,p.n,Chess)}))
 on('clear',()=>replace({name:'空盘',flip,p:{...p,b:p.b.map(()=>0),t:1,fen:''}}))
 for(const t of [1,-1])on('turn'+t,()=>adjust(p.b,t,null))
 for(const el of q('brushes').querySelectorAll('button'))el.onclick=()=>{brush=+el.dataset.brush;render()}
 on('erase',()=>{if(brush===0)resetBrush();else brush=0;render()})
 q('erase').setAttribute('aria-pressed',String(brush===0))
 on('undo',()=>travel('undo','redo'));q('undo').disabled=!book.undo.length
 on('redo',()=>travel('redo','undo'));q('redo').disabled=!book.redo.length
 on('save',()=>saveAs(book.draft))
 on('records',async()=>{
  const el=q('records')
  try{
   const {chooseRecord}=await import('./compose-records.js?rev=zc28')
   if(el!==q('records'))return
   chooseRecord(k,{dialog,button,apply:entry=>{close();replace(entry);window.scrollTo(0,0)}})
  }catch{toast('战绩暂时不可用，请重新载入页面。')}
 })
 on('transfer',()=>exchange(false));on('fen',()=>exchange(true))
 sets[k].forEach((s,i)=>on('sample'+i,()=>{
  replace({name:s.title,flip:false,p:example(k,i,Chess)})
  window.scrollTo(0,0)
 }))
 q('north').innerHTML='<b id="now"></b>'+button('flip','翻转 ⇅')
 q('now').textContent=(brush?'放'+piece(brush).replace('方',''):'橡皮擦')+' · '+team(p.t)+'走'
 q('north').insertAdjacentHTML('beforeend',button('examples','模板'))
 on('examples',()=>{
  dialog(name(k)+' · 教学局面',sets[k].map((s,i)=>'<div class="saved"><div><b>'+s.title+'</b><small>'+s.goal+'</small></div>'+button('template'+i,'载入','primary')+'</div>').join(''))
  sets[k].forEach((s,i)=>on('template'+i,()=>{close();q('sample'+i).click()}))
 })
 on('flip',()=>{book.draft={...book.draft,flip:!flip};write();render()})
 const el=q('board')
 for(const event of ['down','move','up','cancel'])el['onpointer'+event]=null
 paint(el,k,g,p,{flip,selected:null,targets:[]},stamp,drag)
 if(last!==null)el.querySelector('[data-i="'+last+'"]')?.classList.add('brush')
 const status=q('south')
 status.innerHTML='<span></span>';status.classList.remove('invalid')
 try{
  const {info}=inspect(p,Chess)
  status.firstChild.textContent=sets[k].find(row=>row.title===title)?.goal||info
  ready=true
 }catch(e){
  ready=false;status.firstChild.textContent=e.message;status.classList.add('invalid')
  for(const a of e.cells||[])el.querySelector('[data-i="'+a+'"]')?.classList.add('problem')
 }
 q('play').disabled=!ready
 on('play',()=>launch())
}
function saveAs(entry){
 dialog('保存'+name(k)+'局面','<label>名称<input id="nickname" maxlength="42" autocomplete="off"></label><p>'+describe(entry.p)+'。保存一份新副本，不会覆盖同名局面。</p>'+button('store','保存到本机','primary'))
 const field=q('nickname')
 field.value=entry.name;field.focus();field.select()
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)q('store').click()}
 on('store',()=>{
  const title=field.value.trim().slice(0,42)
  if(!title){q('feedback').textContent='请输入局面名称。';return}
  if(book.items.length>=60){q('feedback').textContent='每种棋可保存 60 个局面。请先导出并移除不再需要的局面。';return}
  book.items.unshift({...entry,name:title})
  if(!write()){
   book.items.shift();q('feedback').textContent=book.warning;return
  }
  close();toast('已保存 · '+title)
  if(q('studio').classList.contains('editing'))render()
 })
}
function shelf(){
 const intro=book.items.length?'点「打开」替换草稿，可撤销。':'还没有收藏。摆好棋子后点「保存局面」，或在 AI 对练中另存当前局面。'
 dialog(name(k)+' · 我的局面','<p>'+intro+'</p>'+book.items.map(({name,p},i)=>
  '<div class="saved"><div><b>'+esc(name)+'</b><small>'+(g.sizes?p.n+' 路 · ':'')+describe(p)+'</small></div>'+button('open'+i,'打开','primary')+button('remove'+i,'移除')+'</div>').join(''))
 book.items.forEach((entry,i)=>{
  on('open'+i,()=>{close();replace(entry);window.scrollTo(0,0)})
  on('remove'+i,()=>{
   dialog('移除这个局面？','<p>'+esc(entry.name)+' · '+describe(entry.p)+'。不影响当前草稿和实战对局。</p><div class="buttons">'+button('keep','取消')+button('drop','确认移除')+'</div>')
   on('keep',shelf)
   on('drop',()=>{
    book.items.splice(i,1)
    if(!write()){book.items.splice(i,0,entry);q('feedback').textContent=book.warning;return}
    render();shelf()
   })
  })
 })
}
function exchange(fen){
 const {p}=book.draft
 const data=fen?toFen(p):JSON.stringify({format:'ZChess.Position.1',...book.draft})
 dialog(fen?'国际象棋 · FEN':'局面 JSON','<label>'+(fen?'粘贴标准六段 FEN。手动修改棋子或先手会重置特殊权利与计数。':'仅含当前局面，导入时棋种须一致。')+'<textarea id="code" rows="5" spellcheck="false"></textarea></label><div class="buttons">'+button('apply','导入棋盘','primary')+button('copy','复制')+button('download','下载')+(fen?'':button('choose','打开文件')+'<input hidden id="upload" type="file" accept=".json,application/json">')+'</div>')
 const field=q('code')
 field.value=data
 on('copy',async()=>{
  field.focus();field.select()
  try{await navigator.clipboard.writeText(field.value);q('feedback').textContent='已复制。'}
  catch{q('feedback').textContent='已选中文本，请使用系统复制。'}
 })
 on('download',()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([field.value],{type:fen?'text/plain':'application/json'}))
  link.download='Z-Chess-'+k+(fen?'.fen':'.json')
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 })
 on('choose',()=>q('upload').click())
 if(!fen)q('upload').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  if(file.size>16384){q('feedback').textContent='请选择小于 16 KB 的单个局面。';return}
  try{field.value=await file.text()}catch{q('feedback').textContent='读取文件失败。'}
 }
 on('apply',()=>{
  try{
   if(field.value.length>16384)throw Error('内容超过局面大小限制。')
   let entry
   if(fen)entry={name:'FEN 导入',p:importFen(field.value,Chess),flip:book.draft.flip}
   else{
    const obj=JSON.parse(field.value)
    if(obj?.format!=='ZChess.Position.1')throw Error('请选择 Z·Chess 局面文件。')
    entry=validate(obj)
   }
   close();replace(entry);toast('已载入局面')
  }catch(e){q('feedback').textContent=e instanceof SyntaxError?'JSON 格式有误。原局面未改动。':e.message}
 })
}
function launch(resume=null){
 if(!ready)return
 const {p,name:title}=book.draft
 try{
  const task=taskFor(p,Chess),card={id:JSON.stringify(p),moves:[null],theme:title}
  if(resume&&resume.id!==card.id)return
  spar({task,card,resume,paths:[{name:title,frames:[]}],dialog,button,esc,
   entered:()=>{q('toast').hidden=true;q('south').classList.remove('invalid');q('studio').classList.remove('editing')},
   exit:()=>{render();window.scrollTo(0,0)},
   custom:{key:duelKey(k),
    keep:(f,flip)=>saveAs({name:'对练 · 第 '+f.depth+' 手',p:fromFrame(k,f),flip}),
    edit:(f,flip)=>{
     replace({name:'对练 · 第 '+f.depth+' 手',p:fromFrame(k,f),flip})
     render();window.scrollTo(0,0)
    }
   }
  })
 }catch(e){toast(resume?'无法还原本次对练，保留原局面。':'局面暂时不能开始对练。'+e.message)}
}
on('shelf',shelf)
on('guide',()=>dialog('如何摆局',
 '<p>选一枚棋子，再点棋盘。点同色同种的棋子可擦除，也可用橡皮擦。象棋和国际象棋还能拖动棋子换位。</p>'+
 '<p>选择轮到哪方走。红圈标出需要检查的地方。这里只核对基本规则，不证明所有局面都能从开局走到。允许为五子棋练习指定先手。</p>'+
 '<p>选「与 AI 对练」设置执方与强度。退回合可以改走，也可从某一步接着摆。退出对练回到原来的草稿。</p>'+
 '<p>手动摆局从这一刻起算历史。国际象棋如需易位或吃过路兵权，请导入 FEN。围棋不继承摆局前的劫、提子和停着，双方停着按盘面估算。中国象棋从摆好的局面重新计算重复和无吃子手数。</p>'+
 '<p>不同棋种分别保留本机草稿。命名局面每种棋最多 60 份。对练过程仅在本标签页暂存，不计入评测和战绩。可用 JSON 迁移单个局面。</p>'))
const requested=route.searchParams.get('game')
change(subjects.includes(requested)?requested:'chess')
if(route.searchParams.has('shelf')){
 route.searchParams.delete('shelf')
 history.replaceState(null,'',route)
 shelf()
}else if(route.searchParams.has('bring')){
 try{
  const value=JSON.parse(sessionStorage.getItem('tempo.compose.bring'))
  const entry=validate(value)
  replace(entry);toast('已带入实战训练局面，可撤销')
  sessionStorage.removeItem('tempo.compose.bring')
 }catch{toast('未能带入该局面，保留原草稿。')}
 route.searchParams.delete('bring')
 history.replaceState(null,'',route)
}else{
 try{
  const data=sessionStorage.getItem(duelKey(k))
  if(data)launch(JSON.parse(data))
 }catch{toast('对练记录无法读取，已保留草稿。')}
}
