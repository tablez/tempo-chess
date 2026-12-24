// Training-only preferences layer. Keep both game preference stores read-only.
;(()=>{
'use strict'
const board=document.querySelector('#board'),north=document.querySelector('#north')
if(!board||!north||!window.Tempo)return
const root=document.documentElement,key='training.view.v1'
const presets={
 白昼:['#ffffff','#ffffff','#26352e','#17674e','#edcc93','#f1e9d7','#88aa96'],
 简约:['#f3f4f5','#ffffff','#202531','#374151','#decbb3','#f2f2f2','#a4acb3'],
 松林:['#10221f','#1a302b','#edf5ec','#bade8e','#ba9365','#e5e7cf','#699789'],
 深海:['#101826','#1d2839','#ddedff','#94cbff','#4a392e','#dae7f1','#6484ab'],
 胡桃:['#281e1b','#392d27','#f7eadd','#e9bb86','#d3a570','#f0d9b5','#b58863'],
 薰衣草:['#f5f3fa','#ffffff','#392f54','#695597','#ebccaa','#f2e9f9','#a294c6']
}
const valid=c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)
const colors=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(valid)
const opt=(list,val,fallback)=>list.includes(val)?val:fallback
const speeds=[0,160,310,500,750]
const choice=(v,d)=>typeof v==='boolean'?v:d
function clean(x){
 const out={}
 if(colors(x?.colors,7))out.colors=x.colors.slice()
 for(const [k,values] of Object.entries({duration:speeds,kind:[0,1,2,3],piece:[0,1,2],coord:[true,false],bold:[true,false],aim:[true,false]})){
  if(values.includes(x?.[k]))out[k]=x[k]
 }
 return out
}
const rgb=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
function light(c){
 const [r,g,b]=rgb(c).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 return .2126*r+.7152*g+.0722*b
}
const ratio=(a,b)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05)
const ink=c=>light(c)>.18?'#081411':'#ffffff'
function resolve(override){
 const game=Tempo.get('settings',{}),room=Tempo.get('roomStyle',{}),chess=board.classList.contains('chessBoard')
 const set=colors(game.colors,6)?game.colors:null
 const main=colors(room.palette,4)?room.palette:null
 const base=(chess?set||main:main||set)||presets.白昼
 const palette=[...base.slice(0,4),valid(room.wood)?room.wood:presets.白昼[4],...(set||presets.白昼).slice(-2)]
 const v={colors:palette,kind:opt([1,2,3],game.kind,0),piece:opt([1,2],room.piece,0),coord:chess?choice(game.coord,true):true,
  duration:chess?opt(speeds,game.duration,310):310,bold:false,aim:false,...override}
 v.colors=v.colors.slice()
 // Preserve the stored choices even when a particular combination needs a local fallback.
 const c=v.colors,fix=[]
 if(ratio(c[0],c[1])>2.6){c[0]=c[1];fix.push('背景')}
 for(const i of [2,3]){
  if(Math.min(ratio(c[1],c[i]),ratio(c[0],c[i]))<(i===2?4.5:3)){
   c[i]=ink(c[1]);fix.push(i===2?'文字':'强调色')
  }
 }
 if(ratio(c[5],c[6])<1.32){
  c[6]=light(c[5])>.3?'#516a60':'#d6e8df';fix.push('棋格')
 }
 return {...v,fix}
}
const artStyle=document.createElement('style')
document.head.append(artStyle)
let lastKind
function art(kind){
 if(kind===lastKind)return
 lastKind=kind
 let rules=''
 if(kind&&window.chessPieceArt)for(const color of 'wb')for(const type of 'kqrbnp'){
  const svg=window.chessPieceArt({color,type},kind).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')
  const src=color+type.toUpperCase()+'.svg'
  rules+=':is(.chessBoard,#brushes) img[src="'+src+'"]{content:url("data:image/svg+xml,'+encodeURIComponent(svg)+'")}'
 }
 artStyle.textContent=rules
}
const read=()=>clean(Tempo.get(key,{}))
let saved=read(),preview=null,wasChess
function apply(data){
 const v=resolve(data),[bg,panel,text,accent,wood,pale,deep]=v.colors
 const dark=light(panel)<.24
 const stroke=light(wood)>.29?'#513619':'#fff0ca'
 const vars={bg,panel,text,accent,wood,stroke,ink:ink(accent),warn:dark?'#ffbc91':'#a63b19',
  pale,deepSquare:deep,paleInk:ink(pale),deepInk:ink(deep)}
 for(const [k,c] of Object.entries(vars))root.style.setProperty('--'+k,c)
 root.style.colorScheme=dark?'dark':'light'
 root.dataset.study=dark?'night':'day'
 root.dataset.coords=v.coord?'on':'off'
 root.dataset.guides=v.bold?'strong':'normal'
 root.dataset.motion=v.duration?'on':'off'
 root.dataset.aim=v.aim?'on':'off'
 document.body.dataset.piece=v.piece
 Tempo.motionMs=v.duration
 wasChess=board.classList.contains('chessBoard')
 art(v.kind)
 return v
}
// Rated decision drills use a shadow root to keep the surrounding report intact.
Tempo.decoratePractice=shadow=>{
 const area=shadow.getElementById('area')
 const sheet=document.querySelector('link[href^="training-view.css"]')
 if(!area||!sheet)return
 shadow.append(sheet.cloneNode(),artStyle.cloneNode(true))
 for(const name of ['study','coords','guides','motion'])area.dataset[name]=root.dataset[name]
 area.dataset.piece=document.body.dataset.piece
 for(const property of ['--stroke','--wood'])area.style.setProperty(property,root.style.getPropertyValue(property))
}
apply(saved)
attachAim(board)
const control=document.createElement('button')
control.id='viewStyle';control.type='button';control.title='训练外观';control.setAttribute('aria-label','训练外观')
control.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 11a9 9 0 1 0-9 10h1a2 2 0 0 0 1.4-3.5A2.7 2.7 0 0 1 16 13h3a2 2 0 0 0 2-2Z"/><circle cx="7" cy="11" r=".8"/><circle cx="11" cy="7" r=".8"/><circle cx="16" cy="8" r=".8"/></svg><span>外观</span>'
const mount=()=>{if(control.parentNode!==north)north.append(control)}
mount()
new MutationObserver(mount).observe(north,{childList:true})
new MutationObserver(()=>{
 if(wasChess!==board.classList.contains('chessBoard'))apply(preview||saved)
}).observe(board,{attributes:true,attributeFilter:['class']})
function reload(){saved=read();if(!preview)apply(saved)}
window.addEventListener('storage',e=>{
 if(!e.key||['tempo.'+key,'tempo.roomStyle','tempo.settings'].includes(e.key))reload()
})
window.addEventListener('pageshow',e=>{if(e.persisted)reload()})
control.onclick=async()=>{
 if(preview||control.disabled)return
 control.disabled=true
 try{
  const ui=await import('./view-panel.js?rev=zc32')
  control.disabled=false
  control.title='训练外观';control.querySelector('span').textContent='外观'
  reload()
  const original=Tempo.raw(key)
  ui.open({presets,speeds,initial:saved,apply:next=>apply(preview=clean(next)),
   cancel(){preview=null;reload()},
   save(){
    if(original!==Tempo.raw(key))return '另一页已更改外观。请取消后重新打开。'
    if(!Tempo.put(key,preview))return '无法保存，请检查浏览器的本地存储空间。'
    saved=preview;preview=null;return ''
   }})
 }catch(e){
  document.querySelector('#viewPanel')?.remove()
  preview=null;apply(saved);console.error(e)
  control.title='外观载入失败，点击重试'
  control.querySelector('span').textContent='重试'
 }finally{control.disabled=false}
}
// Optional precision input uses the visible intersections, including flipped boards.
// Route a single release through the game's own click handler and never edit its state.
function attachAim(board){
 let drag,swallow=false
 const close=()=>{
  if(!drag)return
  drag.hud.remove()
  drag.focus?.classList.remove('aimFocus')
  drag=null
 }
 const update=e=>{
  const d=drag
  if(!d||d.pointer!==e.pointerId)return
  const {r,units,flip,copy,hud,hint}=d
  const x=Math.round((e.clientX-r.left)*units/r.width)
  const y=Math.round((e.clientY-r.top)*units/r.height)
  const n=units-1
  const i=flip?(n-y)*n+n-x:(y-1)*n+x-1
  const cell=x>0&&x<=n&&y>0&&y<=n?d.cells[i]:null
  if(cell!==d.focus){
   d.focus?.classList.remove('aimFocus')
   cell?.classList.add('aimFocus')
   d.focus=cell
  }
  hud.hidden=!cell
  if(!cell)return
  hint.textContent=cell.title
  const cx=r.left+r.width*x/units,cy=r.top+r.height*y/units
  const w=d.size,h=w+28
  const above=cy>h+43,below=innerHeight-cy>h+51
  const left=above||below?cx-w/2:cx>innerWidth/2?10:innerWidth-w-10
  hud.style.left=Math.round(Math.max(6,Math.min(innerWidth-w-6,left)))+'px'
  hud.style.top=Math.round(above?cy-h-38:below?cy+45:Math.min(innerHeight-h-6,Math.max(6,cy-h/2)))+'px'
  copy.style.transform='translate('+(-100*x/units)+'%,'+(-100*y/units)+'%)'
 }
 board.addEventListener('pointerdown',e=>{
  if(drag){close();return}
  swallow=false
  if(e.button!==0||!e.isPrimary||document.documentElement.dataset.aim!=='on'||!board.matches('.goBoard:not(.locked),.fiveBoard:not(.locked)'))return
  const cells=board.querySelectorAll('.spot[data-i]'),units=Math.sqrt(cells.length)+1
  if(!Number.isInteger(units)||units<2)return
  const r=board.getBoundingClientRect(),hud=document.createElement('div'),copy=board.cloneNode(true)
  const size=Math.min(186,Math.floor(innerHeight*.39),Math.floor(innerWidth*.49))
  const step=Math.max(size/4.6,Math.min(68,r.width/units*1.35))
  hud.id='aimGlass';hud.setAttribute('aria-hidden','true');hud.inert=true
  hud.innerHTML='<div class="aimCrop"></div><b></b>'
  hud.style.width=size+'px'
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'))
  copy.style.width=step*units+'px'
  copy.style.height=step*units*r.height/r.width+'px'
  hud.firstChild.append(copy)
  document.body.append(hud)
  drag={pointer:e.pointerId,cells,flip:!!board.querySelector('.lines.turned'),units,copy,hud,hint:hud.lastChild,r,size}
  swallow=true
  board.setPointerCapture(e.pointerId)
  update(e)
 },true)
 board.addEventListener('pointermove',update)
 board.addEventListener('pointerup',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  update(e)
  const target=drag.focus
  close()
  if(target&&board.contains(target)&&!document.hidden)target.click()
 })
 // Captured pointer releases generate a native click in addition to the precise one.
 board.addEventListener('click',e=>{
  if(swallow&&e.detail){e.preventDefault();e.stopImmediatePropagation();swallow=false}
 },true)
 for(const event of ['lostpointercapture','pointercancel'])board.addEventListener(event,close)
 for(const event of ['blur','resize','scroll','pagehide'])window.addEventListener(event,close,{passive:true})
 window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
 document.addEventListener('pointerdown',e=>{if(drag&&e.pointerId!==drag.pointer)close()},true)
 new MutationObserver(()=>{if(drag&&!board.contains(drag.cells[0]))close()}).observe(board,{childList:true})
}

})()
