const assert=require('node:assert/strict')
let denied=''
class Store{
 setItem(k,v){
  if(denied===k)throw Error('quota')
  this[k]=v
 }
 getItem(k){return this[k]??null}
 removeItem(k){delete this[k]}
}
async function run(){
 const {checkpoint,remember,rewind,swap,entries,resume,rename}=await import('../progress-store.js')
 const {unpack,merge,bundle}=await import('../progress-transfer.js')
 Object.defineProperty(globalThis,'localStorage',{value:new Store()})
 const slide={level:0,n:3,moves:0,elapsed:0,hints:0,started:true,pushes:0,b:[1,2,3,4,5,6,0,7,8]}
 for(let i=0;i<100;i++){
  const prev=checkpoint(slide)
  ;[slide.b[6],slide.b[7]]=[slide.b[7],slide.b[6]]
  slide.moves++;slide.pushes++;remember(slide,prev)
 }
 const decode=(game,state)=>unpack({format:'ZChess.Puzzle.1',game,state}).s
 const restored=decode('slide',structuredClone(slide))
 assert.equal(restored.past.length,80)
 for(let i=0;i<80;i++)assert(rewind(restored))
 assert(!rewind(restored));assert.equal(restored.moves,20)
 decode('slide',structuredClone(restored))
 for(let i=0;i<80;i++)assert(rewind(restored,true))
 assert.deepEqual(restored.b,slide.b)
 assert.throws(()=>decode('slide',{...slide,b:[1,2,3,4,5,6,0,8,7]}))
 const mines={n:9,level:0,started:true,count:10,b:null,flag:Array(81).fill(false),open:Array(81).fill(false),elapsed:10,moves:1,hints:0}
 mines.flag[0]=true
 decode('mines',mines)
 assert.throws(()=>decode('mines',{...mines,open:mines.flag}))
 const sudoku={level:0,n:9,started:true,moves:0,elapsed:11,hints:0,notes:Array.from({length:81},()=>[]),fixed:Array(81).fill(false),b:Array(81).fill(0),
 answer:Array.from({length:81},(_,i)=>(i%9+3*Math.floor(i/9)+Math.floor(i/27))%9+1)}
 const prev=checkpoint(sudoku)
 sudoku.notes[1].push(4);sudoku.moves++;remember(sudoku,prev)
 assert(rewind(decode('sudoku',sudoku)))
 assert.deepEqual(sudoku.notes[1],[])
 assert.throws(()=>decode('sudoku',{...sudoku,answer:Array(81).fill(1)}))
 const key='tempo.slide.active',raw=JSON.stringify(slide)
 localStorage.setItem(key,raw)
 denied=key
 assert.throws(()=>swap('slide',restored,slide,raw))
 assert.equal(entries().length,1)
 assert.equal(localStorage.getItem(key),raw)
 denied=''
 swap('slide',{...restored,title:'new'},slide,raw)
 const slot=entries().find(x=>!x.active)
 rename(slot,'original');assert.throws(()=>resume(slot))
 resume(entries().find(x=>!x.active))
 assert.equal(JSON.parse(localStorage.getItem(key)).title,'original')
 const pack=bundle()
 pack.slots.push({game:'mines',state:mines},{game:'sudoku',state:sudoku})
 pack.scores=['slide','mines','sudoku'].map(k=>({k,level:0,date:1000,result:1,hints:0,elapsed:80,moves:3}))
 denied='tempo.slide.scores'
 assert.throws(()=>merge(pack))
 assert.equal(entries().length,2)
 assert.equal(bundle().scores.length,0)
 denied=''
 assert.deepEqual(merge(pack),{slots:2,scores:3,skipped:2})
 assert.deepEqual(merge(bundle()),{slots:0,scores:0,skipped:7})
 assert.equal(JSON.parse(localStorage.getItem(key)).title,'original')
 console.log('PASS 80-step undo/redo, three formats, parity, quota rollback, stale writes, merge and dedup')
}
run().catch(e=>{console.error(e);process.exitCode=1})
