const fs=require('fs'),{Chess}=require('../chess')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').split('=')[1])
const curated=read('critical.js'),base={...read('theory.js'),...read('extensions.js')}
const out=process.argv[2],bank=fs.existsSync(out)?read(out):{}
const jobs=new Set()
const until=Date.parse(process.argv[3])||Infinity
const sf=require('child_process').spawn(process.execPath,['stockfish-17.1-lite-single-03e3232.js'],{stdio:['pipe','pipe','inherit']})
const send=s=>sf.stdin.write(s+'\n')
for(const n of [1,2,3,4,5,6]){
 for(const [fen,r] of Object.entries(curated)){
  for(const row of r.choices){
   if(row.pv.length<n)continue
   const g=new Chess(fen)
   for(const u of row.pv.slice(0,n))if(!g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}))throw Error(fen)
   const key=g.fen()
   if(!g.game_over()&&!base[key]&&!bank[key])jobs.add(key)
  }
 }
}
let pending=[],resolve
require('readline').createInterface({input:sf.stdout}).on('line',s=>{
 let m=s.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
 if(m){
  pending[m[1]]??=[]
  pending[m[1]][m[2]-1]={depth:+m[1],cp:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),pv:m[5].trim().split(' ').slice(0,8)}
 }
 if(s.startsWith('bestmove')){
  const rows=pending.filter(row=>row?.[0])
  const widest=Math.max(...rows.map(row=>row.filter(Boolean).length))
  resolve(rows.filter(row=>row.filter(Boolean).length===widest).at(-1))
 }
 if(s==='readyok')run().catch(e=>{console.error(e);send('quit');process.exitCode=1})
})
async function run(){
 let done=0
 for(const fen of jobs){
  if(Date.now()>until)break
  const result=new Promise(r=>resolve=r)
  pending=[]
  send('position fen '+fen);send('go depth 19 movetime 5900')
  const row=await result
  if(!row?.[0])throw Error(fen)
  if(row[0].depth>=12||Math.abs(row[0].cp)>99000)bank[fen]=row
  if(++done%5===0){
   fs.writeFileSync(out+'.part','const replies='+JSON.stringify(bank))
   fs.renameSync(out+'.part',out)
   console.log(new Date().toISOString(),done,jobs.size,'verified',Object.keys(bank).length)
  }
  await new Promise(r=>setTimeout(r,650))
 }
 fs.writeFileSync(out,'const replies='+JSON.stringify(bank)+'\n')
 send('quit')
}
send('uci');send('setoption name MultiPV value 3');send('isready')
