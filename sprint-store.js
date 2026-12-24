import {inSet,setTurn} from './review-set.js?rev=zc31'
import {cards} from './sprint-deck.js?rev=zc30'
import {rawStep} from './sprint-model.js?rev=zc30'
const key='sprint.v1',tab='tempo.sprint.turn.'
const valid=i=>Number.isInteger(i)&&i>=0&&i<cards.length
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
const good=n=>Number.isSafeInteger(n)&&n>=0
let book={last:0,rows:{}},problem='',temp=''
export const warning=()=>problem||temp
export const row=n=>book.rows[n]||{}
export const last=()=>book.last
export function read(){
 if(problem)return
 const v=Tempo.get(key,null)
 if(Tempo.raw(key)===null){book={last:0,rows:{}};return}
 if(object(v)&&valid(v.last)&&object(v.rows)&&Object.entries(v.rows).every(([i,r])=>
  valid(+i)&&String(+i)===i&&object(r)&&[r.clean,r.help,r.fail,r.best].every(good)&&typeof r.review==='boolean'&&r.best<=cards[i].limit)){
  book=v
 }else problem='进度格式异常，已保留原数据。新成绩仅在本页有效。'
}
export function record(id,status,line,used){
 read()
 book.last=id
 if(status){
  const r=book.rows[id]??={clean:0,help:0,fail:0,best:0,review:true}
  r.review=status!=='clean'
  if(status!=='hint'){
   r[status]++
   const steps=Math.ceil((line.length-1)/2),tape={used,raw:line.slice(1).map(rawStep)}
   r.latest=tape
   if(status==='fail')r.miss=tape
   if(status==='help')r.guided=tape
   if(status==='clean'&&(!r.best||steps<=r.best)){r.best=steps;r.solve=tape}
  }
 }
 if(!problem&&!Tempo.put(key,book))problem='本机空间不足或不可写，成绩只在本页有效。'
}
export function save(id,line,used){
 try{
  sessionStorage.setItem(setTurn(tab+id),JSON.stringify({raw:line.slice(1).map(rawStep),used}))
  temp=''
 }catch{temp='进度暂时无法在刷新后恢复。'}
}
export function restore(id,model){
 try{
  const data=JSON.parse(sessionStorage.getItem(setTurn(tab+id)))
  if(data===null){
   if(inSet())return
   const latest=row(id).latest
   if(!latest)return
   if(!object(latest)||typeof latest.used!=='boolean')throw Error()
   const line=model.restore(latest.raw)
   if(!model.verdict(line.at(-1)))throw Error()
   return {used:latest.used,line}
  }
  if(!object(data)||typeof data.used!=='boolean')throw Error()
  return {used:data.used,line:model.restore(data.raw)}
 }catch{return {problem:'上次的棋谱无法恢复，已回到关卡起点。'}}
}
