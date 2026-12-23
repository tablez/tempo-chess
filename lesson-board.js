'use strict'
function makePosition(item){
 const g=new Chess(),setup=item.position
 if(setup==='start')return g
 if(!/^[KQRBNP][a-h][1-8]\b/.test(setup)){
  for(let m of setup.split(' '))if(!g.move(m))throw Error(item.title+' '+m)
  return g
 }
 const cells={}
 for(let unit of setup.split(' ')){
  let at=unit.slice(1)
  if(cells[at]||!/^[KQRBNPkqrbnp][a-h][1-8]$/.test(unit))throw Error('摆位 '+item.title+' '+unit)
  cells[at]=unit[0]
 }
 let ranks=[]
 for(let r=8;r>0;r--){
  let row=''
  for(let file of 'abcdefgh')row+=cells[file+r]||'.'
  ranks.push(row.replace(/\.+/g,m=>m.length))
 }
 if(!g.load(ranks.join('/')+' w '+(item.rights||'-')+' '+(item.ep||'-')+' 0 1'))throw Error(item.title)
 return g
}
