const fs=require('fs'),{Chess}=require('../chess'),lines=require('../openings'),assert=require('assert/strict')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').split('=')[1])
const db=Object.assign({},read('theory.js'),read(process.argv[2]||'extensions.js'))
const move=x=>({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]})
let nodes=0,bestDepth=0,minDepth=Infinity,duplicates=0
for(let [fen,list] of Object.entries(db)){
 assert(list.length&&list.length<=3)
 let choices=new Set()
 for(let c of list){
  assert(c&&Number.isInteger(c.cp)&&c.pv.length>0)
  bestDepth=Math.max(c.depth,bestDepth);minDepth=Math.min(c.depth,minDepth)
  const g=new Chess(fen)
  if(choices.has(c.pv[0]))duplicates++
  choices.add(c.pv[0])
  for(let u of c.pv){
   assert(g.move(move(u)),fen+' illegal '+u);nodes++
  }
 }
}
const stats=[]
for(let [name,,sequence] of lines){
 let count=[]
 for(let j=0;j<3;j++){
  const g=new Chess()
  for(let s of sequence.split(' ')){
   assert(db[g.fen()]);assert.equal(g.move(s)?.san,s)
  }
  let ply=0
  while(ply<16&&!g.game_over()){
   const first=db[g.fen()]?.[ply?0:j]
   if(!first)break
   assert(g.move(move(first.pv[0])))
   if(!db[g.fen()]&&!g.game_over())break
   ply++
  }
  count.push(ply)
 }
 stats.push(count)
}
console.log(JSON.stringify({positions:Object.keys(db).length,nodes,minDepth,bestDepth,duplicates,finished:stats.flat().filter(i=>i===16).length,partial:stats.flat().filter(i=>i>0&&i<16).length}))
