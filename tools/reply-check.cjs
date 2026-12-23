const fs=require('fs'),{Chess}=require('../chess'),assert=require('assert/strict')
const parse=name=>JSON.parse(fs.readFileSync(name,'utf8').split('=')[1])
const extra=parse(process.argv[2]||'replies.js')
const all={...extra,...parse('extensions.js'),...parse('theory.js')}
const tasks=parse('critical.js')
const move=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
let counts=[0,0,0,0,0,0],total=0
for(const [fen,choices] of Object.entries(extra)){
 const first=new Set()
 for(const c of choices){
  const g=new Chess(fen)
  assert(g.fen()===fen)
  assert(c.depth>=12||Math.abs(c.cp)>99000)
  assert(Number.isFinite(c.cp)&&c.pv.length)
  assert(!first.has(c.pv[0]))
  first.add(c.pv[0])
  for(let u of c.pv){assert(g.move(move(u)));total++}
 }
}
for(const [fen,t] of Object.entries(tasks)){
 for(const c of t.choices){
  const g=new Chess(fen)
  for(let i=0;i<6;i++){
   if(!c.pv[i])break
   assert(g.move(move(c.pv[i])))
   if(all[g.fen()]||g.game_over())counts[i]++
  }
 }
}
console.log({positions:Object.keys(extra).length,continuations:total,coveragePerPly:counts})
