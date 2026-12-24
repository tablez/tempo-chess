import {solve,cost} from './slide-solver.js?rev=zc29'
const distance=(a,b,n)=>Math.abs(a%n-b%n)+Math.abs((a/n|0)-(b/n|0))
// Search only the blank and the one or two pieces being placed. Other unlocked tiles are interchangeable for this goal.
export function course(board,n){
 if(!Number.isInteger(n)||n<3||n>15||!Array.isArray(board)||board.length!==n*n||new Set(board).size!==n*n||
  !board.every(v=>Number.isInteger(v)&&v>=0&&v<n*n))throw Error('无法读取这份拼图')
 let parity=n%2?0:Math.floor(board.indexOf(0)/n)+1
 board.forEach((v,i)=>{if(v)for(let j=0;j<i;j++)if(board[j]>v)parity++})
 if(parity%2)throw Error('这个排列与目标图不连通，请检查存档')
 const b=board.slice(),len=n*n,locked=new Set(),sections=[]
 let total=0,visited=0
 const adj=b.map((_,i)=>[i-n,i+1,i+n,i-1].filter(j=>j>=0&&j<len&&distance(i,j,n)===1))
 function route(cells){
  const [first,second=-1]=cells
  const seen=new Set(),buckets=[]
  let top=Infinity
  function add(z,a,c,prev){
   const id=((c+1)*len+a)*len+z
   if(seen.has(id))return
   if(++visited>750000||seen.size>=60000)throw Error('本局规划超出范围，可先使用普通提示')
   seen.add(id)
   const d1=distance(a,first,n),d2=c===-1?0:distance(c,second,n)
   const nearest=Math.min(d1?distance(z,a,n):99,d2?distance(z,c,n):99)
   const score=8*(d1+d2)+(nearest===99?0:nearest)
   ;(buckets[score]??=[]).push({z,a,c,prev})
   top=Math.min(score,top)
  }
  add(b.indexOf(0),b.indexOf(first+1),second===-1?-1:b.indexOf(second+1),null)
  while(top<buckets.length){
   const node=buckets[top]?.pop()
   if(!node){top++;continue}
   const {z,a,c}=node
   if(a===first&&c===second){
    const path=[]
    for(let it=node;it.prev;it=it.prev)path.push(it.z)
    return path.reverse()
   }
   for(const j of adj[z])if(!locked.has(j))add(j,a===j?z:a,c===j?z:c,node)
  }
  throw Error('unreachable')
 }
 function add(target,kind,tail){
  const path=tail??route(target)
  if(path.length>400||total+path.length>20000)throw Error('路线太长，请先使用普通提示')
  if(path.length)sections.push({target,kind,path,base:b.slice(),locked:[...locked],start:total})
  total+=path.length
  let z=b.indexOf(0)
  for(const i of path){
   if(locked.has(i)||distance(i,z,n)!==1)throw Error('illegal')
   b[z]=b[i];b[i]=0;z=i
  }
  for(const i of target){
   if(b[i]!==i+1)throw Error('wrong')
   locked.add(i)
  }
 }
 const line=(ids,kind)=>{
  for(const i of ids.slice(0,-2))add([i],kind)
  add(ids.slice(-2),kind)
 }
 // Prefer a short finishing sequence when a larger puzzle is already nearly done.
 if(n>3&&cost(b,n)<=12){
  const path=solve(b,n).path
  if(path?.length){
   const copy=b.slice()
   let z=copy.indexOf(0)
   for(const i of path){copy[z]=copy[i];copy[i]=0;z=i}
   if(cost(copy,n)===0){
    add([], 'short',path)
    return {sections,total}
   }
  }
 }
 for(let t=0;t<n-3;t++){
  line(Array.from({length:n-t},(_,i)=>t*n+t+i),'row')
  line(Array.from({length:n-t-1},(_,i)=>(t+i+1)*n+t),'column')
 }
 const tail=b.map((_,i)=>i).filter(i=>!locked.has(i))
 const keys=tail.map(i=>b[i]===0?0:tail.indexOf(b[i]-1)+1)
 const path=solve(keys,3).path
 if(!path)throw Error('parity')
 add(tail.slice(0,-1),'last',path.map(i=>tail[i]))
 if(cost(b,n))throw Error('未能验证最后一步')
 return {sections,total}
}


if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=({data:{b,n}})=>{
  try{postMessage(course(b,n))}
  catch(error){postMessage({error:error.message})}
 }
}
