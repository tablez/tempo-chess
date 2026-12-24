'use strict'
const $=id=>document.getElementById(id)
const icons={
 folder:'M3 19V5h7l2 3h9v11H3Z M3 10h18',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 flip:'M4 9a8 8 0 0 1 14-3l2 3m0-5v5h-5M20 15a8 8 0 0 1-14 3l-2-3m0 5v-5h5',
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
 bulb:'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4zM10 21h4',
 save:'M4 3h13l4 4v14H4z M8 3v6h8V3M8 21v-8h9v8',
 plus:'M12 4v16M4 12h16'
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[el.dataset.icon]+'"/></svg>'
const themes={
 '松林':['#101b19','#192825','#eff6ed','#d4ef90','#e5e7cf','#699789'],
 '白昼':['#ffffff','#ffffff','#26352e','#17674e','#f1e9d7','#88aa96'],
 '简约':['#f7f7f7','#ffffff','#202125','#33353a','#f2f2f2','#a4acb3'],
 '深海':['#101626','#1b263b','#edf3ff','#94cff8','#dae7f1','#6484ab'],
 '胡桃':['#231d1a','#332921','#f8eddc','#efbd83','#f0d9b5','#b58863'],
 '薰衣草':['#f3eff9','#fffcff','#342844','#6843a0','#f2e9f9','#a294c6']
}
const colourKeys=['bg','panel','text','accent','light','dark']
const names=['背景','面板','文字','强调色','浅格','深格']
const pieceKinds=['经典','几何','徽章','木刻']
function read(key,defaultValue){
 try{return JSON.parse(localStorage.getItem('tempo.'+key))??defaultValue}catch{return defaultValue}
}
function write(key,v){
 try{localStorage.setItem('tempo.'+key,JSON.stringify(v));return true}catch{return false}
}
const defaults={theme:'白昼',colors:themes['白昼'],kind:0,duration:310,coord:true,sound:false,auto:true,silent:false,marks:true}
let pref={...defaults,...read('settings',{})}
if(pref.theme==='白昼')pref.colors=themes['白昼'].slice()
const pieceNames={k:'王',q:'后',b:'象',n:'马',r:'车',p:'兵'}
const shape={
 k:'M24 3v11m-6-6h12M15 35 9 22Q6 10 24 16q18-6 15 6L33 35zM24 16v11',
 q:'M14 34 6 12l12 10 6-16 6 16 12-10-8 22zM6 12v-2M24 6V4M42 12v-2',
 r:'M15 34V21l-5-4V7h6v6h5V7h6v6h5V7h6v10l-5 4v13zM15 21h18',
 b:'M14 35q6-7 0-13Q9 15 24 5q15 10 10 17-6 6 0 13zM30 11l-7 8M17 26h14',
 n:'M11 35q1-6 12-13l-11 4-4-6 11-10 1-6 7 4q14 3 11 27zM17 16h1',
 p:'M15 35q8-9 5-14a8 8 0 1 1 8 0q-3 5 5 14z'
}
function art(p,kind=pref.kind){
 let id=p.color+p.type.toUpperCase()
 if(kind===0)return '<img class="piece" draggable="false" alt="" src="'+id+'.svg">'
 let light=p.color==='w', ink=light?'#222834':'#0e1522',fill=light?'#fffaf0':'#212b39',detail=light?ink:'#f4f2e6'
 if(kind===3){fill=light?'#f8d799':'#633c2d';detail=light?'#572e17':'#ffdfa1';ink='#452916'}
 let coin=kind===2
 return '<svg class="piece" viewBox="0 0 48 48" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">'+
 (coin?'<circle cx="24" cy="24" r="22" fill="'+fill+'" stroke="'+ink+'" stroke-width="2"/><circle cx="24" cy="24" r="19" fill="none" stroke="'+detail+'"/>':'')+
 '<g transform="'+(coin?'translate(8 8) scale(.66)':'')+'" stroke-width="2.4" stroke="'+ink+'" fill="'+fill+'"><path d="'+shape[p.type]+'"/><path stroke="'+detail+'" stroke-width="1.25" d="'+shape[p.type]+'"/><path d="M13 34h22l4 7H9z"/><path d="M15 37h18" stroke="'+detail+'" stroke-width="1.2"/></g></svg>'
}
function tone(hex){
 let [r,g,b]=hex.substring(1).match(/../g).map(x=>parseInt(x,16))
 return r*.299+g*.587+b*.114>144?'#14201b':'#ffffff'
}
function paint(){
 let root=document.documentElement
 pref.colors.forEach((v,i)=>root.style.setProperty('--'+colourKeys[i],v))
 root.style.setProperty('--ink',tone(pref.colors[3]))
 root.style.setProperty('--round',pref.theme==='简约'?'6px':'18px')
 root.style.colorScheme=tone(pref.colors[0])==='#ffffff'?'dark':'light'
 root.style.setProperty('--warn',root.style.colorScheme==='dark'?'#fa9b76':'#ae4126')
}
function appearance(){
 modal('外观与手感')
 let c=$('content')
 c.innerHTML='<b>主题</b><div class="swatches" id="themes"></div><div id="colors" class="swatches"></div><b>棋子样式</b><div id="pieces" class="swatches"></div>'+
 '<label class="split">移动动画<select id="speed">'+[0,160,310,500,750].map((n,i)=>'<option value="'+n+'">'+['关闭','快速','流畅','舒缓','慢放'][i]+'</option>').join('')+'</select></label>'+
 '<div class="split">'+[['coord','坐标'],['marks','落点'],['sound','音效']].map(([k,label])=>'<label><input id="'+k+'" type="checkbox"> '+label+'</label>').join('')+'</div><div class="split"><button id="restore">恢复默认</button><button id="apply" class="primary">完成</button></div>'
 function update(refresh=false){
  paint();write('settings',pref);draw();if(branch?.compare)compareArrows()
  if(refresh)appearance()
 }
 for(let [k,palette] of Object.entries(themes)){
  let b=button('',()=>{pref.theme=k;pref.colors=palette.slice();update(true)})
  b.innerHTML='<span class="sample">'+palette.slice(3).map(x=>'<i style="background:'+x+'"></i>').join('')+'</span>'+k
  b.classList.toggle('chosen',pref.theme===k);$('themes').append(b)
 }
 pref.colors.forEach((v,i)=>{
  let label=document.createElement('label')
  label.className='split';label.textContent=names[i]
  let el=document.createElement('input');el.type='color';el.value=v
  el.oninput=()=>{pref.theme='自定义';pref.colors=pref.colors.slice();pref.colors[i]=el.value;update();$('themes').querySelector('.chosen')?.classList.remove('chosen')}
  label.append(el);$('colors').append(label)
 })
 pieceKinds.forEach((name,k)=>{
  let b=button('',()=>{pref.kind=k;update(true)})
  b.innerHTML='<span class="sample">'+art({type:'n',color:'w'},k)+art({type:'q',color:'b'},k)+'</span>'+name
  b.classList.toggle('chosen',pref.kind===k);$('pieces').append(b)
 })
 $('speed').value=pref.duration
 $('speed').onchange=e=>{pref.duration=+e.target.value;update()}
 for(let key of ['coord','sound','marks']){
  $(key).checked=pref[key];$(key).onchange=e=>{pref[key]=e.target.checked;update();if(key==='sound')chime(false)}
 }
 $('restore').onclick=()=>{pref={...defaults,auto:pref.auto,silent:pref.silent};update(true)}
 $('apply').onclick=()=>$('modal').close()
}
let audioCtx
function chime(capture){
 if(!pref.sound||!window.AudioContext)return
 audioCtx??=new AudioContext()
 let osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),t=audioCtx.currentTime
 osc.type='triangle';osc.frequency.value=capture?430:620;osc.frequency.exponentialRampToValueAtTime(125,t+.085)
 gain.gain.value=.14;gain.gain.exponentialRampToValueAtTime(.0001,t+.11)
 osc.connect(gain).connect(audioCtx.destination);osc.start();osc.stop(t+.12)
}
const square=(i,flip=false)=>{if(flip)i=63-i;return 'abcdefgh'[i%8]+(8-(i>>3))}
function indexOfSquare(s,flip=false){
 let i=(8-Number(s[1]))*8+s.charCodeAt(0)-97
 return flip?63-i:i
}
function drawBoard(game,view,selected,last,anim,reverse=false){
 let root=$('board'),flip=view==='b',check=game.in_check()
 let taken=null
 if(anim?.captured&&!reverse){
  let cell=anim.flags.includes('e')?anim.to[0]+anim.from[1]:anim.to
  let i=indexOfSquare(cell,flip)
  const old=root.children[i]?.querySelector('.piece')
  if(old)taken={node:old.cloneNode(true),i}
 }
 let targets=selected&&pref.marks?game.moves({square:selected,verbose:true}).map(m=>m.to):[]
 let nodes=document.createDocumentFragment()
 for(let i=0;i<64;i++){
  let s=square(i,flip),p=game.get(s),dark=(i%8+(i>>3))%2,el=document.createElement('button')
  el.dataset.s=s;el.className='cell'+(dark?' dark':'')
  el.setAttribute('aria-label',s+(p?(p.color==='w'?' 白':' 黑')+pieceNames[p.type]:' 空格'))
  if(check&&p?.type==='k'&&p.color===game.turn())el.classList.add('check')
  if(last&&[last.from,last.to].includes(s))el.classList.add('last')
  if(selected===s)el.classList.add('pick')
  if(targets.includes(s))el.classList.add(p?'capture':'dot')
  el.style.color=tone(pref.colors[dark?5:4])
  el.innerHTML=(pref.coord?((i%8?'':'<i class="rank">'+s[1]+'</i>')+(i<56?'':'<i class="file">'+s[0]+'</i>')):'')+(p?art(p):'')
  nodes.append(el)
 }
 root.replaceChildren(nodes)
 if(!anim)return
 chime(anim.captured)
 let duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:pref.duration
 if(!duration)return
 if(taken){
  const ghost=taken.node
  ghost.style.zIndex=1
  root.children[taken.i].append(ghost)
  ghost.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.58)'}],
   {duration:Math.max(90,duration*.65),easing:'ease-out',fill:'forwards'}).onfinish=()=>ghost.remove()
 }
 function glide(a,b){
  if(reverse)[a,b]=[b,a]
  let from=indexOfSquare(a,flip),to=indexOfSquare(b,flip),piece=root.children[to].querySelector('.piece')
  if(!piece)return
  let step=root.clientWidth/8,dx=(from%8-to%8)*step,dy=((from>>3)-(to>>3))*step
  const dropped=dropOrigin?.to===b
  if(dropped){
   const rect=piece.getBoundingClientRect()
   dx=dropOrigin.x-rect.x-rect.width/2
   dy=dropOrigin.y-rect.y-rect.height/2
  }
  piece.style.zIndex=5
  piece.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:dropped?Math.min(duration,140):duration,easing:'cubic-bezier(.24,.72,.24,1)'}).onfinish=()=>piece.style.zIndex=''
 }
 glide(anim.from,anim.to)
 if(anim.flags.includes('k'))glide('h'+anim.from[1],'f'+anim.from[1])
 if(anim.flags.includes('q'))glide('a'+anim.from[1],'d'+anim.from[1])
}
function arrow(m,view){
 let svg=$('arrows');svg.replaceChildren()
 if(!m)return
 const xy=s=>{let i=indexOfSquare(s,view==='b');return [i%8*100+50,(i>>3)*100+50]}
 let [a,b]=xy(m.from),[c,d]=xy(m.to),angle=Math.atan2(d-b,c-a)*180/Math.PI,len=Math.hypot(c-a,d-b)
 svg.innerHTML='<g transform="translate('+a+' '+b+') rotate('+angle+')" opacity=".82" fill="#da681c" stroke="#fff3cf" stroke-width="2"><path d="M0 -8H'+(len-44)+'V-21L'+(len-7)+' 0 '+(len-44)+' 21V8H0Z"/></g>'
}
paint()
const sample=new Chess('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7')
for(let i=0;i<64;i++){
 let p=sample.get(square(i))
 $('puzzle').insertAdjacentHTML('beforeend','<div class="cell '+((i%8+(i>>3))%2?'dark':'')+'">'+(p?art(p):'')+'</div>')
}
