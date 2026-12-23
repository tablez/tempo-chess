'use strict'
let shelf=read('games',[])
let notes={},gameTitle=''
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
  historyPanel();autosave();archive();$('modal').close()
 })
 save.className='primary'
 $('content').append(area,save);area.focus()
}
function snapshotGame(){
 return {format:'Tempo',version:1,date:new Date().toISOString(),title:gameTitle||(mode==='study'?openings[opening][0]:modes[mode]),notes:{...notes},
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
 return {format:'Tempo',version:1,notes:cleanNotes,mode:type,color:obj.color==='b'?'b':'w',level:[0,1,2].includes(obj.level)?obj.level:1,opening:idx,route,
 title:typeof obj.title==='string'?obj.title.trim().slice(0,64)||'导入棋局':'导入棋局',
 date:Number.isFinite(Date.parse(obj.date))?new Date(obj.date).toISOString():new Date().toISOString(),result:result(c),moves:sans}
}
function autosave(){
 $('autosave').textContent=write('current',moves.length?snapshotGame():null)?moves.length?'已自动保存到本机':'':'本机存储不可用，请导出'
}
function archive(manual=true){
 if(!moves.length)return
 let obj=snapshotGame(),same=x=>x.moves.join(' ')===obj.moves.join(' ')&&x.mode===obj.mode&&x.color===obj.color
 let old=shelf.find(same)
 if(old){obj.title=old.title;if(!manual)obj.notes={...old.notes,...obj.notes}}
 let next=[obj,...shelf.filter(x=>!same(x))]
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
 c.header('Event','Tempo','Date',x.date.slice(0,10).replaceAll('-','.'),'Result',x.result)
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
  let merged=[],seen=new Map()
  for(const obj of valid.concat(shelf)){
   const key=JSON.stringify([obj.moves,obj.mode,obj.color])
   if(!seen.has(key)){seen.set(key,obj);merged.push(obj)}
   else{const entry=seen.get(key);entry.notes={...obj.notes,...entry.notes}}
  }
  if(!write('games',merged))throw Error('本地存储空间不足')
  shelf=merged;library();$('importMsg').textContent='已校验 '+valid.length+' 盘，相同记录已合并。'
 }catch(e){msg.textContent='导入失败，原棋局未改变。'+(e instanceof SyntaxError?'请检查 JSON 格式。':e.message)}
}
function loadGame(x,inspect=false){
 $('modal').close()
 newGame(x.mode,{...x,paused:true})
 if(inspect)review(1)
}
function library(){
 modal('我的棋库')
 const root=$('content')
 root.innerHTML='<p class="note">存档仅保存在当前设备的浏览器中。跨设备使用时请导出 JSON。</p><div class="split" id="downloads"></div><input type="file" accept=".json,.pgn" id="upload" hidden><div role="status" id="importMsg"></div><input id="search" placeholder="搜索名称或棋谱，例如 e4 e5"><div id="records"></div>'
 let batch=button('全部 JSON',()=>download('tempo-library.json',JSON.stringify(shelf,null,2),'application/json'))
 batch.disabled=!shelf.length
 $('downloads').append(button('导入 JSON / PGN',()=>$('upload').click()),batch,button('学习进度',trainingStats))
 if(moves.length)$('downloads').append(button('当前 JSON',()=>exportGame(snapshotGame())),button('当前 PGN',()=>exportGame(snapshotGame(),true)))
 $('upload').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
 function list(){
  let el=$('records');el.replaceChildren()
  for(const obj of shelf){
   if(!(obj.title+' '+obj.moves.join(' ')+' '+Object.values(obj.notes||{}).join(' ')).toLowerCase().includes($('search').value.toLowerCase().trim()))continue
   let item=document.createElement('section'),name=document.createElement('b'),desc=document.createElement('p'),bar=document.createElement('div')
   item.className='record';name.textContent=obj.title;desc.className='note'
   desc.textContent=new Date(obj.date).toLocaleString('zh-CN')+' · '+obj.moves.length+' 步 · '+(obj.result==='*'?'未终局':obj.result)
   if(Object.keys(obj.notes||{}).length)desc.textContent+=' · '+Object.keys(obj.notes).length+' 条笔记'
   bar.className='split'
   bar.append(button('复盘',()=>loadGame(obj,true)),button('载入',()=>loadGame(obj)),button('JSON',()=>exportGame(obj)),button('PGN',()=>exportGame(obj,true)),button('改名',()=>{
    let title=prompt('棋局名称',obj.title)?.trim()
    if(title){let next=shelf.map(x=>x===obj?{...x,title:title.slice(0,64)}:x);if(write('games',next)){shelf=next;list()}}
   }),button('删除',()=>{
    if(!confirm('从棋库删除这条记录？'))return
    let next=shelf.filter(x=>x!==obj)
    if(write('games',next)){shelf=next;library()}
   }))
   item.append(name,desc,bar);el.append(item)
  }
  if(!el.children.length)el.textContent=shelf.length?'没有匹配的棋局':'还没有存档。走棋后点击「保存」，或导入棋谱。'
 }
 $('search').oninput=list;list()
}
$('library').onclick=library
$('save').onclick=()=>archive()
