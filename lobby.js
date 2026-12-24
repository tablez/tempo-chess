'use strict'
window.Tempo=(()=>{
 const catalog={
  chess:['国际象棋','开局 · 战术 · 实战','♞','sage'],
  xiang:['中国象棋','楚河汉界 · 排兵布阵','帥','clay'],
  go:['围棋','气与势 · 围空','●','sun'],
  five:['五子棋','攻守 · 连五','●','blue'],
  star:['跳棋','搭桥 · 连跳','✶','sage'],
  flight:['飞行棋','起飞 · 竞速','✈','blue'],
  jungle:['斗兽棋','河流 · 陷阱','虎','clay'],
  sudoku:['数独','推理 · 填数','9','blue'],
  mines:['扫雷','经典 · 纯推理','⚑','sun'],
  slide:['15 Puzzle','3×3 至 15×15','15','sage']
 }
 const root=document.querySelector('#lobby'),q=s=>document.querySelector(s)
 function get(k,d){try{return JSON.parse(localStorage.getItem('tempo.'+k))??d}catch{return d}}
 function put(k,v){try{localStorage.setItem('tempo.'+k,JSON.stringify(v));return true}catch{return false}}
 const valid=k=>Object.hasOwn(catalog,k)
 const saved=get('choices',{}),brand='<span class="logo"><i></i>Z·Chess</span>'
 const main=valid(saved.main)?saved.main:'chess'
 function home(){location.replace('./?hall=1')}
 function warm(active){
  if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType))return
  const current=get('choices',{}),likes=new Set((Array.isArray(current.likes)?current.likes:[]).filter(valid))
  const idle=window.requestIdleCallback||((f)=>setTimeout(f,700))
  let queue=[...likes].filter(x=>x!==active).flatMap(k=>k==='chess'?['chess.html?rev=zc34','style.css?rev=zc11','chess.js?rev=history1']: [k+'.js?rev='+(['sudoku','slide','mines'].includes(k)?'zc38':k==='flight'?'zc27':'zc11')])
  if(active==='chess'&&[...likes].some(k=>k!=='chess'))queue.push('room.js?rev=zc34','room.css?rev=zc38')
  function next(){
   if(!queue.length||document.hidden)return
   const l=document.createElement('link');l.rel='prefetch';l.href=queue.shift()
   l.fetchPriority='low';document.head.append(l);setTimeout(()=>idle(next),1200)
  }
  setTimeout(()=>idle(next),2800)
 }
 function intent(){
  const match=location.hash.match(/^#(resume|replay|review|library)=(active|[a-f0-9-]{36}|none)(?:@([1-9][0-9]{0,3}))?$/i)
  if(!match)return null
  history.replaceState(null,'',location.pathname+location.search)
  return {action:match[1],id:match[2],turn:match[1]==='review'&&match[3]?Number(match[3]):null}
 }
 function retry(k='',tag='',failed=false){
  const title=k?catalog[k][0]:'游戏大厅'
  root.innerHTML='<main class="loading"><h2>'+title+(failed?'未能打开':'仍在加载')+'</h2><p>请检查网络连接，已保存的进度会保留。</p><button class="primary">重新加载</button> <button id="returnHall">返回大厅</button></main>'
  root.querySelector('button').onclick=()=>{
   history.replaceState(null,'',k?'./?play='+k+tag:'./?hall=1')
   location.reload()
  }
  q('#returnHall').hidden=!k
  q('#returnHall').onclick=home
 }
 async function lobby(){
  root.innerHTML='<main class="loading">正在打开游戏大厅…</main>'
  const link=document.createElement('link')
  link.rel='stylesheet';link.href='hall.css?rev=zc30'
  const timeout=setTimeout(()=>retry(),7000)
  try{
   const ready=new Promise((ok,no)=>{link.onload=ok;link.onerror=no})
   document.head.append(link)
   const [hall]=await Promise.all([import('./hall.js?rev=zc31'),ready,import('./hall-art.js?rev=zc11'),import('./hall-data.js?rev=zc18')])
   hall.mountHall(root,(...args)=>{link.remove();launch(...args)},brand)
  }catch(err){
   console.error(err)
   retry('','',true)
  }finally{clearTimeout(timeout)}
 }
 async function launch(k,action='',id=''){
  const tag=action?'#'+action+'='+(id||'none'):location.hash
  if(k==='chess')return location.replace('chess.html?rev=zc34'+tag)
  const timeout=setTimeout(()=>retry(k,tag),7000)
  root.innerHTML='<main class="loading">正在布置'+catalog[k][0]+'…</main>'
  const link=document.createElement('link')
  link.rel='stylesheet';link.href='room.css?rev=zc38'
  try{
   let ready=new Promise((ok,no)=>{link.onload=ok;link.onerror=no})
   document.head.append(link)
   const [room,game]=await Promise.all([import('./room.js?rev=zc34'),import('./'+k+'.js?rev='+(['sudoku','slide','mines'].includes(k)?'zc38':k==='flight'?'zc27':'zc11')),ready,import('./grid.js?rev=zc12'),...(['sudoku','mines','slide'].includes(k)?[import('./puzzles.js?rev=zc38')]:[])])
   const route=new URL(location.href)
   route.hash=tag;route.searchParams.delete('hall');route.searchParams.set('play',k)
   history.replaceState(null,'',route)
   document.title='Z·Chess · '+catalog[k][0]
   room.mount(root,k,game.default)
   warm(k)
  }catch(e){
   console.error(e)
   retry(k,tag,true)
  }finally{clearTimeout(timeout)}
 }
 function unreadable(key,value){
  const node=document.createElement('main')
  node.className='loading';node.style.padding='8vh 6vw'
  node.innerHTML='<h2>未能还原上次的对局</h2><p>已保留本机记录。可下载原始数据，其他游戏仍可正常使用。</p><button id="rawExport">下载原始数据</button> <button id="backHall">返回大厅</button>'
  document.body.prepend(node)
  if(root)root.hidden=true
  if(q('#app'))q('#app').hidden=true
  q('#backHall').onclick=home
  q('#rawExport').onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([value],{type:'application/json'}));a.download=key+'-原始存档.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),20000)
  }
 }
 function raw(key){try{return localStorage.getItem('tempo.'+key)}catch{return null}}
 if(root){
  const route=new URLSearchParams(location.search)
  if(route.has('hall'))lobby()
  else if(valid(route.get('play')))launch(route.get('play'))
  else if(saved.quick&&valid(saved.main))launch(main)
  else lobby()
 }
 // Load the report only on a real finish or when explicitly requested.
 function battle(button,fresh,describe,notify){
  let timer,token=0
  const abort=new AbortController()
  function stop(){
   clearTimeout(timer);abort.abort();token++
  }
  async function show(auto){
   const request=++token
   const active=()=>request===token&&button.isConnected&&!document.hidden&&!q('#modal').open
   try{
    if(!active())return
    const report=await import('./battle.js?rev=zc19')
    if(active())await report.show(describe(),active,auto)
   }catch(e){if(active())notify('战报暂未载入，棋谱仍可查看。请重试。')}
   finally{if(auto)abort.abort()}
  }
  button.onclick=()=>{stop();show(false)}
  if(!fresh)return
  for(const type of ['pagehide','visibilitychange','keydown','pointerdown'])window.addEventListener(type,stop,{capture:true,signal:abort.signal})
  timer=setTimeout(()=>show(true),matchMedia('(prefers-reduced-motion: reduce)').matches?240:870)
 }
 return {home,warm,get,put,brand,catalog,intent,unreadable,raw,battle}
})()
