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
  slide:['15 Puzzle','3×3 至 15×15','15','sage']
 }
 const root=document.querySelector('#lobby'),q=s=>document.querySelector(s)
 function get(k,d){try{return JSON.parse(localStorage.getItem('tempo.'+k))??d}catch{return d}}
 function put(k,v){try{localStorage.setItem('tempo.'+k,JSON.stringify(v));return true}catch{return false}}
 const valid=k=>Object.hasOwn(catalog,k)
 const saved=get('choices',{}),brand='<span class="logo"><i></i>Z·Chess</span>'
 let main=valid(saved.main)?saved.main:'chess',likes=new Set((saved.likes||[]).filter(valid))
 function home(){location.replace('./?hall=1')}
 function warm(active){
  if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType))return
  const idle=window.requestIdleCallback||((f)=>setTimeout(f,700))
  let queue=[...likes].filter(x=>x!==active).flatMap(k=>k==='chess'?['chess.html?rev=zc10','style.css?rev=zc10','chess.js?rev=history1']: [k+'.js?rev=zc10'])
  if(active==='chess'&&[...likes].some(k=>k!=='chess'))queue.push('room.js?rev=zc10','room.css?rev=zc10')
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
  root.innerHTML='<header>'+brand+'<span class="subtitle">Puzzle · 10 in 1 with AI</span></header><main class="hall"><div class="kicker">棋艺与益智训练室</div><h1>今天，想玩哪一款？</h1><p>点击卡片选择主玩项目。点星号收藏感兴趣的游戏，空闲时会提前加载。</p><div class="cards"></div><div class="dock"><label><input type="checkbox" id="quick"> 下次直达主玩</label><div class="launchActions">'+(valid(saved.main)?'<button id="once">仅玩这次</button>':'')+'<button id="start" class="primary"></button></div></div><p role="status" id="info"></p></main>'
  q('#quick').checked=saved.quick??true
  const headline=q('.hall h1'),heading=document.createElement('div')
  heading.className='hallTitle'
  headline.replaceWith(heading)
  heading.append(headline)
  heading.insertAdjacentHTML('beforeend','<div class="hubLinks"><a id="labHub" href="lab.html?rev=zc10">实战训练 ↗</a><a id="progressHub" href="progress.html?rev=zc10">进度中心 ↗</a></div>')
  const now=new Date()
  const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
  const results=get('training.days',{})?.[date]
  const finished=['chess','xiang','go','five'].filter(k=>results?.[k]?.won).length
  q('.hall').insertAdjacentHTML('afterbegin','<a href="daily.html?rev=zc10" class="dailyCard"><span class="dailySeal" aria-hidden="true">四</span><span><b>每日四棋</b><small>国际象棋 · 中国象棋 · 围棋 · 五子棋</small></span><span class="dailyLink"><b>'+finished+' / 4</b>　'+(finished===4?'查看成绩':finished?'继续训练':'开始训练')+' →</span></a>')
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
  if(k==='chess')return location.replace('chess.html?rev=zc10')
  root.innerHTML='<main class="loading">正在布置'+catalog[k][0]+'…</main>'
  const link=document.createElement('link')
  link.rel='stylesheet';link.href='room.css?rev=zc10'
  try{
   let ready=new Promise((ok,no)=>{link.onload=ok;link.onerror=no})
   document.head.append(link)
   const [room,game]=await Promise.all([import('./room.js?rev=zc10'),import('./'+k+'.js?rev=zc10'),ready,import('./grid.js?rev=zc10'),...(['sudoku','mines','slide'].includes(k)?[import('./puzzles.js?rev=zc10')]:[])])
   const route=new URL(location.href)
   route.searchParams.delete('hall');route.searchParams.set('play',k)
   history.replaceState(null,'',route)
   document.title='Z·Chess · '+catalog[k][0]
   room.mount(root,k,game.default)
   warm(k)
  }catch(e){
   console.error(e)
   root.innerHTML='<main class="loading">暂时无法加载，请检查连接。<button>返回大厅</button></main>'
   root.querySelector('button').onclick=home
  }
 }
 if(root){
  const route=new URLSearchParams(location.search)
  if(route.has('hall'))lobby()
  else if(valid(route.get('play')))launch(route.get('play'))
  else if(saved.quick&&valid(saved.main))launch(main)
  else lobby()
 }
 return {home,warm,get,put,brand,catalog}
})()
