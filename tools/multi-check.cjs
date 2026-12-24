const assert=require('node:assert/strict')
async function run(){
 const {challenges}=await import('../challenges.js')
 const games={}
 let labs=0
 for(let k of ['xiang','five','go','star','jungle','flight','sudoku','mines','slide']){
  const g=games[k]=(await import('../'+k+'.js')).default
  for(let c of g.courses?[...g.courses,...challenges(k)]:[]){
   let s=g.make(c.n)
   for(let m of c.moves){
    assert(s.win===undefined&&g.legal(s).some(x=>String(x)===String(m)),c.title)
    if(c.task&&m===c.moves.at(-1)&&k==='five'&&c.text.startsWith('白方'))assert.equal(g.play({...s,t:-1},m).win,-1)
    s=g.play(s,m)
   }
   if(c.task&&k==='xiang')assert.equal(s.end,'将死')
   if(c.task&&k==='five'&&c.text.startsWith('轮到'))assert.equal(s.win,1)
   if(c.task&&k==='go')assert.equal(s.taken[0],parseInt(c.text.match(/\d+/)[0]))
   labs++
  }
  if(g.puzzle)continue
  let s=g.make(),actions=0
  for(let i=0;i<120&&s.win===undefined;i++){
   const roll=1+Math.floor(Math.random()*6)
   let moves=g.legal(s,g.dice?roll:undefined)
   assert(moves.length,k)
   let m=moves[Math.floor(Math.random()*moves.length)]
   if(i%20===0){
    if(g.dice)s.roll=roll
    let data=g.analyze(s,1,m)
    assert(data.length&&data.some(r=>String(m)===String(r.m)),k)
    for(let row of data.slice(0,3)){
     assert(Number.isFinite(row.v))
     let t=s
     for(let a of row.pv){
      if(t.win!==undefined)break
      assert(g.legal(t,g.dice?roll:undefined).some(x=>String(x)===String(a)),k+' '+a)
      t=g.play(t,a)
     }
    }
   }
   s=g.play(s,m);actions++
  }
  console.log(k,actions)
 }
 let {xiang:x,go,five,star,jungle,flight,sudoku,mines,slide}=games
 let s=x.make()
 assert.equal(x.legal(s).length,44)
 assert.equal(x.legal(s).reduce((n,m)=>n+x.legal(x.play(s,m)).length,0),1920)
 assert.equal(x.legal(s).flatMap(m=>{let child=x.play(s,m);return x.legal(child).map(n=>[child,n])}).reduce((count,[a,m])=>count+x.legal(x.play(a,m)).length,0),79666)
 assert.match(x.explain(s,54,55),/过河/)
 assert.match(x.explain(s,81,27),/挡路|攻击/)
 let duplicate=[[88,69],[1,20],[69,88],[20,1]]
 assert.equal(duplicate.concat(duplicate).reduce(x.play,x.make()).win,0)
 s.b=Array(90).fill(0);s.b[4]=-1;s.b[85]=1;s.b[40]=5
 assert(!x.legal(s).some(m=>String(m)==='40,41'))
 s.b[40]=0;assert(x.check(s.b,1))
 assert.equal(go.make().b.length,361)
 let corner=[0,80,1,79].reduce((state,i)=>go.play(state,[-1,i]),go.make(9))
 assert.equal(go.chain(corner,0).libs.size,3)
 const end=go.play(go.play(corner,[-1,-1]),[-1,-1])
 assert.equal(end.win,-1);assert.equal(go.adjudicate(end,[80,79]).win,1)
 assert.throws(()=>go.adjudicate(end,[80]))
 assert.throws(()=>go.adjudicate(end,[15]))
 assert.throws(()=>go.adjudicate(corner,[]))
 assert.equal(end.b[79],-1)
 const suicide=[1,60,9,61].reduce((state,i)=>go.play(state,[-1,i]),go.make(9))
 assert(go.valid(suicide,[-1,0]))
 suicide.t=-1;assert(!go.valid(suicide,[-1,0]))
 let c=go.courses.find(c=>c.title.includes('打劫'))
 s=c.moves.slice(0,7).reduce(go.play,go.make(9))
 assert(!go.legal(s).some(m=>m[1]===72))
 s=go.play(go.play(go.make(),[-1,-1]),[-1,-1]);assert.equal(s.win,-1)
 for(let side of [1,-1]){
  s=five.make();for(let i=0;i<4;i++)s.b[105+i]=side
  let first=five.analyze(s,1)[0]
  assert.equal(first.m[1],109)
  if(side===1)assert.equal(five.play(s,first.m).win,1)
 }
 s=five.make();s.b[110]=s.b[111]=s.b[112]=1;s.steps=3
 let forced=five.analyze(s,1)[0]
 assert(forced.forced);assert.equal(forced.pv.reduce(five.play,s).win,1)
 for(const c of challenges('five')){let pos=c.moves.slice(0,-1).reduce(five.play,five.make());assert.deepEqual(five.analyze(pos,0)[0].m,c.moves.at(-1))}
 assert.equal(star.make().b.length,121)
 s=jungle.make();s.b.fill(0);s.b[21]=6
 assert(jungle.legal(s).some(m=>m[1]===24));s.b[22]=-1;assert(!jungle.legal(s).some(m=>m[1]===24))
 for(let quick of [false,true]){
  const initial=flight.make(16,quick)
  for(let roll=1;roll<=6;roll++){
   const moves=flight.legal(initial,roll)
   assert.equal(moves.length,(quick?roll%2===0:roll===6)?4:1)
   assert.equal(flight.play(initial,moves[0]).t,roll===6?1:-1)
  }
  const near={...initial,p:[56,57,57,57,-1,-1,-1,-1]}
  const bounce=flight.play(near,flight.legal(near,4)[0])
  assert.equal(bounce.p[0],54);assert.deepEqual(bounce.route,[56,57,56,55,54])
  assert.equal(flight.play(near,flight.legal(near,1)[0]).win,1)
  const attack={...initial,p:[0,-1,-1,-1,28,28,-1,-1]}
  assert.deepEqual(flight.play(attack,flight.legal(attack,2)[0]).p,[2,-1,-1,-1,-1,-1,-1,-1])
 }
 s=flight.make()
 for(let i=0;i<2000&&s.win===undefined;i++){
  let roll=1+Math.floor(Math.random()*6)
  s=flight.play(s,flight.legal(s,roll)[0])
 }
 assert(s.win)
 for(let level=0;level<3;level++){
  for(let i=0;i<4;i++){
   s=sudoku.make(level);assert.equal(sudoku.solutions(s.b),1)
   s=mines.make(level);mines.reveal(s,0);assert.equal(s.b[0],0);assert.equal(s.b.filter(x=>x===-1).length,s.count)
  }
 }
 for(let level=0;level<13;level++){
  for(let i=0;i<4;i++){
   s=slide.make(level)
   assert.equal(s.n,level+3);assert.equal(new Set(s.b).size,s.n*s.n)
   const a0=s.b.indexOf(0),col=a0%s.n
   const edge=a0-col+(col*2>=s.n?0:s.n-1)
   const sample=structuredClone(s)
   let moved
   slide.tap(sample,edge,{line:true},fn=>{moved=fn()})
   assert.equal(sample.b[edge],0)
   assert.equal(moved,Math.abs(edge-a0))
   assert.equal(new Set(sample.b).size,s.n*s.n)
   const ui={};slide.hint(s,ui)
   const a=s.b.indexOf(0),j=ui.mark
   assert.equal(Math.abs(a%s.n-j%s.n)+Math.abs((a/s.n|0)-(j/s.n|0)),1)
   let inv=0
   s.b.forEach((v,i)=>{if(v)inv+=s.b.slice(i+1).filter(x=>x>0&&x<v).length})
   assert.equal((inv+(s.n%2?0:Math.floor(s.b.indexOf(0)/s.n)+1))%2,0)
  }
 }
 console.log('PASS',labs,'courses, rules, AI, puzzles')
}
run().catch(e=>{console.error(e);process.exitCode=1})
