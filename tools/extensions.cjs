const fs=require('fs'),{Chess}=require('../chess'),lines=require('../openings')
const parse=file=>JSON.parse(fs.readFileSync(file,'utf8').split('=')[1])
const theory=parse('theory.js'),out=process.argv[2]
const bank=fs.existsSync(out)?parse(out):{}
const engine=require('child_process').spawn(process.execPath,['stockfish-17.1-lite-single-03e3232.js'],{stdio:['pipe','pipe','inherit']})
const send=s=>engine.stdin.write(s+'\n')
const obj=x=>({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]})
let pending=[],resolve
require('readline').createInterface({input:engine.stdout}).on('line',s=>{
 let m=s.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
 if(m)pending[m[2]-1]={depth:+m[1],cp:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),pv:m[5].trim().split(' ').slice(0,9)}
 if(s.startsWith('bestmove'))resolve(pending)
 if(s==='readyok')build().catch(e=>{console.error(e);send('quit');process.exitCode=1})
})
async function build(){
 for(let route=0;route<3;route++)for(let i=0;i<lines.length;i++){
 let g=new Chess()
 for(let san of lines[i][2].split(' '))g.move(san)
 for(let ply=0;ply<=16&&!g.game_over();ply++){
  let fen=g.fen()
  if(!bank[fen]&&!theory[fen]){
   if(Date.now()>(Date.parse(process.argv[3])||Infinity))return send('quit')
   pending=[]
   const result=new Promise(r=>resolve=r)
   send('position startpos moves '+g.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')).join(' '))
   send('go depth 21 movetime 7400')
   const choices=await result
   if(!choices[0])throw Error(fen)
   bank[fen]=choices
   fs.writeFileSync(out+'.tmp','const extensions='+JSON.stringify(bank))
   fs.renameSync(out+'.tmp',out)
   console.log(new Date().toISOString(),route,i,ply,Object.keys(bank).length,choices[0].depth)
   await new Promise(r=>setTimeout(r,1600))
  }
  let choices=theory[fen]||bank[fen]
  if(!g.move(obj((choices[ply?0:route]||choices[0]).pv[0])))throw Error(fen)
 }
 }
 send('quit')
}
send('uci');send('setoption name MultiPV value 3');send('isready')
