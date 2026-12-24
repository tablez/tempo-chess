import {boardRow} from './hall-data.js?rev=zc18'
import {progress,levels,validBook,reviewed} from './rating.js?rev=zc17'
export const games=['chess','xiang','go','five']
export const sign=x=>x>0?'+'+x:String(x)
export const color=(k,i)=>(k==='chess'?['白','黑']:k==='xiang'?['红','黑']:['黑','白'])[i]+'方'
export const scoreKey=k=>'tempo.skill.v1.'+k
export function assessments(k){
 const key=scoreKey(k)
 let book
 try{book=JSON.parse(localStorage.getItem(key)??'{"history":[],"revision":0}')}catch{return null}
 if(!validBook(book))return null
 const list=progress(book.history),seen=reviewed(k)
 if(book.active)list.push({r:book.active})
 return list.map(({r,score,change})=>{
  const active=score===undefined
  return {skill:true,k,id:r.id,t:r.date,active,done:!active,reviewed:seen.has(r.id),moves:r.moves.length,title:'棋力评测',
   detail:levels[r.level]+' · '+color(k,r.side)+' · '+r.moves.length+' 手'+(r.reason==='resign'?' · 认输':r.reason==='limit'?' · 手数上限':''),score,change,level:r.level,value:r.result,
   result:active?'待续':(r.result===1?'胜':r.result===0?'负':'和')+' · '+score+' 分（'+sign(change)+'）'}
 })
}
export function ordinary(k){
 const seen=new Set(),rows=[]
 function add(s,active){
  const item=boardRow(k,s,active)
  if(!item)return
  const key=item.id||JSON.stringify([s.mode,s.moves])
  if(seen.has(key))return
  if(k!=='chess'&&!s.provisional&&[1,-1].includes(s.win)){
   const winner=color(k,s.win===1?0:1)+'胜'
   item.result=s.mode==='play'?(s.win===s.side?'你赢了':'你输了')+' · '+winner:winner
  }
  if(k==='chess'&&s.mode==='play'&&['1-0','0-1'].includes(s.result)){
   const victory=(s.result==='1-0')===(s.color!=='b')
   item.result=(victory?'你赢了':'你输了')+' · '+item.result
  }
  if(!item.title||item.title===item.mode)item.detail=item.detail.replace(item.mode+' · ','')
  if(k!=='chess'&&s.moves.at(-1)?.[0]===-2)item.detail+=' · 认输'
  seen.add(key);rows.push(item)
 }
 add(Tempo.get(k==='chess'?'current':k+'.active',null),true)
 const list=Tempo.get(k==='chess'?'games':k+'.book',[])
 if(Array.isArray(list))list.forEach(x=>add(x,false))
 return rows
}
