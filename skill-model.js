import {model,same} from './lines-model.js?rev=zc13'
export const sizes={chess:8,xiang:9,go:9,five:15}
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
const valid=r=>r&&id(r.id)&&[0,1].includes(r.side)&&[0,1,2].includes(r.level)&&Number.isSafeInteger(r.date)&&r.date>0&&r.date<8e15&&Array.isArray(r.moves)&&r.moves.length<=900&&r.moves.every(m=>Array.isArray(m)&&[2,3].includes(m.length)&&Number.isInteger(m[0])&&Number.isInteger(m[1])&&(m.length===2||['n','b','r','q'].includes(m[2])))
export function validBook(b){
 return b&&Number.isSafeInteger(b.revision)&&b.revision>=0&&Array.isArray(b.history)&&
 b.history.every(r=>valid(r)&&[0,.5,1].includes(r.result)&&r.moves.length>r.side&&['end','limit','resign'].includes(r.reason))&&
 (!b.active||valid(b.active))&&new Set([...b.history,b.active].filter(Boolean).map(x=>x.id)).size===b.history.length+(b.active?1:0)
}
export function arena(k,Engine){
 const t=model(k,{n:sizes[k],rows:[]},Engine),g=t.g
 function next(frame,m){
  if(frame.end)return null
  if(k==='go'&&same(m,[-1,-1])){
   const s=g.play(frame.s,m)
   return {s,move:m,label:'停着',description:'停一手。',end:s.end||''}
  }
  const v=t.play(frame,m)
  if(v&&k==='chess'){
   const key=v.fen.split(' ').slice(0,4).join(' ')
   v.positions=[...(frame.positions||[frame.fen.split(' ').slice(0,4).join(' ')]),key]
   if(!v.end&&v.positions.filter(x=>x===key).length>=3)v.end='三次重复，和棋'
  }
  return v
 }
 function restore(r){
  if(!valid(r))throw Error('评测棋谱格式异常')
  const frames=[t.root]
  for(const m of r.moves){
   const f=next(frames.at(-1),m)
   if(!f)throw Error('第 '+frames.length+' 手无法还原')
   frames.push(f)
  }
  return frames
 }
 function result(frame,side){
  if(!frame.end)return null
  if(k==='chess')return frame.end==='将死'?(frame.s.t===1?1:0)===side?1:0:.5
  return !frame.s.win?0.5:frame.s.win===(side?-1:1)?1:0
 }
 return {...t,next,restore,result}
}
