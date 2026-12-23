const fs=require('fs'),vm=require('vm'),{Chess}=require('../chess')
const ctx={Chess}
vm.createContext(ctx)
vm.runInContext(['lessons','course-data','checkpoints','lesson-board'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')+'\nthis.items=lessons.concat(tests);',ctx)
let errors=0
for(const [i,item] of ctx.items.entries()){
 try{
  const g=ctx.makePosition(item)
  let foe=new Chess(g.fen().replace(' w ',' b ').replace(' d6 ',' - '))
  if(g.turn()==='w'&&foe.in_check())throw Error('对手开局已被将军')
  if(g.game_over())throw Error('开局已结束')
  let line=[]
  for(const u of item.solution){
   if(u.length===2)continue
   let m=g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
   if(!m)throw Error('非法 '+u+' '+g.fen())
   line.push(m.san)
  }
  if(item.end==='mate'&&!g.in_checkmate())throw Error('未将死')
  if(item.end==='stale'&&!g.in_stalemate())throw Error('未逼和')
  console.log(i+1,item.title,line.join(' '),g.game_over()?'终局':'')
 }catch(e){errors++;console.error('ERROR',i+1,item.title,e.message)}
}
if(errors)process.exitCode=1
