const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const {Chess}=require('../chess')
const ctx={pref:{},Chess,assert,console,read:(_,v)=>v,write:()=>true,$:()=>({}),window:{dispatchEvent(){}},document:{addEventListener(){}}}
vm.createContext(ctx)
let parts=['openings','theory','extensions','replies','critical','engine','app','coach','lessons','course-data','checkpoints','lesson-board','library','drills','review']
const src=parts.map(name=>fs.readFileSync(name+'.js','utf8')).join('\n')
ctx.pieceNames={k:'王',q:'后',b:'象',n:'马',r:'车',p:'兵'}
vm.runInContext(src+String.raw`

let checks=0
function roundTrip(sans,config){
 const data=validate({...config,moves:sans,notes:{1:'复盘',2:'e4 <b>test</b>'}})
 assert.equal(data.moves.join(' '),sans.join(' '))
 assert.equal(data.notes[1],'复盘')
 const c=new Chess()
 assert(c.load_pgn(pgn(data)))
 assert.equal(c.history().join(' '),sans.join(' '))
 assert.equal(result(c),data.result)
 if(config.mode==='study')assert.equal(data.mode,'study')
 checks++
}
for(let [i,opening] of openings.entries()){
 let ends=new Set()
 for(let route=-1;route<=2;route++){
  const line=getLesson(i,route)
  assert.equal(line.length,opening[2].split(' ').length+(route===-1?0:16))
  const c=new Chess()
  for(let [k,s] of line.entries()){
   if(k===line.length-16&&route>=0)ends.add(s)
   assert.equal(c.move(s)?.san,s)
  }
  assert(Engine.lookup(c.fen()))
  for(let color of ['w','b'])roundTrip(line,{mode:'study',opening:i,route,color})
 }
 assert.equal(ends.size,3)
}
for(let item of drills){
 let c=makePosition(item)
 assert.equal(c.fen(),item.fen)
 assert.equal(c.turn(),item.view)
 assert(item.choices[0].depth>=18)
 assert.equal(item.solution[0],item.choices[0].pv[0])
 assert(item.choices[0].cp-item.choices[1].cp>=70)
 assert.equal(new Set(item.choices.map(x=>x.pv[0])).size,3)
 assert(!item.why.includes('undefined'))
 for(let choice of item.choices){
  let seq=variation(item.fen,choice.pv)
  assert.equal(seq.length,choice.pv.length)
  assert(idea(item.fen,seq[0],seq,item.head.length))
  let path=item.head.concat(seq.map(m=>m.san))
  roundTrip(path,{mode:'free',color:item.view})
 }
}
assert.throws(()=>validate({moves:['e4','e4']}))
assert.throws(()=>validate({moves:['f3','e5','g4','Qh4#','e4']}))
for(const [fen,rows] of Object.entries({...theory,...extensions,...replies})){
 for(let choice of rows){
  let seq=variation(fen,choice.pv)
  assert.equal(seq.length,choice.pv.length)
  const note=idea(fen,seq[0],seq,10)
  assert(note&&!note.includes('undefined'))
 }
}
console.log({routes:60,puzzles:drills.length,records:checks,lessons:lessons.length,exams:tests.length})
`,ctx)
