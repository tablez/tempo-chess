'use strict'
// The drag proxy stays outside the board so that rebuilt squares never steal the pointer.
let drag,dropOrigin
function clearDrag(){
 if(!drag)return
 drag.clone?.remove()
 drag.source.style.visibility=''
 drag=null
}
const boardRoot=$('board')
boardRoot.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||$('modal').open)return
 if(course?(course.busy||course.done||course.item.solution[0].length===2):(rev&&!branch||branch?.locked||!branch&&(!ownTurn()||complete()||isOff())))return
 const el=e.target.closest('.cell'),s=el?.dataset.s,g=shown()
 if(!el||!s||g.get(s)?.color!==g.turn()||g.game_over())return
 const source=el.querySelector('.piece')
 if(!source)return
 drag={source,s,x:e.clientX,y:e.clientY,id:e.pointerId,g}
})
boardRoot.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.clone&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
 if(!drag.clone){
  const rect=drag.source.getBoundingClientRect()
  boardRoot.setPointerCapture(e.pointerId)
  selected=drag.s;draw()
  drag.source=boardRoot.querySelector('[data-s="'+drag.s+'"] .piece')
  drag.source.style.visibility='hidden'
  let clone=drag.clone=drag.source.cloneNode(true)
  Object.assign(clone.style,{position:'fixed',left:'0px',top:'0px',width:rect.width+'px',height:rect.height+'px',visibility:'visible',zIndex:100,pointerEvents:'none',filter:'drop-shadow(0 5px 5px #0004)'})
  document.body.append(clone)
 }
 drag.clone.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-50%)'
})
window.addEventListener('pointerup',e=>{
 if(!drag||drag.id!==e.pointerId)return
 const active=drag.clone&&shown()===drag.g,from=drag.s
 clearDrag()
 if(!active)return
 const s=document.elementFromPoint(e.clientX,e.clientY)?.closest('.cell')?.dataset.s
 if(!s||s===from||!shown().moves({square:from,verbose:true}).some(m=>m.to===s)){
  selected=null;draw();return
 }
 dropOrigin={x:e.clientX,y:e.clientY,to:s}
 enterMove(s)
 dropOrigin=null
})
window.addEventListener('pointercancel',clearDrag)
window.addEventListener('blur',clearDrag)
