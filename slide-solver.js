const links=Array.from({length:9},(_,i)=>[-3,-1,1,3].map(d=>i+d).filter(j=>j>=0&&j<9&&(i%3===j%3||(i/3|0)===(j/3|0))))
const pop=new Uint8Array(512)
for(let i=1;i<512;i++)pop[i]=1+pop[i&(i-1)]
function rank(b){
 let mask=511,key=0
 for(let j=0;j<8;j++){
  const bit=1<<b[j]
  key=key*(9-j)+pop[mask&(bit-1)]
  mask^=bit
 }
 return key
}
function build(){
 const table=new Int8Array(362880).fill(-1)
 const q=new Uint8Array(9*181440)
 let head=0,tail=9,max=0
 const b=new Uint8Array([1,2,3,4,5,6,7,8,0])
 q.set(b);table[rank(b)]=0
 while(head<tail){
  b.set(q.subarray(head,head+9));head+=9
  const z=b.indexOf(0),d=table[rank(b)]
  let down=false
  for(const i of links[z]){
   b[z]=b[i];b[i]=0
   const k=rank(b)
   if(table[k]<0){table[k]=d+1;q.set(b,tail);tail+=9}
   if(table[k]===d-1)down=true
   b[i]=b[z];b[z]=0
  }
  if(d&&!down)throw Error('missing descent')
  max=Math.max(max,d)
 }
 if(tail!==181440*9||max!==31)throw Error('无法构建路线')
 return table
}
function plan(b,t){
 const a=b.slice(),result=[]
 let d=t[rank(a)]
 if(d<0)return null
 while(d){
  const z=a.indexOf(0)
  for(const i of links[z]){
   a[z]=a[i];a[i]=0
   if(t[rank(a)]===d-1){result.push(i);d--;break}
   a[i]=a[z];a[z]=0
  }
 }
 return result
}

// The 3×3 table is computed once per worker. Each edge moves a single tile.
let table
function dist(v,i,n){
 const dest=v-1
 return Math.abs((i%n)-(dest%n))+Math.abs(Math.floor(i/n)-Math.floor(dest/n))
}
export function cost(b,n){return b.reduce((sum,v,i)=>sum+(v?dist(v,i,n):0),0)}
function local(b,n){
 const limit=n<=5?22:n<=9?16:12,width=n<=5?105:n<=9?72:48
 const hash=a=>String.fromCharCode(...a)
 const seen=new Set([hash(b)])
 let frontier=[{b,z:b.indexOf(0),d:cost(b,n),path:[]}],best=null
 for(let depth=1;depth<=limit;depth++){
  const batch=[]
  for(const state of frontier){
   const {b,z,d,path}=state
   for(const i of [z-1,z+1,z-n,z+n]){
    const v=b[i]
    if(!v||(Math.abs(i-z)===1&&Math.floor(i/n)!==Math.floor(z/n)))continue
    const board=b.slice()
    board[z]=v;board[i]=0
    const key=hash(board)
    if(seen.has(key))continue
    seen.add(key)
    const next={b:board,z:i,d:d+dist(v,z,n)-dist(v,i,n),path:[...path,i]}
    if(!next.d)return next.path
    batch.push(next)
   }
  }
  if(!batch.length)break
  batch.sort((a,b)=>a.d-b.d)
  frontier=batch.slice(0,width)
  if(!best||frontier[0].d<best.d)best=frontier[0]
 }
 return best?.path||[]
}
export function solve(b,n){
 const d=cost(b,n)
 if(!d)return {path:[],d,solved:true}
 if(n===3){
  table??=build()
  const path=plan(b,table)
  return {path,d,exact:true}
 }
 return {path:local(b,n),d,exact:false}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=e=>{
  const {id,b,n}=e.data
  self.postMessage({id,...solve(b,n)})
 }
}
