const {spawn}=require('child_process'),fs=require('fs'),{Chess}=require('../chess'),lines=require('../openings')
const positions=new Set()
for(let [,,s] of lines){
 let g=new Chess();positions.add(g.fen())
 for(let san of s.split(' ')){if(g.move(san)?.san!==san)throw Error(san);positions.add(g.fen())}
}
const engine=spawn(process.execPath,['stockfish-17.1-lite-single-03e3232.js'],{stdio:['pipe','pipe','inherit']})
let file=process.argv[2]||'theory.js',book=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').split('=')[1]):{}
let jobs=[...positions].filter(f=>!book[f]),fen,choices
const send=s=>engine.stdin.write(s+'\n')
function next(){
 if(!jobs.length){send('quit');return}
 fen=jobs.shift();choices=[]
 send('position fen '+fen);send('go depth 19 movetime 20000')
}
require('readline').createInterface({input:engine.stdout}).on('line',s=>{
 if(s==='readyok')next()
 let m=s.match(/depth (\d+).*multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
 if(m)choices[m[2]-1]={depth:+m[1],cp:m[3]==='cp'?+m[4]:Math.sign(+m[4])*(100000-Math.abs(+m[4])),pv:m[5].trim().split(' ').slice(0,12)}
 if(s.startsWith('bestmove')){
 if(!choices.length)throw Error(fen)
 book[fen]=choices
 fs.writeFileSync(file,'const theory='+JSON.stringify(book))
 console.log(new Date().toISOString(),jobs.length,choices[0].depth,choices[0].pv[0])
 next()
 }
})
send('uci');send('setoption name MultiPV value 3');send('isready')
