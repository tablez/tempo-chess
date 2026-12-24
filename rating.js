export const sizes={chess:8,xiang:9,go:9,five:15}
// Keep read receipts independent so opening an old game cannot interrupt a live AI opponent in another tab.
export function reviewed(g){
 const list=Tempo.get('skillSeen.v1.'+g,[])
 return new Set(Array.isArray(list)?list.filter(id):[])
}
export function markReviewed(g,record){
 const ids=reviewed(g)
 if(ids.has(record.id))return
 ids.add(record.id)
 Tempo.put('skillSeen.v1.'+g,[...ids])
}
export const levels=['入门','标准','挑战']
export const strengths=[30,50,70]
export const expected=(score,level)=>1/(1+10**((strengths[level]-score)/40))
export function progress(records){
 let score=50
 return records.map((r,i)=>{
  const before=score,p=expected(before,r.level),factor=i<5?24:i<15?14:9
  const change=Math.round(factor*(r.result-p))
  score=Math.max(0,Math.min(100,before+change))
  return {r,p,factor,before,score,change:score-before}
 })
}
const id=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/i.test(x)
export const valid=r=>r&&id(r.id)&&[0,1].includes(r.side)&&[0,1,2].includes(r.level)&&Number.isSafeInteger(r.date)&&r.date>0&&r.date<8e15&&Array.isArray(r.moves)&&r.moves.length<=900&&r.moves.every(m=>Array.isArray(m)&&[2,3].includes(m.length)&&Number.isInteger(m[0])&&Number.isInteger(m[1])&&(m.length===2||['n','b','r','q'].includes(m[2])))
export function validBook(b){
 return b&&Number.isSafeInteger(b.revision)&&b.revision>=0&&Array.isArray(b.history)&&
 b.history.every(r=>valid(r)&&[0,.5,1].includes(r.result)&&r.moves.length>r.side&&['end','limit','resign'].includes(r.reason))&&
 (!b.active||valid(b.active))&&new Set([...b.history,b.active].filter(Boolean).map(x=>x.id)).size===b.history.length+(b.active?1:0)
}
