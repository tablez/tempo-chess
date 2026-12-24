const key='path.v1'
const games=['chess','xiang','go','five']
const ids=games.flatMap(k=>Array.from({length:16},(_,i)=>k+Math.floor(i/4)+(i%4)))
const empty=()=>({rows:{},last:{}})
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
const valid=data=>object(data)&&object(data.rows)&&object(data.last)&&
 Object.entries(data.rows).every(([id,row])=>ids.includes(id)&&object(row)&&
 ['wins','errors','hints'].every(field=>row[field]===undefined||Number.isSafeInteger(row[field])&&row[field]>=0)&&
 ['assist','review','done'].every(field=>row[field]===undefined||typeof row[field]==='boolean'))
export function journal(){
 let cache=empty(),warning=''
 function read(){
  if(warning)return cache
  const raw=Tempo.raw(key)
  if(raw===null)return empty()
  const data=Tempo.get(key,null)
  if(valid(data))return data
  warning='学习记录格式异常，已保留原数据。新进度仅在此页面有效。'
  return cache
 }
 function update(k,i,j,patch){
  const id=k+i+j
  cache=read()
  cache.game=k;cache.last[k]=id
  if(patch){
   const row=cache.rows[id]||{}
   patch(row)
   cache.rows[id]=row
  }
  if(!warning&&!Tempo.put(key,cache))warning='无法保存，本次学习进度只在当前页面保留。'
 }
 const row=(k,i,j)=>cache.rows[k+i+j]||{}
 const won=(k,i,j)=>!!row(k,i,j).done&&!row(k,i,j).review
 const mastered=(k,i)=>won(k,i,2)&&won(k,i,3)
 const total=k=>[0,1,2,3].filter(i=>mastered(k,i)).length
 const review=()=>ids.filter(id=>cache.rows[id]?.review).map(parse)
 const last=k=>ids.includes(cache.last[k])&&cache.last[k].startsWith(k)?parse(cache.last[k]):[k,0,0]
 const parse=id=>[id.slice(0,-2),+id.at(-2),+id.at(-1)]
 const refresh=()=>cache=read()
 refresh()
 return {refresh,update,row,won,mastered,total,review,last,games,get warning(){return warning},get game(){return games.includes(cache.game)?cache.game:'chess'}}
}
