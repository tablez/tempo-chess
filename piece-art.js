'use strict'
// Shared by the standard board and the training piece previews.
window.chessPieceArt=(()=>{
const shape={
 k:'M24 3v11m-6-6h12M15 35 9 22Q6 10 24 16q18-6 15 6L33 35zM24 16v11',
 q:'M14 34 6 12l12 10 6-16 6 16 12-10-8 22zM6 12v-2M24 6V4M42 12v-2',
 r:'M15 34V21l-5-4V7h6v6h5V7h6v6h5V7h6v10l-5 4v13zM15 21h18',
 b:'M14 35q6-7 0-13Q9 15 24 5q15 10 10 17-6 6 0 13zM30 11l-7 8M17 26h14',
 n:'M11 35q1-6 12-13l-11 4-4-6 11-10 1-6 7 4q14 3 11 27zM17 16h1',
 p:'M15 35q8-9 5-14a8 8 0 1 1 8 0q-3 5 5 14z'
}
return function(p,kind=0){
 let id=p.color+p.type.toUpperCase()
 if(kind===0)return '<img class="piece" draggable="false" alt="" src="'+id+'.svg">'
 let light=p.color==='w', ink=light?'#222834':'#0e1522',fill=light?'#fffaf0':'#212b39',detail=light?ink:'#f4f2e6'
 if(kind===3){fill=light?'#f8d799':'#633c2d';detail=light?'#572e17':'#ffdfa1';ink='#452916'}
 let coin=kind===2
 return '<svg class="piece" viewBox="0 0 48 48" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">'+
 (coin?'<circle cx="24" cy="24" r="22" fill="'+fill+'" stroke="'+ink+'" stroke-width="2"/><circle cx="24" cy="24" r="19" fill="none" stroke="'+detail+'"/>':'')+
 '<g transform="'+(coin?'translate(8 8) scale(.66)':'')+'" stroke-width="2.4" stroke="'+ink+'" fill="'+fill+'"><path d="'+shape[p.type]+'"/><path stroke="'+detail+'" stroke-width="1.25" d="'+shape[p.type]+'"/><path d="M13 34h22l4 7H9z"/><path d="M15 37h18" stroke="'+detail+'" stroke-width="1.2"/></g></svg>'
}
})()
