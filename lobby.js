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
  mines:['扫雷','标记 · 排除','⚑','sun'],
  slide:['15 Puzzle','滑动 · 排序','15','sage']
 }
 const root=document.querySelector('#lobby'),q=s=>document.querySelector(s)
 function get(k,d){try{return JSON.parse(localStorage.getItem('tempo.'+k))??d}catch{return d}}
 function put(k,v){try{localStorage.setItem('tempo.'+k,JSON.stringify(v));return true}catch{return false}}
 const valid=k=>Object.hasOwn(catalog,k)
 const saved=get('choices',{}),brand='<span class="logo"><i></i>Tempo</span>'
 let main=valid(saved.main)?saved.main:'chess',likes=new Set((saved.likes||[]).filter(valid))
 function arrived(){
  try{const stamp=+sessionStorage.getItem('tempo.transit');sessionStorage.removeItem('tempo.transit');return Date.now()-stamp<30000&&stamp<=Date.now()}catch{return false}
 }
 function navigate(url){
  try{sessionStorage.setItem('tempo.transit',Date.now())}catch{}
  location.replace(url)
 }
 function warm(active){
  if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType))return
  const idle=window.requestIdleCallback||((f)=>setTimeout(f,700))
  let queue=[...likes].filter(x=>x!==active).flatMap(k=>k==='chess'?['chess.html','style.css?rev=history1','chess.js?rev=history1']: [k+'.js?rev=hall1'])
  if(active==='chess'&&[...likes].some(k=>k!=='chess'))queue.push('room.js?rev=hall1','room.css?rev=hall1')
  function next(){
   if(!queue.length||document.hidden)return
   const l=document.createElement('link');l.rel='prefetch';l.href=queue.shift()
   l.fetchPriority='low';document.head.append(l);setTimeout(()=>idle(next),1200)
  }
  setTimeout(()=>idle(next),2800)
 }
 function icon(k){
  const [, ,v,c]=catalog[k]
  return '<span aria-hidden="true" class="tile '+c+' '+k+'"><i>'+v+'</i></span>'
 }
 function lobby(){
  let pick=main
  root.innerHTML='<header>'+brand+'<span>棋艺与益智训练室</span><button id="lock">锁定</button></header><main class="hall"><div class="kicker">TEMPO　/　01 — 10</div><h1>今天，想玩哪一款？</h1><p>点击卡片选择主玩项目。点星号收藏感兴趣的游戏，空闲时会提前加载。</p><div class="cards"></div><div class="dock"><label><input type="checkbox" id="quick"> 下次解锁后直接进入主玩</label><div class="launchActions">'+(valid(saved.main)?'<button id="once">仅玩这次</button>':'')+'<button id="start" class="primary"></button></div></div><p role="status" id="info"></p></main>'
  q('#lock').onclick=()=>location.reload()
  q('#quick').checked=saved.quick??true
  const grid=q('.cards')
  function update(){
   for(let item of grid.children){
    let k=item.dataset.game,on=k===pick
    item.firstChild.setAttribute('aria-pressed',on)
    item.lastChild.setAttribute('aria-pressed',likes.has(k))
    item.lastChild.textContent=likes.has(k)?'★':'☆'
   }
   q('#start').textContent='进入'+catalog[pick][0]+'　→'
  }
  for(let [k,[name,sub]] of Object.entries(catalog)){
   const item=document.createElement('section')
   item.dataset.game=k
   item.innerHTML='<button class="choose">'+icon(k)+'<strong>'+name+'</strong><small>'+sub+'</small></button><button class="fav" aria-label="收藏'+name+'"></button>'
   item.firstChild.onclick=()=>{pick=k;update()}
   item.lastChild.onclick=()=>{if(!likes.delete(k))likes.add(k);update()}
   grid.append(item)
  }
  update()
  if(q('#once'))q('#once').onclick=()=>{put('choices',{...saved,likes:[...likes]});launch(pick)}
  q('#start').onclick=()=>{
   main=pick
   put('choices',{main,likes:[...likes],quick:q('#quick').checked})
   launch(main)
  }
 }
 async function launch(k){
  if(k==='chess')return navigate('chess.html')
  root.innerHTML='<main class="loading">正在布置'+catalog[k][0]+'…</main>'
  const link=document.createElement('link')
  link.rel='stylesheet';link.href='room.css?rev=hall1'
  try{
   let ready=new Promise((ok,no)=>{link.onload=ok;link.onerror=no})
   document.head.append(link)
   const [room,game]=await Promise.all([import('./room.js?rev=hall1'),import('./'+k+'.js?rev=hall1'),ready,import('./grid.js?rev=hall1'),...(['sudoku','mines','slide'].includes(k)?[import('./puzzles.js?rev=hall1')]:[])])
   document.title=catalog[k][0]+' · Tempo'
   room.mount(root,k,game.default)
   warm(k)
  }catch(e){
   console.error(e)
   root.innerHTML='<main class="loading">暂时无法加载，请检查连接。<button>返回大厅</button></main>'
   root.querySelector('button').onclick=()=>navigate('./')
  }
 }
 function gate(){
  root.innerHTML='<main class="welcome"><section class="art">'+brand+'<div class="print"><div class="gridArt"></div>'+['xiang','go','chess','five'].map(icon).join('')+'</div><div class="caption">TEN GAMES　 /　 ONE STUDIO</div></section><form id="gate"><div class="kicker">TEMPO　 /　 GAME STUDIO</div><h1>棋艺与益智训练室</h1><p>从第一步到整盘复盘，按自己的节奏练习。</p><label for="pw">访问密码</label><input id="pw" type="password" inputmode="numeric" autocomplete="current-password" placeholder="输入密码" required><button class="primary">进入训练室　→</button><small role="alert"></small></form></main>'
  q('#gate').onsubmit=async e=>{
   e.preventDefault()
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(q('#pw').value))
   if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!=='124640bf2792a0cdce2c04e13326d67bf013bac6ce546616b04888e7c4e68631'){
    q('#gate small').textContent='密码不正确';q('#pw').select();return
   }
   if(saved.quick&&valid(saved.main))launch(main)
   else lobby()
  }
 }
 if(root){if(arrived())lobby();else gate()}
 return {navigate,arrived,warm,get,put,brand,catalog}
})()
