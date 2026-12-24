'use strict'
let shelf=read('games',[])
let notes={},gameTitle='',returnGame=null,activeId='',recordDate='',visits={},removed=false
function recordID(){return crypto.randomUUID()}
function syncShelf(){
 const fresh=read('games',[])
 if(!Array.isArray(fresh))return
 const other=fresh.find(x=>x.id===activeId),prior=shelf.find(x=>x.id===activeId)
 if(other&&moves.length){
  if(matches(other,snapshotGame())){
   visits.replayed||=other.replayed;visits.reviewed||=other.reviewed;notes={...other.notes,...notes}
  }else if(!prior||!matches(prior,other))activeId=recordID()
 }
 shelf=fresh
}
if(typeof window!=='undefined'&&window.addEventListener){
 window.addEventListener('storage',e=>{if(e.key==='tempo.games')syncShelf()})
 window.addEventListener('pageshow',e=>{if(e.persisted)syncShelf()})
}
function matches(a,b){return a.mode===b.mode&&a.color===b.color&&a.moves.join(' ')===b.moves.join(' ')}
if(shelf.some(x=>!x.id)){
 for(const x of shelf)if(!x.id)x.id=recordID()
 write('games',shelf)
}
function initRecord(opts){
 const saved=opts.id?shelf.find(x=>x.id===opts.id&&matches(x,opts)):opts.moves&&opts.date?shelf.find(x=>matches(x,opts)):null
 activeId=opts.id||saved?.id||recordID()
 recordDate=opts.date||new Date().toISOString()
 visits={reviewed:!!(saved?.reviewed||opts.reviewed),replayed:!!(saved?.replayed||opts.replayed)}
 removed=false
}
function changeRecord(undo=false){
 if(removed||undo&&shelf.some(x=>x.id===activeId)){activeId=recordID();removed=false}
 visits={replayed:false,reviewed:false}
 recordDate=new Date().toISOString()
}
function outcome(x){
 if(x.result==='*')return x.mode==='study'?'开局练习':'未终局'
 if(x.result==='1/2-1/2')return '和棋'
 const winner=x.result==='1-0'?'w':'b'
 return x.mode==='play'?(x.color===winner?'胜利':'负局'):sideName(winner)+'胜'
}
function setVisitStyle(b,name,seen){
 b.classList.add('visit')
 b.classList.toggle('seen',!!seen)
 b.textContent=(seen?'✓ ':'')+name
 b.title=(seen?'已'+name+'，点击重看':name)
 return b
}
function markVisit(key){
 visits[key]=true
 if(returnGame?.id===activeId&&matches(returnGame,snapshotGame())){
  returnGame[key]=true
  write('current',returnGame)
 }
 if(!returnGame)autosave()
 if(!removed)archive(false)
}
function showNote(){
 const str=notes[offset()]||''
 $('memoText').hidden=!str;$('memoText').textContent=str
 $('memoButton').disabled=!offset()
 $('memoButton').textContent=str?'编辑笔记':'写笔记'
}
$('memoButton').onclick=()=>{
 stop()
 const n=offset()
 if(!n)return
 modal('实战笔记 · '+sanAt(n-1))
 const area=document.createElement('textarea')
 area.rows=6;area.maxLength=800;area.placeholder='我当时在防什么？忽略了对方哪一着？';area.value=notes[n]||''
 const save=button('保存到棋库',()=>{
  let value=area.value.trim()
  if(value)notes[n]=value
  else delete notes[n]
  if(returnGame?.id===activeId&&matches(returnGame,snapshotGame())){
   returnGame.notes={...notes};write('current',returnGame)
  }
  historyPanel();autosave();archive();$('modal').close()
 })
 save.className='primary'
 $('content').append(area,save);area.focus()
}
function snapshotGame(){
 return {format:'Tempo',version:1,id:activeId,date:recordDate,...visits,title:gameTitle||(mode==='study'?openings[opening][0]:modes[mode]),notes:{...notes},
  mode,color,level,opening,route,result:result(),moves:moves.map(m=>m.san)}
}
function validate(obj){
 if(!obj||!Array.isArray(obj.moves)||!obj.moves.length||obj.moves.length>600)throw Error('每盘需含 1 至 600 步')
 const c=new Chess(),sans=[]
 for(let [i,s] of obj.moves.entries()){
  if(typeof s!=='string'||s.length>12||c.game_over())throw Error('第 '+(i+1)+' 步格式或局面错误')
  const m=c.move(s)
  if(!m)throw Error('第 '+(i+1)+' 步不合法')
  sans.push(m.san)
 }
 const idx=Number.isInteger(obj.opening)&&openings[obj.opening]?obj.opening:0
 let type=['study','play','free'].includes(obj.mode)?obj.mode:'free'
 const route=[0,1,2].includes(obj.route)?obj.route:-1
 if(type==='study'){
  const base=getLesson(idx,route)
  if(!sans.slice(0,-1).every((s,i)=>s===base[i])||sans.length>base.length)type='free'
 }
 const cleanNotes={}
 for(let i=1;i<=sans.length;i++)if(typeof obj.notes?.[i]==='string')cleanNotes[i]=obj.notes[i].trim().slice(0,800)
 return {format:'Tempo',version:1,id:typeof obj.id==='string'&&/^[0-9a-f-]{36}$/i.test(obj.id)?obj.id:null,reviewed:obj.reviewed===true,replayed:obj.replayed===true,notes:cleanNotes,mode:type,color:obj.color==='b'?'b':'w',level:[0,1,2].includes(obj.level)?obj.level:1,opening:idx,route,
 title:typeof obj.title==='string'?obj.title.trim().slice(0,64)||'导入棋局':'导入棋局',
 date:Number.isFinite(Date.parse(obj.date))?new Date(obj.date).toISOString():new Date().toISOString(),result:result(c),moves:sans}
}
function autosave(){
 if(returnGame){$('autosave').textContent='正在查看存档 · 当前局已保留';return}
 $('autosave').textContent=write('current',moves.length?snapshotGame():null)?moves.length?'已自动保存到本机':'':'本机存储不可用，请导出'
}
function archive(manual=true){
 if(!moves.length||removed&&!manual)return
 removed=false
 let obj=snapshotGame(),same=x=>x.id===activeId
 let old=shelf.find(same)
 if(old){
  obj.title=old.title
  if(matches(old,obj)){obj.replayed||=old.replayed;obj.reviewed||=old.reviewed}
  if(!manual)obj.notes={...old.notes,...obj.notes}
 }
 let next=old?shelf.map(x=>same(x)?obj:x):[obj,...shelf]
 if(write('games',next)){shelf=next;if(manual)toast('已保存到棋库')}
 else toast('保存失败，请导出 JSON 备份')
}
function download(name,data,type){
 const link=document.createElement('a')
 const url=URL.createObjectURL(new Blob([data],{type}))
 link.href=url;link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function pgn(x){
 const c=new Chess()
 x.moves.forEach(s=>c.move(s))
 c.header('Event','Z·Chess','Date',x.date.slice(0,10).replaceAll('-','.'),'Result',x.result)
 return c.pgn()
}
function exportGame(x,asPGN=false){
 const key='tempo-'+x.date.slice(0,19).replaceAll(':','-')
 if(asPGN)download(key+'.pgn',pgn(x),'application/x-chess-pgn')
 else download(key+'.json',JSON.stringify(x,null,2),'application/json')
}
async function importFile(file){
 if(!file)return
 const msg=$('importMsg')
 try{
  if(file.size>2000000)throw Error('文件超过 2 MB')
  const text=(await file.text()).trim()
  let data
  if(/^[\[{]/.test(text)&&!text.match(/^\[\w+\s+"/)){
   const input=JSON.parse(text)
   data=Array.isArray(input)?input:[input]
  }else{
   if(text.length>30000||/\[(FEN|SetUp)\s/i.test(text))throw Error('仅支持从标准初始局面开始的单局 PGN')
   const g=new Chess()
   if(!g.load_pgn(text.replace(/\r/g,''),{sloppy:true}))throw Error('PGN 无法解析')
   data=[{title:file.name,moves:g.history()}]
  }
  if(!data.length||data.length>200||data.reduce((n,x)=>n+(x?.moves?.length||0),0)>6000)throw Error('单次请导入 1 至 200 盘，合计不超过 6000 步')
  let valid=[]
  for(let x of data){valid.push(validate(x));if(valid.length%5===0)await new Promise(ok=>setTimeout(ok,0))}
  // Keep local identities stable. Earlier snapshots in a backup must never
  // replace the active game or claim its ID if it hasn't been archived yet.
  const current=returnGame||snapshotGame(),records=new Map(shelf.map(x=>[x.id,x]))
  for(const obj of valid){
   const prior=obj.id?records.get(obj.id):[...records.values()].find(x=>matches(x,obj))
   let entry=prior
   if(prior&&!matches(prior,obj)||!prior&&obj.id===current.id&&!matches(current,obj)){
    entry=[...records.values()].find(x=>x.date===obj.date&&matches(x,obj))
    if(!entry)obj.id=recordID()
   }
   if(entry){
    records.set(entry.id,{...entry,replayed:!!(obj.replayed||entry.replayed),reviewed:!!(obj.reviewed||entry.reviewed),notes:{...obj.notes,...entry.notes}})
   }else{
    obj.id||=recordID();records.set(obj.id,obj)
   }
  }
  const merged=[...records.values()]
  if(!write('games',merged))throw Error('本地存储空间不足')
  shelf=merged
  const here=records.get(activeId)
  if(here&&matches(here,snapshotGame())){
   notes={...here.notes,...notes};visits.replayed||=!!here.replayed;visits.reviewed||=!!here.reviewed
   if(!returnGame)autosave()
   sync();historyPanel()
  }
  const back=returnGame&&records.get(returnGame.id)
  if(back&&matches(back,returnGame)){
   returnGame.replayed||=!!back.replayed;returnGame.reviewed||=!!back.reviewed
   returnGame.notes={...back.notes,...returnGame.notes};write('current',returnGame)
  }
  library();$('importMsg').textContent='已校验 '+valid.length+' 盘，相同记录已合并。'
 }catch(e){msg.textContent='导入失败，原棋局未改变。'+(e instanceof SyntaxError?'请检查 JSON 格式。':e.message)}
}
function loadGame(x,action='load',turn=null){
 $('modal').close()
 const inspect=action!=='load'
 if(!returnGame&&x.id===activeId&&!matches(x,snapshotGame()))activeId=recordID()
 if(inspect&&!returnGame){
  if(moves.length)archive(false)
  returnGame=snapshotGame()
 }
 newGame(x.mode,{...x,paused:true,inspect,skip:inspect})
 if(inspect){
  $('autosave').textContent='正在查看存档 · 当前局已保留'
  review(action==='replay'?0:turn||1,action==='replay',action==='sheet')
 }
}
function library(){
 if(rev){stop();rev.book?.flush()}
 modal('本地战绩与棋库')
 $('modal').classList.add('wide')
 const root=$('content')
 root.innerHTML='<p class="note">存档仅保存在当前设备的浏览器中。跨设备使用时请导出 JSON。</p><div class="split" id="downloads"></div><input type="file" accept=".json,.pgn" id="upload" hidden><div role="status" id="importMsg"></div><input id="search" placeholder="搜索名称或棋谱，例如 e4 e5"><div id="records"></div>'
 const games=shelf.filter(x=>x.mode==='play'&&x.result!=='*')
 const totals=['胜利','负局','和棋'].map(v=>games.filter(x=>outcome(x)===v).length)
 const stats=document.createElement('div')
 stats.className='results'
 for(const [i,label] of ['人机完局','胜','负','和','胜率'].entries()){
  const cell=document.createElement('div'),n=document.createElement('b')
  n.textContent=[games.length,...totals,games.length?Math.round(100*totals[0]/games.length)+'%':'—'][i]
  cell.append(n,label);stats.append(cell)
 }
 root.prepend(stats)
 const filters=document.createElement('div')
 filters.className='filters'
 const filter=document.createElement('select')
 filter.setAttribute('aria-label','筛选战绩')
 for(const name of ['全部记录','人机完局','未终局','未回放','未复盘','胜利','负局','和棋','开局训练','自由摆演'])filter.add(new Option(name,name))
 filter.onchange=list
 $('search').placeholder='搜索名称、棋谱或笔记'
 root.insertBefore(filters,$('search'));filters.append($('search'),filter)
 const tip=document.createElement('small')
 tip.textContent='蓝色表示未看，灰色表示已看。回放和复盘可随时重看。'
 root.insertBefore(tip,$('records'))
 let batch=button('全部 JSON',()=>download('tempo-library.json',JSON.stringify(shelf,null,2),'application/json'))
 batch.disabled=!shelf.length
 $('downloads').append(button('导入 JSON / PGN',()=>$('upload').click()),batch,button('学习进度',trainingStats))
 if(moves.length)$('downloads').append(button('当前 JSON',()=>exportGame(snapshotGame())),button('当前 PGN',()=>exportGame(snapshotGame(),true)))
 $('upload').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
 function list(){
  const progress=[]
  let el=$('records');el.replaceChildren()
  const match=x=>[true,x.mode==='play'&&x.result!=='*',x.result==='*'&&x.mode!=='study',!x.replayed,!x.reviewed,...['胜利','负局','和棋'].map(v=>x.mode==='play'&&outcome(x)===v),x.mode==='study',x.mode==='free'][filter.selectedIndex]
  for(const obj of shelf.filter(match).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))){
   if(!(obj.title+' '+obj.moves.join(' ')+' '+Object.values(obj.notes||{}).join(' ')).toLowerCase().includes($('search').value.toLowerCase().trim()))continue
   let item=document.createElement('section'),name=document.createElement('b'),desc=document.createElement('p'),bar=document.createElement('div')
   item.className='record';name.textContent=obj.title;desc.className='note'
   const badge=document.createElement('strong');badge.className='badge';badge.textContent=outcome(obj)
   if(badge.textContent==='负局')badge.classList.add('loss')
   if(obj.result==='*')badge.classList.add('pending')
   desc.textContent=new Date(obj.date).toLocaleString('zh-CN')+' · '+obj.moves.length+' 步 · '+(obj.mode==='play'?('执'+(obj.color==='w'?'白':'黑')+' · '+['入门','进阶','挑战'][obj.level]):modes[obj.mode])
   if(Object.keys(obj.notes||{}).length)desc.textContent+=' · '+Object.keys(obj.notes).length+' 条笔记'
   bar.className='split'
   bar.append(setVisitStyle(button('',()=>loadGame(obj,'replay')),'回放',obj.replayed),setVisitStyle(button('',()=>loadGame(obj,'review')),'复盘',obj.reviewed),button('载入',()=>loadGame(obj)),button('JSON',()=>exportGame(obj)),button('PGN',()=>exportGame(obj,true)),button('改名',()=>{
    let title=prompt('棋局名称',obj.title)?.trim()
    if(title){let next=shelf.map(x=>x===obj?{...x,title:title.slice(0,64)}:x);if(write('games',next)){shelf=next;list()}}
   }),button('删除',()=>{
    if(!confirm('从棋库删除这条记录？'))return
    let next=shelf.filter(x=>x!==obj)
    if(write('games',next)){
     if(activeId===obj.id)removed=true
     import('./review-book.js?rev=zc34').then(m=>m.removeGame('chess',obj.id)).catch(()=>{})
     shelf=next;library()
    }
   }))
   item.append(badge,name,desc,bar);el.append(item)
   progress.push({game:obj,node:item,open:()=>loadGame(obj,'sheet')})
  }
  if(progress.length)import('./review-book.js?rev=zc34').then(m=>m.decorate('chess',progress)).catch(()=>{})
  if(!el.children.length)el.textContent=shelf.length?'没有匹配的棋局':'还没有存档。走棋后点击「保存」，或导入棋谱。'
 }
 $('search').oninput=list;list()
}
$('library').onclick=library
$('save').onclick=()=>archive()
