import {model,same} from './lines-model.js?rev=zc13'
import {sizes,valid} from './rating.js?rev=zc17'
export * from './rating.js?rev=zc17'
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
