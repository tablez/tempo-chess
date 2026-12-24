export function notebook(groups){
 const key='lines.v1',ids=new Map()
 for(const [k,list] of Object.entries(groups))for(const section of list)for(const r of section.rows)ids.set(r.id,{k,section,length:r.seq.split(' ').length})
 const empty=()=>({last:{},stats:{}})
 let state=empty(),warning=''
 const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)
 const valid=v=>plain(v)&&plain(v.last)&&plain(v.stats)&&Object.entries(v.stats).every(([id,s])=>
   ids.has(id.slice(0,-1))&&/[01]$/.test(id)&&plain(s)&&(s.pending===undefined||typeof s.pending==='boolean')&&['passed','miss','hint','focus'].every(p=>s[p]===undefined||Number.isSafeInteger(s[p])&&s[p]>=0))
 function refresh(){
  if(warning)return
  const raw=Tempo.raw(key)
  if(raw===null){state=empty();return}
  const v=Tempo.get(key,null)
  if(valid(v))state=v
  else warning='本机开局记录无法读取，已保留原数据。本次进度仅在此页面有效。'
 }
 const clean=(k,v)=>{
  if(!plain(v)||typeof v.id!=='string'||ids.get(v.id)?.k!==k)return
  const {id,ply,mode,side,helped}=v
  if(!Number.isInteger(ply)||ply<0||ply>ids.get(id).length||!['read','fixed','mix'].includes(mode)||![0,1].includes(side))return
  return {id,ply,mode,side,helped:!!helped}
 }
 const row=(id,side)=>state.stats[id+side]||{}
 const passed=(id,side)=>!!row(id,side).passed&&!row(id,side).pending
 function save(k,current,event){
  refresh()
  state.game=k
  state.last[k]=clean(k,current)
  if(event){
   const {id,side,ply}=current,r=row(id,side)
   r[event]=(r[event]||0)+1
   r.pending=event!=='passed'
   if(r.pending)r.focus=ply
   state.stats[id+side]=r
  }
  if(!warning&&!Tempo.put(key,state))warning='本机存储不可用，开局进度只在此页面保留。'
 }
 function review(){
  return [...ids].flatMap(([id,{k}])=>[0,1].filter(side=>row(id,side).pending).map(side=>({...row(id,side),id,k,side})))
 }
 function draw(candidates,side,rng=Math.random){
  const pool=candidates.flatMap(id=>Array(row(id,side).pending?5:passed(id,side)?1:3).fill(id))
  return pool[Math.floor(rng()*pool.length)]
 }
 refresh()
 return {refresh,save,row,review,draw,passed,ids,last:k=>clean(k,state.last[k]),get game(){return Object.hasOwn(groups,state.game)?state.game:'chess'},get warning(){return warning}}
}
