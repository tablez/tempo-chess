const columns='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
// A captured touch can synthesize a click on the newly rendered piece.
// Keep this guard across paint() calls and release on the next gesture.
const handled=new WeakSet()
export function square(i,n,letters=columns){return i<0?'停着':letters[i%n]+(n-Math.floor(i/n))}
function board(s,g,k){
 const xq=k==='xiang',w=g.cols||s.n,h=g.rows||s.n,points=[],letters=g.columns||columns
 let svg=''
 function line(x,y,a,b){svg+='<path d="M'+x+' '+y+'L'+a+' '+b+'"/>'}
 for(let y=0;y<h;y++){
  line(1,y+1,w,y+1)
  for(let x=0;x<w;x++)points.push([x+1,y+1])
  svg+='<text x=".32" y="'+(y+1)+'">'+(h-y)+'</text>'
 }
 for(let x=1;x<=w;x++){
  if(xq&&x>1&&x<w){line(x,1,x,5);line(x,6,x,10)}else line(x,1,x,h)
  svg+='<text x="'+x+'" y="'+(h+.68)+'">'+(xq?'九八七六五四三二一'[x-1]:letters[x-1])+'</text>'
 }
 if(xq){
  for(let y of [1,8]){line(4,y,6,y+2);line(6,y,4,y+2)}
  svg+='<text class="river" x="3" y="5.54">楚　河</text><text class="river" x="7" y="5.54">汉　界</text>'
  for(let i of [19,25,27,29,31,33,35,54,56,58,60,62,64,70]){
   for(let a of [-1,1])for(let b of [-1,1]){
    let [x,y]=points[i]
    if(x+a<1||x+a>9)continue
    svg+='<path d="M'+(x+.08*a)+' '+(y+.24*b)+'v'+(-.16*b)+'h'+(.16*a)+'"/>'
   }
  }
 }else{
  const offset=w===9?3:4
  for(let a of [offset,(w+1)/2,w+1-offset])for(let b of [offset,(w+1)/2,w+1-offset]){
   if(w<19&&(a===(w+1)/2)!==(b===(w+1)/2))continue
   svg+='<circle cx="'+a+'" cy="'+b+'" r=".089"/>'
  }
 }
 return {w:w+1,h:h+1,points,svg}
}
export function paint(el,k,g,s,opt,onPick,onDrop){
 const {w,h,points,svg}=g.layout?g.layout(s):board(s,g,k)
 const {flip,selected,targets,last,tip,area}=opt
 const coords=i=>{let [x,y]=points[i];return [100*(flip?w-x:x)/w,100*(flip?h-y:y)/h]}
 const stones=g.stones,ratio=w/h*(k==='go'?23/24:1)
 let body='<svg preserveAspectRatio="none" viewBox="0 0 '+w+' '+h+'" style="transform:rotate('+(flip?180:0)+'deg)" class="lines '+(flip?'turned':'')+'">'+svg+'</svg>'
 el.style.aspectRatio=String(ratio)
 el.style.setProperty('--units',w)
 el.style.setProperty('--ratio',ratio)
 el.parentElement.style.setProperty('--boardRatio',ratio)
 el.className='surface '+k+'Board'
 const at=el.dataset.pos
 el.dataset.pos=s.b.join(',')+'/'+s.t
 const animate=last&&at!==el.dataset.pos
 points.forEach((point,i)=>{
  if(!point)return
  let p=s.b[i],[x,y]=coords(i),classes=['spot']
  if(opt.labels?.[i])classes.push('numbered')
  if(opt.dead?.includes(i))classes.push('dead')
  if(opt.chain?.cells.includes(i))classes.push('connected')
  if(opt.chain?.libs.has(i))classes.push('liberty')
  if(selected===i)classes.push('sel')
  if(targets.includes(i))classes.push('target')
  if(opt.landings?.includes(i))classes.push('landing')
  if(last?.includes(i)&&last.slice(0,2).includes(i))classes.push('recent')
  if(tip?.slice(0,2).includes(i))classes.push('tip')
  if(s.glow?.includes(i))classes.push('won')
  let label=(g.coord?.(s,i)||(k==='xiang'?'九八七六五四三二一'[i%9]+'路 第'+(10-(i/9|0))+'行':square(i,g.cols||s.n,g.columns)))+(p?' '+g.names[p>0?0:1]+(g.sym?.(p,s,i)||'').replace(/<[^>]+>/g,''):'')
  body+='<button class="'+classes.join(' ')+'" aria-label="'+label+'" title="'+label+'" style="left:'+x+'%;top:'+y+'%" data-i="'+i+'">'
  if(p)body+='<span class="man '+(stones?'stone ':'')+(p===1||p>0?'first':'second')+'">'+(opt.labels?.[i]?'<b>'+opt.labels[i]+'</b>':(g.sym?.(p,s,i)||''))+'</span>'
  else if(area?.territory[i])body+='<i class="territory '+(area.territory[i]===1?'first':'second')+'"></i>'
  body+='</button>'
 })
 el.innerHTML=body
 el.onclick=e=>{
  if(e.detail&&handled.delete(el))return
  const cell=e.target.closest('[data-i]');if(cell)onPick(+cell.dataset.i)
 }
 if(g.preview){
  const clearRoute=()=>el.querySelector('.previewRoute')?.remove()
  el.onpointerover=e=>{
   clearRoute()
   const cell=e.target.closest('.target')
   if(!cell||selected===null)return
   const path=g.preview(s.b,selected,+cell.dataset.i)
   const line=document.createElementNS('http://www.w3.org/2000/svg','polyline')
   line.setAttribute('class','previewRoute')
   line.setAttribute('points',path.map(i=>points[i].join(',')).join(' '))
   el.querySelector('.lines').appendChild(line)
  }
  el.onpointerleave=clearRoute
 }
 if(!g.stones&&!g.dice){
  let drag=null
  el.onpointerdown=e=>{
   handled.delete(el)
   const man=e.target.closest('.man')
   if(!man||e.button!==0)return
   drag={man,x:e.clientX,y:e.clientY,id:e.pointerId};el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)<5&&!drag.moved)return
   drag.moved=true;drag.man.parentElement.style.zIndex=10;drag.man.style.pointerEvents='none';drag.man.style.transform='translate('+dx+'px,'+dy+'px)'
  }
  el.onpointerup=el.onpointercancel=e=>{
   if(!drag||e.pointerId!==drag.id)return
   const {man,moved}=drag;drag=null
   let cell=man.parentElement,hit=el.getRootNode().elementFromPoint(e.clientX,e.clientY)?.closest('[data-i]')
   man.style.transform='';man.style.pointerEvents='';cell.style.zIndex=''
   if(e.type==='pointercancel')return
   if(e.pointerType==='touch'||e.pointerType==='pen')handled.add(el)
   if(!moved){onPick(+cell.dataset.i);return}
   if(hit&&el.contains(hit))onDrop(+cell.dataset.i,+hit.dataset.i)
  }
 }
 const ms=globalThis.Tempo?.motionMs
 if(animate&&ms!==0&&last[1]>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  let man=el.querySelector('[data-i="'+last[1]+'"] .man')
  if(!man&&g.dice&&s.route?.length){
   const destination=el.querySelector('[data-i="'+last[1]+'"]')
   man=document.createElement('span')
   man.className='man '+(last[1]===57?'first':'second')
   man.textContent='✈'
   destination.append(man)
   const arriving=man
   setTimeout(()=>arriving.remove(),1150)
  }
  if(!man)return
  if(s.route?.length>2&&s.route.at(-1)===last[1]){
   const [u,v]=coords(last[1]);man.parentElement.style.zIndex=4
   const frames=s.route.map(i=>{const [x,y]=coords(i);return {transform:'translate('+(x-u)*el.clientWidth/100+'px,'+(y-v)*el.clientHeight/100+'px)',easing:'ease-in-out'}})
   man.animate(frames,{duration:Math.min(1100,(ms?ms*.62:190)*(frames.length-1))});return
  }
  let from='scale(.4)'
  if(last[0]>=0&&points[last[0]]){
   let [x,y]=coords(last[0]),[u,v]=coords(last[1])
   from='translate('+(x-u)*el.clientWidth/100+'px,'+(y-v)*el.clientHeight/100+'px)'
  }
  man.parentElement.style.zIndex=4
  man.animate([{transform:from},{transform:'none'}],{duration:ms?(stones?ms*.6:ms):stones?175:290,easing:'cubic-bezier(.23,.69,.26,1)'})
 }
}
