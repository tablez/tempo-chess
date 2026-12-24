const {Chess}=require('../chess.js')
const assert=require('node:assert/strict')
class Store{
 getItem(key){return this[key]??null}
 setItem(key,data){if(Object.keys(this).length===this.limit)throw Error('quota');this[key]=data}
 removeItem(key){delete this[key]}
}
async function run(){
 const {prepare}=await import('../lab-position.js')
 const {boardCard,collect,readCards,day,due,resultOf,record,remove}=await import('../lab-store.js')
 const {games}=await import('../daily-tasks.js')
 Object.defineProperty(globalThis,'localStorage',{value:new Store()})
 const moves='a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8n'.split(' ')
 const c={k:'chess',n:8,moves,real:{path:['b7a8n']},theme:'子力交换',lines:['q','r','b'].map((p,i)=>({path:['b7a8'+p],value:300-i*30}))}
 const t=prepare(c,Chess)
 assert.equal(t.history.length,7)
 assert.equal(t.legal(t.origin).filter(o=>o.raw.startsWith('b7a8')).length,4)
 assert(t.accepted('b7a8q')&&t.accepted('b7a8r')&&!t.accepted('b7a8b')&&!t.accepted('b7a8n'))
 assert.equal(t.lines[0].frames[1].state.b[0],2)
 assert.equal(t.lines[1].frames[1].state.b[0],5)
 assert.throws(()=>prepare({...c,n:20},Chess))
 const pool=[c]
 for(const [k,n,seq] of [['five',15,[110,45,111,59,112,73,113,109,22,114]],['go',9,[1,0,80,79,65,64]],['xiang',9,[[54,45],[27,36],[45,36],[1,20]]]]){
  const g=games[k],moves=seq.map(m=>Array.isArray(m)?m:[-1,m]),i=moves.length-1
  const s=moves.slice(0,i-1).reduce((s,m)=>g.play(s,m),g.make(n))
  const rows=g.analyze(s,0,moves[i-1]),real=rows.find(r=>String(r.m)===String(moves[i-1]))
  const item=boardCard(k,{n,moves},i,{rows,real,loss:rows[0].v-real.v})
  const exercise=prepare(item,Chess)
  assert.deepEqual(exercise.origin.state,s)
  assert.deepEqual(exercise.played.frames.at(-1).state,moves.reduce((s,m)=>g.play(s,m),g.make(n)))
  assert(exercise.accepted(rows[0].m))
  assert(exercise.lines.every(l=>l.frames.length>1))
  pool.push(item)
 }
 Object.defineProperty(localStorage,'limit',{value:2,writable:true})
 assert.throws(()=>collect(pool))
 assert.equal(readCards().cards.length,0)
 localStorage.limit=100
 const result=collect(pool)
 assert.equal(result.created.length,4)
 assert.equal(collect(pool).existing.length,4)
 const start=result.created[0],miss=record(start,'hint')
 assert.throws(()=>record(start,'hit'))
 let current=record(miss,'hit')
 assert.equal(current.first,false)
 assert.equal(current.due,day()+1)
 const now=new Date(2026,11,31,11,30)
 current=resultOf(start,'hit',+now)
 const later=(n)=>{now.setDate(now.getDate()+n);return +now}
 assert(!due(current,day(now)))
 assert.equal(resultOf(current,'hit',+now).streak,1)
 for(const n of [1,3,7,14,30]){
  assert.equal(current.due-day(now),n)
  current=resultOf(current,'hit',later(n))
 }
 assert.equal(resultOf(current,'miss',+now).streak,0)
 assert.equal(current.first,true)
 assert.throws(()=>remove(start))
 remove(readCards().cards.find(x=>x.id===start.id))
 assert.equal(readCards().cards.length,3)
 console.log('PASS all four games, branches, promotion, precision, 5 review intervals, quota, duplicate, stale writes')
}
run().catch(e=>{console.error(e);process.exitCode=1})
