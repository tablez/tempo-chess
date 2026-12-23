const fs=require('fs'),path=require('path'),{Chess}=require('../chess'),lines=require('../openings'),assert=require('assert/strict')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').split('=')[1])
const folder=process.argv[2]
const book=read('theory.js'),source=read(path.join(folder,'extensions.js')),checks=read(path.join(folder,'critical.js'))
const move=x=>({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]})
const extras={},critical={},heads=new Set()
function correct(fen,row){
 const seen=new Set()
 return row.filter(c=>{
  if(!c||!c.pv.length||!Number.isFinite(c.cp)||!Number.isInteger(c.depth))return false
  const g=new Chess(fen)
  if(seen.has(c.pv[0]))return false
  if(!c.pv.every(u=>!!g.move(move(u))))return false
  seen.add(c.pv[0]);return true
 })
}
let routes=0
for(const [,,s] of lines)for(let variant=0;variant<3;variant++){
 const g=new Chess(),additions={}
 for(let san of s.split(' '))assert(g.move(san))
 let n=0
 while(n<=16&&!g.game_over()){
  const fen=g.fen(),row=book[fen]||source[fen]
  if(!row)break
  const clean=correct(fen,row)
  if(!book[fen])additions[fen]=clean
  let next=clean[n?0:variant]
  if(!next)break
  if(n===16){n++;break}
  assert(g.move(move(next.pv[0])));n++
 }
 if(n===17||g.game_over()){routes++;Object.assign(extras,additions)}
}
for(const [fen,item] of Object.entries(checks)){
 if(!item||!extras[fen]&&!book[fen])continue
 const key=fen.split(' ').slice(0,4).join(' ')
 if(heads.has(key))continue
 const g=new Chess()
 for(let m of item.head)assert(g.move(m))
 assert.equal(g.fen(),fen)
 let r=correct(fen,item.choices)
 if(r.length!==3||r[0].depth<18||r[0].cp-r[1].cp<70||r[0].cp< -80)continue
 const prior=(book[fen]||extras[fen])[0]
 if(prior.pv[0]!==r[0].pv[0])continue
 if(r[0].pv[0].length>4&&r[0].pv[0].slice(0,4)===r[1].pv[0].slice(0,4))continue
 heads.add(key);critical[fen]=item
}
console.log({routes,positions:Object.keys(extras).length,problems:Object.keys(critical).length})
if(process.argv.includes('--publish')){
 fs.writeFileSync('extensions.js','const extensions='+JSON.stringify(extras)+'\n')
 fs.writeFileSync('critical.js','const critical='+JSON.stringify(critical)+'\n')
}
