const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {Chess}=require('../chess.js')
async function run(){
 const {createBank,subjects}=await import('../daily-tasks.js')
 const data=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../critical.js'),'utf8').split('=')[1])
 const bank=createBank(data,Chess,Array(80).fill(['测试']))
 for(const k of subjects){
  const ids=new Set()
  for(let i=0;i<bank.size(k);i++){
   const day=new Date(Date.UTC(2026,11,24+i)).toISOString().slice(0,10),item=bank.exercise(k,day)
   assert.equal(item.id,bank.exercise(k,day).id)
   ids.add(item.id)
   assert(item.moves.some(m=>String(m)===String(item.answer)),k+' '+i)
   assert(item.correct(item.answer))
   assert(item.explain(item.answer).length>10)
   assert(!item.explain(item.answer).includes('undefined'))
   assert.equal(item.tips.length,2)
   const wrong=item.moves.find(m=>!item.correct(m))
   if(wrong)assert(item.feedback(wrong).length>4)
   if(k==='chess'){
    assert.equal(item.lines.length,3)
    for(let j=0;j<3;j++){
     const line=item.lines[j]
     assert(line.length>=2)
     assert.equal(item.correct(line[1].move),j===0)
     assert(!item.compare(j).includes('undefined'))
     assert(line.every(f=>f.state.b.length===64))
    }
   }else{
    const result=item.solution(item.answer)[1].state
    if(k==='xiang')assert.equal(result.end,'将死')
    if(k==='go')assert(result.taken[0]>item.state.taken[0])
    if(k==='five'&&item.id<8)assert.equal(result.win,1)
    if(k==='five'&&item.id>=8)assert(!item.g.legal(result).some(m=>item.g.play(result,m).win===-1))
   }
  }
  assert.equal(ids.size,bank.size(k));console.log(k,ids.size,'daily positions verified')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
