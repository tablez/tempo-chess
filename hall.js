import {glyph,picture,scene} from './hall-art.js?rev=zc11'
import {types,boards,name,esc,dashboard} from './hall-data.js?rev=zc18'

export function mountHall(root,open,brand){
 const {put,get,catalog}=window.Tempo
 const q=id=>document.getElementById(id)
 const saved=get('choices',{}),main=types.includes(saved.main)?saved.main:null
 const likes=new Set(Array.isArray(saved.likes)?saved.likes.filter(k=>types.includes(k)):[])
 const tabs=[['all','全部'],['classic','经典棋类'],['casual','休闲对战'],['logic','益智'],['likes','收藏']]
 let pick=main||'chess',filter='all',info,departure=false
 root.innerHTML='<div id="entry"><header class="mast"><div class="mastInner">'+brand+'<span class="subtitle">Puzzle · 10 in 1 with AI</span><div class="mastButtons"><a id="profile" href="profile.html?rev=zc31"><span>成长</span>档案</a><a id="school" href="path.html?rev=zc30">四棋学堂</a><button id="vault">'+glyph('archive')+'对局中心</button><button id="themeMenu" aria-label="大厅外观" title="大厅外观">'+glyph('sun')+'</button></div></div></header>'+
 '<main class="hall"><div class="feature"><section class="skillHero"><div class="bannerArt">'+scene()+'</div><div class="dailyCopy"><div class="miniTracks"><a id="sprintHub" href="sprint.html?rev=zc30">限手挑战 · 20 关 ↗</a><a id="dailyDate" href="tactic.html?rev=zc25"></a></div><h1><a href="skill.html?rev=zc22">棋力评测</a></h1><p>与 AI 实战，记录四种棋的进步</p><div id="dailyAction"><a href="skill.html?rev=zc22" id="skillHub"><b>开始评测 '+glyph('arrow')+'</b></a><a class="dailyCard" href="daily.html?rev=zc12"></a></div></div></section>'+
 '<div class="portals"><a id="linesHub" href="lines.html?rev=zc26"><i>'+glyph('play')+'</i><div><b>开局研究室</b><small>58 条路线<span> · 我的开局树</span></small></div>'+glyph('arrow')+'</a>'+[['labHub','lab','实战训练'],['progressHub','progress','益智进度']].map(([id,f,t])=>'<a id="'+id+'" href="'+f+'.html?rev=zc28"><i>'+glyph(f)+'</i><div><b>'+t+'</b><small></small></div>'+glyph('arrow')+'</a>').join('')+'</div></div>'+
 '<section id="recent" hidden></section>'+
 '<section class="collection"><div class="catalogTitle"><div class="offLabel"><h2>游戏库</h2><button id="offline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg><span>离线游玩</span></button></div><div class="filterButtons" role="group" aria-label="游戏分类">'+tabs.map(([id,text])=>'<button data-category="'+id+'">'+text+'</button>').join('')+'</div></div>'+
 '<div class="cards"></div><div id="noCards" hidden>点游戏右上角的星标，把喜欢的游戏收藏到这里。<button id="allGames">查看全部</button></div></section>'+
 '<div class="dock"><div class="selection"><span id="choiceIcon"></span><div><b id="choiceName"></b><small id="choiceInfo"></small></div></div><label><input type="checkbox" id="quick">下次直达主玩</label><div class="launchActions">'+(main?'<button id="once">仅玩这次</button>':'')+'<button id="start" class="primary"></button></div></div>'+
 '<p id="info" role="status" hidden></p></main><dialog id="hallDialog"></dialog></div>'
 q('quick').checked=saved.quick??true
 const dialog=q('hallDialog')
 const grid=root.querySelector('.cards')
 for(const k of types){
  const item=document.createElement('section')
  item.dataset.game=k
  item.innerHTML='<button class="choose"><span class="art">'+picture(k)+'</span><b>'+name(k)+'</b><small>'+catalog[k][1]+'</small></button><button class="fav" aria-label="收藏'+name(k)+'" title="收藏后会在空闲时预加载">'+glyph('star')+'</button>'
  item.firstElementChild.onclick=()=>{pick=k;update()}
  item.lastElementChild.onclick=()=>{
   if(!likes.delete(k))likes.add(k)
   remember({likes:[...likes]});update()
  }
  grid.append(item)
 }
 function remember(changes){
  const previous=get('choices',{})
  if(!put('choices',{...(typeof previous==='object'?previous:{}),...changes}))notify('存储不可用，本次选择只在当前页面生效。')
 }
 function notify(message){
  q('info').textContent=message;q('info').hidden=false
  clearTimeout(notify.id);notify.id=setTimeout(()=>{if(q('info'))q('info').hidden=true},4200)
 }
 function showVault(tab='all'){
  import('./hall-vault.js?rev=zc20a').then(({openVault})=>{
   if(dialog.isConnected&&!dialog.open)openVault(dialog,tab,activate)
  }).catch(()=>notify('暂时无法读取对局中心，请检查网络或浏览器存储。'))
 }
 async function activate(item,action='resume'){
  if(departure)return
  departure=true
  const k=item.k
  try{
   if(item.skill)return location.assign('skill.html?rev=zc22&game='+k+(item.active?'&resume=1':'&record='+item.id))
   if(item.puzzle){
    const m=await import('./progress-store.js?rev=zc11')
    const slot=item.slot||m.entries().find(x=>x.k===k&&x.active)
    if(!slot?.s)throw Error('这份进度已改变，请重新选择。')
    if(!slot.active||slot.s.paused)m.resume(slot)
   }
   depart(k,action,item.active?'active':item.id)
  }catch(e){departure=false;notify(e.name==='Error'?e.message:'无法加载，请稍后重试。');refresh()}
 }
 function depart(k,action='',id=''){
  teardown();open(k,action,id)
 }
 function refresh(){
  if(!root.contains(grid))return
  info=dashboard()
  const {recent,finished,wins,due,lab,puzzles,key}=info
  q('dailyDate').textContent='连招实训 ↗'
  q('dailyAction').querySelector('.dailyCard').textContent='每日四棋 '+finished+' / 4'
  q('labHub').querySelector('small').innerHTML=lab?'今日待练 '+due+' 题<span> · 已收录 '+lab+' 题</span>':'AI 续局挑战<span> · 个人题库</span>'
  q('progressHub').querySelector('small').innerHTML=puzzles?puzzles+' 局待续<span> · 存档与成绩</span>':'存档与成绩<span> · 数独、扫雷、数字拼图</span>'
  const bar=q('recent')
  bar.hidden=!recent.length
  bar.innerHTML='<div class="resumeLabel"><b>继续上次</b><button id="seeAll">全部 '+(recent.length+info.stored)+' 局 ›</button></div><div class="resumeList">'+recent.map(r=>'<button data-resume="'+r.k+'"><span>'+picture(r.k)+'</span><span><b>'+name(r.k)+'</b><small>'+esc(r.detail)+'</small></span>'+glyph('play')+'</button>').join('')+'</div>'
  bar.querySelectorAll('[data-resume]').forEach((el,i)=>el.onclick=()=>activate(recent[i]))
  q('seeAll').onclick=()=>showVault('active')
  update()
 }
 function update(){
  for(const item of grid.children){
   const k=item.dataset.game,i=types.indexOf(k)
   item.hidden=!(filter==='all'||filter==='likes'&&likes.has(k)||filter==='classic'&&i<4||filter==='casual'&&i>=4&&i<boards.length||filter==='logic'&&i>=boards.length)
   item.firstElementChild.setAttribute('aria-pressed',k===pick)
   item.lastElementChild.setAttribute('aria-pressed',likes.has(k))
   item.lastElementChild.title=likes.has(k)?'取消收藏':'收藏后会在空闲时预加载'
  }
  const visible=grid.querySelector('section:not([hidden])')
  if(visible&&grid.querySelector('[data-game="'+pick+'"]').hidden){
   pick=visible.dataset.game
   visible.firstElementChild.setAttribute('aria-pressed',true)
  }
  root.querySelector('.dock').hidden=!visible
  for(const el of root.querySelectorAll('[data-category]')){
   el.setAttribute('aria-pressed',el.dataset.category===filter)
   if(el.dataset.category==='likes')el.textContent='收藏'+(likes.size?' '+likes.size:'')
  }
  q('noCards').hidden=filter!=='likes'||!!likes.size
  q('choiceIcon').innerHTML=picture(pick)
  q('choiceName').textContent=name(pick)
  q('choiceInfo').textContent=main===pick?'当前主玩':main?'进入后设为主玩':'选好主玩，点星标收藏'
  q('start').innerHTML=(main&&main!==pick?'<span>设为主玩并进入</span><strong>主玩'+name(pick)+'</strong>':'进入'+name(pick))+glyph('arrow')
 }
 for(const el of root.querySelectorAll('[data-category]'))el.onclick=()=>{filter=el.dataset.category;update()}
 q('allGames').onclick=()=>{filter='all';update()}
 q('vault').onclick=()=>showVault()
 const offline=q('offline'),manager=()=>import('./offline.js?rev=zc39')
 offline.onclick=()=>manager().then(m=>m.show(dialog,offline)).catch(()=>notify('无法打开离线管理，请联网刷新后重试。'))
 try{if(navigator.serviceWorker?.controller)manager().then(m=>m.status(offline)).catch(()=>{})
  else if(window.caches)caches.has('zchess:'+new URL('./',location.href).href+'partial').then(has=>{
   if(has&&!dialog.open&&offline.isConnected)offline.querySelector('span').textContent='继续下载'
  }).catch(()=>{})}catch{}
 if(q('once'))q('once').onclick=()=>depart(pick)
 q('start').onclick=()=>{
  remember({main:pick,likes:[...likes],quick:q('quick').checked})
  depart(pick)
 }
 const palettes={white:['#f8faf9','#ffffff','#192f2b','#116951'],linen:['#f7f2e7','#fffaf0','#423527','#845029'],pine:['#122824','#1c3732','#e3f1eb','#a2e1bf'],night:['#141e31','#202e44','#e8efff','#a7cbff']}
 const custom=get('roomStyle',{}).palette
 if(Array.isArray(custom)&&custom.length===4&&custom.every(c=>/^#[a-f0-9]{6}$/i.test(c)))palettes.custom=custom
 function theme(id){
  if(!Object.hasOwn(palettes,id))id='white'
  const el=q('entry'),colors=palettes[id]
  el.dataset.theme=id
  const bright=c=>c.slice(1).match(/../g).reduce((v,x,i)=>v+parseInt(x,16)*[.3,.59,.11][i],0)>148
  colors.forEach((c,i)=>el.style.setProperty('--'+['bg','panel','text','accent'][i],c))
  el.style.colorScheme=bright(colors[0])?'light':'dark'
  el.style.setProperty('--ink',bright(colors[3])?'#122723':'#fff')
 }
 theme(get('hallTheme','white'))
 q('themeMenu').onclick=()=>{
  const labels={white:'白昼',linen:'暖纸',pine:'松林',night:'深海',custom:'沿用游戏配色'}
  dialog.innerHTML='<div class="vHead"><h2>大厅外观</h2><button id="closeTheme" aria-label="关闭">✕</button></div><p>大厅单独记住你的选择，棋盘配色保持不变。</p><div class="themeList">'+Object.entries(palettes).map(([id,c])=>'<button data-theme-id="'+id+'" aria-pressed="'+(id===q('entry').dataset.theme)+'"><i style="background:'+c[0]+';border-color:'+c[3]+'"></i>'+labels[id]+'</button>').join('')+'</div>'
  dialog.showModal();q('closeTheme').onclick=()=>dialog.close()
  for(const el of dialog.querySelectorAll('[data-theme-id]'))el.onclick=()=>{const id=el.dataset.themeId;theme(id);put('hallTheme',id);dialog.close()}
 }
 dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
 let timer
 function sync(e){
  if(e.type==='pageshow'&&e.persisted)departure=false
  if(e.type==='storage'&&e.key&&!e.key.startsWith('tempo.'))return
  clearTimeout(timer)
  timer=setTimeout(refresh,120)
 }
 function teardown(){
  clearTimeout(timer)
  for(const event of ['storage','pageshow','focus'])window.removeEventListener(event,sync)
  clearInterval(clock)
 }
 for(const event of ['storage','pageshow','focus'])window.addEventListener(event,sync)
 const clock=setInterval(()=>{if(!document.hidden&&new Date().getDate()!==Number(info.key.slice(-2)))refresh()},30000)
 refresh()
}
