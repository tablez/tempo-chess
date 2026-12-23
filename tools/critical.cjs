const fs=require('fs'),{Chess}=require('../chess'),lines=require('../openings')
const parse=file=>JSON.parse(fs.readFileSync(file,'utf8').split('=')[1])
const theory=parse('theory.js'),out=process.argv[3],input=process.argv[2]
const checks=fs.existsSync(out)?parse(out):{}
const sf=require('child_process').spawn(process.execPath,['stockfish-17.1-lite-single-03e3232.js'],{stdio:['pipe','pipe','inherit']})
const send=s=>sf.stdin.write(s+'\n')
const obj=x=>({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]})
let rows=[],resolve
require('readline').createInterface({input:sf.stdout}).on('line',s=>{
 let m=s.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
 if(m){
  rows[m[1]]??=[]
  rows[m[1]][m[2]-1]={depth:+m[1],cp:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),pv:m[5].trim().split(' ').slice(0,10)}
 }
 if(s.startsWith('bestmove'))resolve(rows.filter(r=>r?.[0]&&r?.[1]&&r?.[2]).at(-1))
 if(s==='readyok')build().catch(e=>{console.error(e);send('quit');process.exitCode=1})
})
function candidates(bank){
 let list=[],seen=new Set()
 for(let route=0;route<3;route++)for(let i=0;i<lines.length;i++){
  const g=new Chess()
  for(let san of lines[i][2].split(' '))g.move(san)
  for(let ply=0;ply<=16&&!g.game_over();ply++){
   const fen=g.fen(),key=fen.split(' ').slice(0,4).join(' ')
   let r=theory[fen]||bank[fen]
   if(!r)break
   if(r.length>=3&&r[0].cp>=-80&&r[0].cp-r[1].cp>=70&&!seen.has(key)&&!Object.hasOwn(checks,fen)){
    seen.add(key)
    list.push({fen,index:i,route,ply,head:g.history(),best:r[0].pv[0],gap:r[0].cp-r[1].cp})
   }
   let step=r[ply?0:route]
   if(!step||!g.move(obj(step.pv[0])))break
  }
 }
 return list.sort((a,b)=>b.gap-a.gap)
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function build(){
 let count=Object.values(checks).filter(Boolean).length
 const deadline=Date.parse(process.argv[4])||Infinity
 while(Date.now()<deadline){
  const bank=parse(input),list=candidates(bank)
  if(!list.length){
   if(!Number.isFinite(deadline)||Object.keys(bank).length>=960||Date.now()>deadline)break
   await wait(45000);continue
  }
  const item=list[0]
  rows=[]
  const p=new Promise(r=>resolve=r)
  send('ucinewgame');send('position fen '+item.fen);send('go depth 24 movetime 52000')
  let r=await p
  if(!r)throw Error(item.fen)
  const good=r[0].pv[0]===item.best&&r[0].cp>=-80&&r[0].cp-r[1].cp>=70
  if(good)count++
  checks[item.fen]=good?{opening:item.index,head:item.head,choices:r}:false
  fs.writeFileSync(out+'.next','const critical='+JSON.stringify(checks))
  fs.renameSync(out+'.next',out)
  console.log(new Date().toISOString(),Object.keys(bank).length,Object.keys(checks).length,'accepted',count,'pending',list.length-1,'depth',r[0].depth)
  await wait(5000)
 }
 send('quit')
}
send('uci');send('setoption name MultiPV value 3');send('isready')
