import {games} from './daily-tasks.js?rev=zc12'
import {valid,sizes} from './rating.js?rev=zc17'
import {square} from './grid.js?rev=zc12'

export const maxPly=24
const ix=x=>x.charCodeAt(0)-97+8*(8-Number(x[1]))
const algebraic=x=>'abcdefgh'[x%8]+(8-(x>>3))
const check=ok=>{if(!ok)throw Error('棋谱不合法')}
const goodId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)
function replay(k,r,rated,n,Engine){
 const moves=[],limit=k==='chess'?600:rated?900:1200
 check(r.moves.length<=limit)
 let won=null,resign=false
 if(k==='chess'){
  const c=new Engine()
  for(const v of r.moves){
   check(!c.game_over())
   if(rated)check(v[0]>=0&&v[0]<64&&v[1]>=0&&v[1]<64)
   else check(typeof v==='string'&&v.length<=12)
   const m=c.move(rated?{from:algebraic(v[0]),to:algebraic(v[1]),promotion:v[2]}:v)
   check(m&&(!rated||m.promotion===v[2]))
   if(moves.length<maxPly)moves.push([[ix(m.from),ix(m.to),...(m.promotion?[m.promotion]:[])],m.san])
  }
  won=c.in_checkmate()?(c.turn()==='w'?1:0):c.in_draw()?0.5:null
  if(!rated)check(r.result==null||r.result===(won===null?'*':won===.5?'1/2-1/2':won===0?'1-0':'0-1'))
 }else{
  const g=games[k]
  let s=g.make(n)
  for(const m of r.moves){
   check(Array.isArray(m)&&m.length===2&&m.every(Number.isInteger)&&s.win===undefined)
   if(!rated&&m[0]===-2&&m[1]===-2){
    check(moves.length);s={...s,win:-s.t};resign=true;continue
   }
   check(g.valid?g.valid(s,m):g.legal(s).some(([a,d])=>a===m[0]&&d===m[1]))
   if(moves.length<maxPly)moves.push([m,g.label?g.label(s,m):square(m[1],n,g.columns)])
   s=g.play(s,m)
  }
  if(k==='go'&&s.pass===2&&!rated)s=g.adjudicate(s,r.dead||[])
  if(!rated)check(r.win==null||r.win===s.win)
  won=s.win===undefined?null:s.win===0?0.5:s.win===1?0:1
 }
 const side=rated?r.side:r.mode==='free'?2:k==='chess'?Number(r.color==='b'):Number(r.side===-1)
 let result=won===null||won===.5?won:Number(won===(side===2?0:side))
 if(rated){
  check(r.moves.length>side)
  if(won!==null)check(r.reason==='end')
  else if(r.moves.length===limit){check(r.reason==='limit');result=.5}
  else{check(r.reason==='resign');result=0;resign=true}
  check(r.result===result)
 }
 return {moves,result,side,resign,length:r.moves.length-Number(resign&&!rated)}
}
export function collect({k,current,book,skill},Engine,progress=()=>{}){
 const stats={bad:0,duplicates:0,unfinished:0},rows=[],queue=[],seen=new Set()
 function parse(raw,fallback){
  if(raw==null)return fallback
  try{return JSON.parse(raw)??fallback}catch{stats.bad++;return fallback}
 }
 const active=parse(current,null),list=parse(book,[]),rated=parse(skill,{history:[]})
 if(active)queue.push([active,false,true])
 if(Array.isArray(list))for(const r of list)queue.push([r,false,false])
 else stats.bad++
 if(Array.isArray(rated?.history))for(const r of rated.history)queue.push([r,true,false])
 else stats.bad++
 // Rated sessions cannot be studied until they have been submitted.
 if(rated?.active?.moves?.length)stats.unfinished++
 for(const [i,[r,test,live]] of queue.entries()){
  if(i%12===0)progress(i,queue.length)
  try{
   check(r&&Array.isArray(r.moves))
   if(!r.moves.length||!test&&['lesson','study'].includes(r.mode))continue
   const n=test||k==='chess'?sizes[k]:r.n
   if(test)check(valid(r))
   else{
    check(['play','free'].includes(r.mode))
    if(k!=='chess')check(r.game===k&&(games[k].sizes||[9]).includes(n))
    if(r.mode==='play')check(k==='chess'?['w','b'].includes(r.color):[1,-1].includes(r.side))
   }
   const id=goodId(r.id)?r.id:null
   const stamp=typeof r.date==='string'?Date.parse(r.date):r.date
   const date=Number.isSafeInteger(stamp)&&stamp>0&&stamp<8e15?stamp:0
   const key=(test?'rated/':'ordinary/')+(id||JSON.stringify([n,r.mode,r.color,r.side,r.moves]))
   if(seen.has(key)){stats.duplicates++;continue}
   if(!test&&r.provisional){stats.unfinished++;seen.add(key);continue}
   const item=replay(k,r,test,n,Engine)
   seen.add(key)
   if(item.result===null){stats.unfinished++;continue}
   const source=test?'rated':r.mode==='free'?'free':'play'
   rows.push({...item,n,source,date,id,live,title:typeof r.title==='string'?r.title.trim().slice(0,56):''})
  }catch{stats.bad++}
 }
 rows.sort((a,b)=>b.date-a.date)
 return {rows,stats}
}
